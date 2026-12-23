use std::{path::Path, sync::Arc, time::Duration};
use serde_json::{json,Value};
use tokio::sync::{watch,RwLock};

const BASE: &str = "https://dbd-tournament-overlay.pages.dev";
pub type Status = Arc<RwLock<Value>>;

fn random_hex(length: usize) -> Result<String, std::io::Error> {
    let mut bytes = vec![0u8;length];
    getrandom::fill(&mut bytes).map_err(|e| std::io::Error::other(e.to_string()))?;
    Ok(bytes.iter().map(|b| format!("{b:02x}")).collect())
}
fn valid_hex(value: &Value, length: usize) -> bool { value.as_str().is_some_and(|s| s.len()==length && s.bytes().all(|b| b.is_ascii_hexdigit())) }
async fn identity(dir: &Path) -> Result<Value,Box<dyn std::error::Error>> {
    let file=dir.join("obs-identity.json");
    if let Ok(bytes)=tokio::fs::read(&file).await {
        if let Ok(value)=serde_json::from_slice::<Value>(&bytes) { if valid_hex(&value["id"],32) && valid_hex(&value["secret"],64) { return Ok(value); } }
    }
    let value=json!({"id":random_hex(16)?,"secret":random_hex(32)?});
    let temporary=file.with_extension("tmp");
    tokio::fs::write(&temporary,serde_json::to_vec(&value)?).await?;
    tokio::fs::rename(temporary,file).await?;
    Ok(value)
}
pub async fn start(dir: &Path,mut changes: watch::Receiver<String>) -> Result<Status,Box<dyn std::error::Error>> {
    let owner=identity(dir).await?;
    let id=owner["id"].as_str().unwrap().to_owned();let secret=owner["secret"].as_str().unwrap().to_owned();
    let status=Arc::new(RwLock::new(json!({"url":format!("{BASE}/overlay/{id}"),"connected":false})));
    if std::env::var_os("DBD_TOURNAMENT_OFFLINE").is_some() { return Ok(status); }
    let state=status.clone();
    let client=reqwest::Client::builder().connect_timeout(Duration::from_secs(8)).timeout(Duration::from_secs(15)).build()?;
    tauri::async_runtime::spawn(async move {
        let route=format!("{BASE}/channel/{id}");let mut registered=false;
        loop {
            if !registered {
                registered=match client.post(format!("{route}/register")).bearer_auth(&secret).send().await { Ok(r)=>r.status().is_success(),Err(_)=>false };
                if !registered { state.write().await["connected"]=json!(false);tokio::time::sleep(Duration::from_secs(5)).await;continue; }
            }
            let raw=changes.borrow_and_update().clone();
            let connected=match client.put(format!("{route}/state")).bearer_auth(&secret).header("Content-Type","application/json").body(raw).send().await { Ok(r)=>r.status().is_success(),Err(_)=>false };
            state.write().await["connected"]=json!(connected);
            if connected {
                tokio::select! { result=changes.changed()=>{ if result.is_err(){break;}tokio::time::sleep(Duration::from_millis(60)).await; },_ = tokio::time::sleep(Duration::from_secs(30))=>{} }
            }else{ registered=false;tokio::time::sleep(Duration::from_secs(5)).await; }
        }
    });
    Ok(status)
}

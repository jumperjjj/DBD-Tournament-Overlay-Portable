use axum::{extract::{State, DefaultBodyLimit}, http::{HeaderMap, StatusCode, header},
    response::{IntoResponse, Response, sse::{Sse, Event, KeepAlive}}, routing::get, Json, Router};
use serde_json::{Value, json};
use std::{sync::Arc, path::PathBuf, convert::Infallible};
use tokio::sync::{Mutex, watch};

#[derive(Clone)]
struct Store { value: Arc<Mutex<Value>>, tx: watch::Sender<String>, file: PathBuf, app: tauri::AppHandle, online: crate::online::Status }

fn defaults() -> Value { serde_json::from_str(include_str!("../../app/default-state.json")).unwrap() }
fn migrate_saved(mut value: Value) -> Value {
    if !value.is_object() { return value; }
    let previous = value["designVersion"].as_u64().unwrap_or(0);
    if previous < 2 {
        for key in ["accentColor","teamAColor","teamBColor","bgColor","bgColor2","teamHighlights","overlayStyle","glowEnabled","glowColor","glowIntensity","glowRadius"] { value[key]=defaults()[key].clone(); }
    }
    if previous < 3 {
        for (key, old) in [("overlayWidth",1280),("nameSize",30),("statSize",28),("iconSize",36),("scoreSize",48),("titleSize",15),("markSize",17),("portraitSize",112)] {
            if value[key].is_null() || value[key] == old { value[key]=defaults()[key].clone(); }
        }
        value["designVersion"]=json!(3);
    }
    value
}
fn merge(target: &mut Value, patch: &Value) {
    if let (Some(target), Some(patch)) = (target.as_object_mut(), patch.as_object()) {
        for (key, value) in patch {
            if matches!(key.as_str(), "a" | "b") && value.is_object() {
                merge(target.entry(key.clone()).or_insert(json!({})), value);
            } else { target.insert(key.clone(), value.clone()); }
        }
    }
}
fn normalize(value: &Value) -> Result<Value, StatusCode> {
    if !value.is_object() { return Err(StatusCode::BAD_REQUEST); }
    let mut result = defaults();
    for (key, fallback) in defaults().as_object().unwrap() {
        if let Some(v) = value.get(key) {
            if matches!(key.as_str(), "a" | "b") && v.is_object() { merge(&mut result[key], v); }
            else if (fallback.is_string() && v.is_string()) || (fallback.is_number() && v.is_number()) || (fallback.is_boolean() && v.is_boolean()) {
                result[key] = v.clone();
            }
        }
    }
    for key in ["accentColor", "teamAColor", "teamBColor", "bgColor", "bgColor2", "glowColor"] {
        let s = result[key].as_str().unwrap_or("");
        if s.len() != 7 || !s.starts_with('#') || !s[1..].bytes().all(|b| b.is_ascii_hexdigit()) { result[key] = defaults()[key].clone(); }
    }
    result["bestOf"] = json!(if result["bestOf"].as_f64() == Some(3.) { 3 } else { 5 });
    result["hudScale"] = json!(result["hudScale"].as_f64().unwrap_or(100.).clamp(90.,110.));
    let best_of = result["bestOf"].as_f64().unwrap();
    let target = (best_of + 1.) / 2.;
    for (key, lo, hi) in [("overlayStyle",1.,6.),("currentSet",1.,best_of),("scoreA",0.,target),("scoreB",0.,target),("bgOpacity",0.,100.),("hudTop",6.,100.),("overlayWidth",960.,1400.),("nameSize",20.,40.),("statSize",20.,40.),("iconSize",26.,46.),("scoreSize",34.,62.),("titleSize",10.,22.),("markSize",12.,26.),("gradientStrength",0.,45.),("glowIntensity",0.,100.),("glowRadius",2.,24.),("portraitSize",76.,148.)] {
        result[key] = json!(result[key].as_f64().unwrap_or(lo).clamp(lo,hi).round() as i64);
    }
    for side in ["a","b"] {
        let mut counts = json!({});
        for (key, max) in [("gen",5.),("hook",12.),("first",4.)] {
            counts[key] = json!(result[side][key].as_f64().unwrap_or(0.).clamp(0.,max).round() as i64);
        }
        result[side] = counts;
    }
    if result["killerSide"] != "B" { result["killerSide"] = json!("A"); }
    if !["bebas","rajdhani","bahnschrift"].contains(&result["fontFamily"].as_str().unwrap_or("")) { result["fontFamily"] = defaults()["fontFamily"].clone(); }
    let killers: Value = serde_json::from_str(include_str!("../../app/killers.json")).unwrap();
    for key in ["killerA","killerB"] {
        if !killers.as_array().unwrap().iter().any(|k| k["file"] == result[key]) { result[key] = json!(""); }
    }
    for (key, limit) in [("teamA",48),("teamB",48),("championship",60)] {
        result[key] = json!(result[key].as_str().unwrap_or("").chars().take(limit).collect::<String>());
    }
    Ok(result)
}

fn valid_origin(headers: &HeaderMap) -> bool {
    headers.get(header::ORIGIN).map(|origin| origin.to_str().ok().map(|s|
        ["http://localhost:8766", "http://127.0.0.1:8766"].contains(&s)).unwrap_or(false)).unwrap_or(true)
}
async fn read(State(store): State<Store>) -> Json<Value> { Json(store.value.lock().await.clone()) }
async fn online_status(State(store): State<Store>) -> Json<Value> { Json(store.online.read().await.clone()) }
async fn desktop(State(store): State<Store>, headers: HeaderMap, Json(patch): Json<Value>) -> Result<Json<Value>, StatusCode> {
    if !valid_origin(&headers) { return Err(StatusCode::FORBIDDEN); }
    let action = patch.get("action").and_then(Value::as_str).ok_or(StatusCode::BAD_REQUEST)?;
    if action == "move" {
        let x = patch.get("x").and_then(Value::as_i64).filter(|v| (-32768..=32768).contains(v)).ok_or(StatusCode::BAD_REQUEST)?;
        let y = patch.get("y").and_then(Value::as_i64).filter(|v| (-32768..=32768).contains(v)).ok_or(StatusCode::BAD_REQUEST)?;
        return crate::move_overlay(&store.app,x as i32,y as i32).map(Json).map_err(|_| StatusCode::CONFLICT);
    }
    if !matches!(action, "status" | "toggle" | "lock" | "drag" | "center") { return Err(StatusCode::BAD_REQUEST); }
    crate::desktop_action(&store.app, action).map(Json).map_err(|_| StatusCode::CONFLICT)
}
async fn write(State(store): State<Store>, headers: HeaderMap, Json(patch): Json<Value>) -> Result<Json<Value>, StatusCode> {
    if !valid_origin(&headers) { return Err(StatusCode::FORBIDDEN); }
    if !patch.is_object() { return Err(StatusCode::BAD_REQUEST); }
    let mut current = store.value.lock().await;
    let mut next = current.clone();
    merge(&mut next, &patch);
    next = normalize(&next)?;
    let serialized = serde_json::to_vec_pretty(&next).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    // Hold the lock through persistence so edits from multiple panels stay ordered.
    let temporary = store.file.with_extension("json.tmp");
    tokio::fs::write(&temporary, serialized).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    tokio::fs::rename(&temporary, &store.file).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    *current = next.clone();
    store.tx.send_replace(next.to_string());
    Ok(Json(next))
}
async fn events(State(store): State<Store>) -> impl IntoResponse {
    let mut rx = store.tx.subscribe();
    Sse::new(async_stream::stream! {
        let initial = rx.borrow_and_update().clone();
        yield Ok::<_, Infallible>(Event::default().data(initial));
        while rx.changed().await.is_ok() {
            let data = rx.borrow_and_update().clone();
            yield Ok(Event::default().data(data));
        }
    }).keep_alive(KeepAlive::default())
}
async fn asset(uri: axum::http::Uri) -> Response {
    let path = if uri.path() == "/" { "/panel.html" } else { uri.path() };
    let (data, mime) = match crate::assets::get(path) {
        Some(asset) => asset,
        None => return StatusCode::NOT_FOUND.into_response(),
    };
    let cache = if mime.starts_with("image/") || mime.starts_with("font/") { "public,max-age=86400" } else { "no-cache" };
    ([(header::CONTENT_TYPE, mime), (header::CACHE_CONTROL, cache)], data).into_response()
}
pub async fn start(dir: PathBuf, app: tauri::AppHandle) -> Result<(u16, String), Box<dyn std::error::Error>> {
    tokio::fs::create_dir_all(&dir).await?;
    let file = dir.join("state.json");
    let value = match tokio::fs::read(&file).await {
        Ok(bytes) => normalize(&migrate_saved(serde_json::from_slice::<Value>(&bytes)?))
            .map_err(|_| std::io::Error::new(std::io::ErrorKind::InvalidData, "state.json inválido"))?,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => defaults(),
        Err(e) => return Err(e.into()),
    };
    let (tx, _) = watch::channel(value.to_string());
    let online = crate::online::start(&dir,tx.subscribe()).await?;
    let overlay_url = online.read().await["url"].as_str().ok_or("Link OBS indisponível")?.to_owned();
    let router = Router::new().route("/state", get(read).patch(write).post(write))
        .route("/desktop", axum::routing::post(desktop))
        .route("/events", get(events)).fallback(asset)
        .route("/online", get(online_status))
        .layer(DefaultBodyLimit::max(64 * 1024))
        .with_state(Store { value: Arc::new(Mutex::new(value)), tx, file, app, online });
    let listener = tokio::net::TcpListener::bind("127.0.0.1:8766").await?;
    let port = listener.local_addr()?.port();
    tauri::async_runtime::spawn(async move { if let Err(e) = axum::serve(listener, router).await { eprintln!("{e}"); } });
    Ok((port, overlay_url))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn new_design_resets_old_tint_without_losing_results() {
        let migrated=migrate_saved(json!({"teamA":"Meu time","scoreA":2,"teamAColor":"#34d5c3","teamHighlights":true}));
        assert_eq!(migrated["teamHighlights"],false);assert_eq!(migrated["teamAColor"],"#facc15");assert_eq!(migrated["scoreA"],2);assert_eq!(migrated["teamA"],"Meu time");
    }
    #[test] fn repairs_and_clamps() {
        let s = normalize(&json!({"a":{"gen":999},"scoreA":-4,"overlayStyle":30,"teamAColor":"red","hudScale":140})).unwrap();
        assert_eq!(s["a"]["gen"],5); assert_eq!(s["a"]["hook"],0);
        assert_eq!(s["scoreA"],0); assert_eq!(s["overlayStyle"],6); assert_eq!(s["teamAColor"],defaults()["teamAColor"]);
        assert_eq!(s["hudScale"].as_f64(),Some(110.));
    }
    #[test] fn partial_counter_edits_preserve_other_counters() {
        let mut s = defaults(); s["a"]["hook"] = json!(7);
        merge(&mut s,&json!({"a":{"gen":2}}));
        assert_eq!(s["a"]["hook"],7); assert_eq!(s["a"]["gen"],2);
    }
    #[test] fn rejects_non_object() { assert!(normalize(&json!([])).is_err()); }
    #[test] fn series_and_styles_share_the_same_score() {
        let md3 = normalize(&json!({"bestOf":3,"scoreA":3,"scoreB":1,"currentSet":5})).unwrap();
        assert_eq!(md3["scoreA"],2); assert_eq!(md3["scoreB"],1); assert_eq!(md3["currentSet"],3);
        for style in 1..=6 {
            let mut changed = md3.clone(); changed["overlayStyle"] = json!(style);
            let normalized = normalize(&changed).unwrap();
            assert_eq!(normalized["scoreA"],2); assert_eq!(normalized["scoreB"],1);
        }
        assert!(md3.get("roleIconScale").is_none());
    }
}

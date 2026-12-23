const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),app=path.join(root,'app');
const files=['panel.html','panel.css','app.js','overlay.html','overlay.css','tournament-render.js','tournament-overlay.js','killers.json',...fs.readdirSync(path.join(app,'assets')).filter(f=>/\.(png|ttf)$/.test(f)).map(f=>'assets/'+f),...JSON.parse(fs.readFileSync(path.join(app,'killers.json'),'utf8')).map(k=>'killers/'+k.file)];
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf'};
const code='pub fn get(path: &str) -> Option<(&\'static [u8], &\'static str)> {\n match path {\n'+files.map(f=>' '+JSON.stringify('/'+f)+' => Some((include_bytes!('+JSON.stringify('../../app/'+f)+'), '+JSON.stringify(mime[path.extname(f)])+')),').join('\n')+'\n _ => None,\n }\n}\n';
fs.writeFileSync(path.join(root,'src-tauri/src/assets.rs'),code);

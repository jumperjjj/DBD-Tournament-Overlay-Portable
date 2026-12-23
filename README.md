# DBD Tournament Overlay Portable

Aplicativo Windows portátil para campeonatos de Dead by Daylight. Esta é a **3.0 — Teste 1**, independente do DBD Overlay Studio.

Extraia o ZIP para uma pasta do seu usuário e abra `DBD-Tournament-Overlay.exe`. Não há instalador. As configurações ficam em `Dados/`, ao lado do executável. Requer Windows 10/11 x64 com WebView2 Runtime.

## Transmissão

Controle tudo pelo aplicativo. O botão **Copiar link OBS** fornece uma fonte de navegador local para configurar em **1920 × 1080**. Mantenha o aplicativo aberto durante a transmissão. O OBS não precisa de dock.

Uma janela transparente também mostra o placar no desktop. Desbloqueie a posição para arrastar; bloqueie novamente para os cliques atravessarem a overlay. Fechar o controle recolhe o aplicativo para a bandeja. O menu **Sair e encerrar overlay** encerra tudo.

## Estilos novos

Arena, Horizonte, Obsidiana e Circuito mostram o placar numérico. Eclipse, Pulso, Nexus e Fragmento usam marcações de vitórias. Os oito estilos espelham a composição do time B: nomes, ícones, contadores e vitórias mantêm a leitura correta.

MD3/MD5, set atual, time de killer, geradores, ganchos e primeiros ganchos continuam disponíveis. Cores independentes, degradê, opacidade e escala atualizam ao vivo. A prévia no aplicativo acompanha a fonte do OBS.

Os estudos de composição usaram a transmissão da [Revival Divisions League](https://www.twitch.tv/videos/2958743937?t=0h8m0s), o [HUD do VCT](https://valorantesports.com/pt-BR/news/vct-2025-season-wrap-up) e a [produção da BLAST](https://blast.tv/article/blast-fall-final-2023-innovations) como referências. Os estilos deste projeto foram desenhados separadamente; não incluem logos ou arquivos gráficos dessas ligas.

## Desenvolvimento

```powershell
npm ci
npm test
npm run preview
cargo test --manifest-path src-tauri/Cargo.toml
npm run dist
node scripts/smoke-native.cjs
```

O build usa Tauri/Rust com HTML, CSS e JavaScript locais. O servidor escuta somente `127.0.0.1:8766`. O estado é validado no servidor e persistido antes da transmissão via SSE. A interface envia alterações locais imediatamente e reúne apenas alterações ainda não enviadas.

O GitHub Actions verifica JavaScript, Rust, inicialização nativa, origem das requisições e persistência. O ZIP de teste contém o executável e instruções, sem instalador. O teste nativo usa dados temporários isolados.

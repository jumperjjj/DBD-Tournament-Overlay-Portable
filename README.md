# DBD Tournament Overlay Portable — 3.0 / Teste 3

Aplicativo portátil para campeonatos e partidas ranked de Dead by Daylight. Distribuição de teste, sem instalador e sem publicação de release.

Extraia o ZIP em uma pasta do seu usuário e abra DBD-Tournament-Overlay.exe. Feche o portátil anterior antes de abrir a nova versão. Requer Windows 10/11 x64 e WebView2 Runtime.

## Seis estilos novos

Sacro, Ápice e Fenda usam placar numérico. Trilho, Fragmento e Véu usam marcações, com três desenhos exclusivos. Os seis estilos têm composições próprias e mais compactas. A base é escura, com detalhes amarelos; cores independentes por time são opcionais.

Da esquerda para a direita, o Time A mostra **1ST hook → hook → geradores**; o Time B mostra **geradores → hook → 1ST hook**. Os símbolos e números têm sombra para leitura. O rótulo 1ST é pequeno e fica junto ao gancho. O degradê dos dois lados é espelhado.

As fotos de killers são opcionais, escolhidas na galeria compartilhada com o Studio: à esquerda, fora do card do Time A; à direita, fora do card do Time B. Não há espaço reservado para emblemas de time.

## Personalização

As abas Tamanho, Overlay, Glow, Textos e Imagens controlam largura, tamanhos dos nomes, números, símbolos e marcadores, degradê, fontes e fotos. O glow acompanha as letras e números; os fundos não recebem glow.

MD3/MD5, placar, set, geradores, ganchos e primeiros ganchos continuam editáveis ao vivo. As alterações aparecem imediatamente na prévia. A janela transparente pode ser desbloqueada para arrastar, com cursor de quatro setas sobre a arte. O botão Centralizar overlay, no cabeçalho, retorna a janela ao topo e ao centro do monitor. Bloquear a posição permite que os cliques atravessem até o jogo.

## Link online do OBS

O aplicativo gera um endereço exclusivo em https://dbd-tournament-overlay.pages.dev/overlay/ seguido de um identificador aleatório. Use o botão Copiar link OBS e uma Fonte de Navegador em **1920 × 1080**. Não é necessário dock no OBS nem conta no aplicativo.

O mesmo endereço é preservado ao fechar e reabrir. Configurações e identificação ficam na pasta Dados, ao lado do executável. Preserve essa pasta ao mover ou atualizar o portátil. Mantenha o aplicativo conectado à internet durante a transmissão. A credencial de escrita fica local e não aparece na fonte pública.

Fechar a janela recolhe o aplicativo para a bandeja. Use Sair e encerrar overlay no ícone da bandeja para encerrar tudo.

## Desenvolvimento e verificações

Execute npm ci, npm test e npm run preview para testar a interface. Gere os recursos com node scripts/embed-assets.cjs; compile com npm run dist. O teste nativo é node scripts/smoke-native.cjs; DBD_TEST_ONLINE=1 verifica também a sincronização online com dados temporários isolados.

Os testes verificam espelhamento, seis estilos, glow de texto, sanitização, fotos opcionais, limites, persistência, controle das janelas e estabilidade do link. O aplicativo usa Tauri/Rust, HTML, CSS, JavaScript e SVG. Os serviços de transmissão em Workers/Pages têm fonte em scripts/cloud.

A transmissão da [Revival Divisions League](https://www.twitch.tv/videos/2958743937?t=0h8m0s) foi usada como referência de hierarquia e distribuição; os desenhos são próprios e não contêm arquivos gráficos da liga.

# Sobrado Ipê — tour 3D

Landing de venda de um sobrado de 276 m² (cliente Daniel Barros), com tour 3D em three.js.
A luz é gravada no Blender (Cycles) e o site só mostra as texturas assadas. Responder sempre em pt-BR.

## Branch `v2`: a página com o tour novo

- **O que muda:** a página é a mesma, mas o 3D é o tour da pasta `tour/`, num iframe fixo atrás do conteúdo.
  `js/casa.js`, `img/3d/` e o pipeline do Blender, descritos abaixo, são da versão 1: a página da `v2` não os usa.
- **`js/pagina.js`:** rolagem, cartão, galeria e WhatsApp. As paradas são o roteiro do tour; nome, área e texto vêm de `tour/tour.json`.
- **`tour/`:** cópia de `Tour 3D da casa/` (o original, que não se altera) com um modo "dentro do site" no `tour.js` (`SITE`, `noSite`).
  - `TOUR.site` conduz a câmera: `orbita`, `parada`, `arrasta`, `para`, `entra` e `sai`. O tour avisa a página pelo evento `tour`.
  - `casa.glb` foi extraído do `casa.json` original; `casa.bin` é ele em gzip, o que o navegador baixa (6,8 MB).
- **Abertura:** foto fixa (`img/fotos/fundos-piscina.webp`, em `.capa`); o 3D carrega por trás, parado, e só aparece no percurso.
  Ao rolar, a câmera voa de fora (`poseOrb`) até a entrada. `scripts/capa.py` é só da versão 1.
- **Vercel:** o `.vercelignore` libera `tour/` e deixa fora `img/3d/` e `js/casa.js`.
- **Teste:** o `http.server` recusa conexões se vários navegadores abrirem a página no mesmo instante.

## Regras do projeto

- **Paredes, escada e aberturas** seguem a planta aprovada (`Prancha 0*.pdf`, `dados/paredes.json`).
  **Móveis, acabamentos, decoração e enquadramento** seguem as fotos do cliente (`WhatsApp Image *.jpeg`, `img/fotos/`).
- Fazer só o que foi pedido. Exemplo: "qualidade 100%" queria dizer tirar os limites do site, não regravar a luz.
- Não reduzir resolução de textura nem de bake.
- Não commitar.
- A pasta não é repositório git: antes de mudanças grandes, faça backup (ex.: `blender/assado/_vN_antes/`).
- Replicate: o token fica em `../Cafeteria/.env`. Ler por regex e nunca imprimir. O modelo padrão é o mais barato, `flux-schnell`.
- O carro é "2015 Hyundai Tucson", de razor24, licença CC BY 4.0. O crédito no rodapé do `index.html` é obrigatório; não remover.

## Ferramentas

- **Blender 5.3:** `C:/Program Files (x86)/Steam/steamapps/common/Blender/blender.exe`, com GPU GTX 1650 de 4 GB.
- **Python:** `C:/Python311/python.exe` com `PYTHONUTF8=1`. O Playwright precisa de `executable_path` apontando para o Chrome.
- **Servidor local:** `C:/Python311/python.exe -m http.server 5182`, para acessar em http://localhost:5182/.

## Pipeline

1. **Cena:** `blender/casa.py` monta o prédio; `interior.py` traz móveis e luzes; `comum.py` tem as funções comuns.
   - Os modelos ficam em `blender/modelos/*.glb` e as texturas em `blender/texturas/`.
   - `scripts/gerar-assets.mjs` gera os objetos (FLUX → TRELLIS) e as texturas.
2. **Teste de câmera:**
   ```
   blender -b -P blender/casa.py -- --lote <arquivo.json> --tamanho 800 --amostras N
   ```
   - Cada câmera é `[nome, x, y, z, alvo_x, alvo_y, alvo_z, lente]`.
   - O resultado sai em `blender/render/lote_<nome>.png`.
   - As câmeras do tour estão em `blender/cameras.json`.
3. **Bake:** rode `sh blender/assar_uma_por_vez.sh` em segundo plano.
   - Ele grava uma peça por processo e espera ter pelo menos 5 GB de RAM livre.
   - Só grava as peças sem PNG em `blender/assado/`; com todas prontas, apenas exporta `blender/export/casa.glb` e `img/3d/assado.json`.
   - `blender/arvores3d.py` exporta `blender/export/arvores3d.glb`.
   - Para regravar algumas peças, mova os PNGs delas para uma pasta de backup e rode o script.
   - O log fica em `blender/assar.log` e termina com `fim, codigo X`. Um bake completo leva cerca de 2 h.
   - Se a memória estourar e o processo morrer, espere 5 minutos e rode de novo; ele continua de onde parou.
4. **Texturas:** `C:/Python311/python.exe scripts/texturas-3d.py` preenche o vazio entre as ilhas do UV e salva `blender/preenchido/*.png` (e `img/3d/ceu.webp`).
5. **Otimização:** `node scripts/otimizar-3d.mjs [casa|arvores|texturas]` (sem argumento faz tudo; as dependências ficam em `scripts/node_modules`).
   - **Texturas:** saem em `img/3d/tex/`: KTX2 ETC1S, qualidade 255, com mipmaps, na resolução do bake. `tex/texturas.json` diz o formato de cada uma.
     As de 4096 px ficam em WebP 100, porque o `ktx2-encoder` (wasm) não aceita mais de 12 Mpx.
   - **Casa:** é dividida em partes, gravadas em `img/3d/casa/<parte>.glb` com meshopt. A versão do celular fica em `img/3d/casa-m/`, com os objetos acima de 10 mil triângulos simplificados.
     As partes são a estrutura (paredes, jardim, carro), `social`, `servico`, `suite01`, `suite02`, `suite03` e `mezanino`, definidas pela função `parte()`.
   - **Árvores:** `img/3d/arvores3d.glb` e `arvores3d-m.glb`. O KTX2 das árvores leva cerca de 15 min.
   - **Vistas:** com o servidor no ar, `scripts/vistas.py` mede que partes cada parada mostra e grava `img/3d/vistas.json`.
     Rode de novo ao mudar uma câmera de parada ou a divisão das partes.
6. **Capas:** com o servidor no ar, `scripts/capa.py` gera `img/3d/capa.webp` e `capa-m.webp`, o primeiro quadro que abre sem espera.
   Refazer as capas sempre que algo visível na abertura mudar.

**Passeio livre (só no branch `teste-passeio`):**
- **O que é:** a pasta `passeio/` é uma cópia exata do artifact "Tour 3D da casa" (`https://claude.ai/artifact/EPGJJQhRrpEDRG1EKd8KSR`, slug `6c6297ea-4d26-44e9-9ab9-ed4c2e31fd22`).
  Foi exportada pelo menu do artifact (⋯ → Exportar → ZIP), porque a ferramenta de artifacts não baixa arquivos acima de 4 MB e o `casa.glb` tem 7,9 MB.
- **Funcionamento:** é independente do site e do pipeline, com `casa.glb` e `luz.webp` próprios. Abre em http://localhost:5182/passeio/.
  `window.TOUR` expõe `poe`, `porId`, `iniciaGuia` e o resto, para testar.
- **Origem da casa:** é a estrutura do CAD, que o usuário recusou para o site em 2026-12-22. As coordenadas são as do CAD, já em metros: x da planta = x + 2,05 e y da planta = 30,1 − y.
- **Vercel:** o `.vercelignore` ainda não libera `passeio/`. Com ele, o deploy passa dos 100 MB do plano Hobby.

## Coordenadas

- **Planta:** metros do terreno. x vai para a direita (0 a 14); y vai do fundo/piscina (0) à rua (35). z é a altura.
- **Blender:** Y = −y da planta. `cx(mat, x1, x2, z1, z2, y1, y2)` já faz essa conversão.
- **Níveis:**
  - térreo: piso 0,45;
  - laje: 3,45 a 3,65;
  - forro superior: 6,65;
  - laje de cobertura: 6,65 a 7,05.

## Site (`js/casa.js`)

- **Materiais:** `MeshBasicMaterial` com o mapa assado, e a cor é a escala `k` de `escalas`.
  - Vidro, água e guarda-corpo são desenhados em tempo real, com reflexo do céu.
  - **Oclusão (N8AO + SMAA):** fica ligada desde a abertura, menos na placa integrada; `window.__casa.oclusao(false)` desliga.
    - O céu e o vidro passam pela inversa do ACES (`paraCena`), senão desbotam.
    - Com a oclusão ligada, o vidro é desenhado depois do tom de tela (`passoVidro`, camada 1).
- **Carregamento por partes:** a estrutura, as árvores e as partes da vista atual chegam antes de a cena aparecer; depois vêm as das paradas vizinhas.
  - No computador, o resto chega em seguida e fica carregado.
  - No celular, só ficam as partes da parada atual e das vizinhas; as outras são descartadas.
  - Enquanto a parte de um cômodo não chega, a foto do ambiente cobre a tela.
- **Desenho sob demanda:** com a câmera parada, só redesenha quando algo muda.
  - Nas paradas externas com a piscina à vista, a água continua animada a 30 quadros/s.
- **Perfil leve (`LEVE`):** vale para o celular e para placa de vídeo integrada (`PLACA_FRACA`).
  - Celular: `pointer: coarse` com tela menor que 900 px, ou o parâmetro `?celular`.
  - Placa integrada: o nome da placa (`WEBGL_debug_renderer_info`) é Intel (menos Arc), Radeon de notebook, Mali/Adreno/PowerVR ou software.
  - Usa a malha e as árvores simplificadas, desliga o reflexo do piso e limita o pixel ratio a 1,5. As texturas são as mesmas.
  - A oclusão roda em meia resolução no celular e fica desligada na placa integrada (lá, mesmo em meia resolução, ela derruba para 18 quadros/s).
  - Na Intel UHD deste notebook, o perfil máximo roda a 3–4 quadros/s, e o leve a 56–60.
- **Ajuste pelo FPS (`NIVEIS`, `ajustarQualidade`):** vale para todo aparelho. Mede janelas de 1,5 s com a câmera andando.
  - Se a mediana ficar abaixo de 28 quadros/s, desce um nível por vez. Só desce, nunca sobe.
  - Computador: pixel ratio 2× com oclusão → nativo com oclusão → nativo sem oclusão → 1.
  - Leve: 1,5 → 1,25 sem oclusão → 1.
- **Paradas:** a lista `PARADAS` tem câmera, alvo, lente e texto de cada parada; `ext` marca as externas.
  - Os índices são: 0 fachada, 2 sala, 3 estar/jantar, 4 cozinha, 5 lavanderia, 6 escada, 7 suíte 01, 8 banheiro, 9 suíte 02, 10 suíte 03, 11 deck, 12 fundos.
  - Cada parada aceita `exp` e `joelho` próprios.
- **Clima:** `CLIMA_FORA` e `CLIMA_DENTRO` controlam a exposição, o tom quente, a compressão de brilho e os LEDs.
  - Ao entrar num cômodo, a exposição cai para 0,38 e a luz fica âmbar.
- **Carro:** `pintura()` aplica um reflexo fresnel só na lataria clara.
- **Depuração:** `window.__casa` expõe `PARADAS, renderer, THREE, scene, ir, oclusao, estat, partes, PLACA, LEVE, NIVEIS, nivel, modo, idx, camera, orbita`.
  - `?debug` abre um painel com `renderer.info` (draw calls, triângulos, texturas, memória), o perfil, o nível e a placa.
  - `?debug=continuo` redesenha sempre, para medir o FPS. O ajuste pelo FPS continua ligado.
- **Qualidade máxima no computador com placa dedicada:** malha inteira, pixel ratio de no mínimo 2 e oclusão em resolução cheia.
  - Só cede se o FPS cair. Na GTX 1650 fica entre 52 e 60 quadros/s, sem ceder.

## Publicação (Vercel)

- **Arquivos:** o `.vercelignore` libera só `index.html`, `css/`, `js/` e `img/`, cerca de 95 MB. O plano Hobby aceita até 100 MB por deploy.
- **Comandos:** na pasta, `vercel` gera uma prévia e `vercel --prod` publica. O site é estático, sem build (framework "Other").
- **Plano:** o Hobby não permite uso comercial; o site do cliente deve ir para o plano Pro ou para a conta do cliente.
- **Tráfego:** cada visita baixa de 48 a 64 MB.
- **GitHub:** o `.gitignore` deixa fora o que é gerado, baixado, local ou do cliente (cerca de 310 MB sobem).
- **README:** o `README.md` documenta o projeto para pessoas: como rodar, o pipeline, a Vercel, o GitHub e como recuperar o que fica fora do Git. Atualize-o junto com este arquivo.

## Armadilhas

- `importar_objeto` (`comum.py`) junta modelos com várias malhas. Remova os vazios só depois do `join`.
- Ao inserir um objeto novo, os nomes dos repetidos mudam (`espada` → `espada_002`), e os PNGs do bake seguem esses nomes.
- O TRELLIS.2 foi testado e não substitui o TRELLIS: compare em `blender/render/comparacao_camas.png`.
- **Medir FPS:**
  - Neste notebook, o navegador usa a Intel UHD por padrão. No Playwright, `--force_high_performance_gpu` liga a GTX 1650.
  - A janela do navegador em segundo plano fica presa em cerca de 1 quadro/s, então medir lá não vale.
  - O `http.server` deixa o navegador guardar o `casa.js` antigo; depois de mudar, recarregue com Ctrl+Shift+R.

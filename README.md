# Sobrado Ipê: tour 3D

Landing de venda de um sobrado de 276 m² com um tour 3D no navegador (three.js). O visitante gira a casa por fora e,
rolando a página, percorre 13 paradas, da rua às suítes. Cada parada traz uma foto do ambiente e a metragem do projeto.

A luz não é calculada no navegador. Ela é gravada no Blender (Cycles) e o site mostra as texturas já iluminadas
("bake"), por isso o tour parece um render mesmo em computadores simples.

> **Branch `v2`:** mesma página, com outro tour 3D (pasta `tour/`, conduzida por `js/pagina.js`). A abertura é uma foto do imóvel,
> a rolagem percorre 16 ambientes e "Andar pela casa" abre o tour completo. O que este arquivo diz sobre `js/casa.js`,
> `img/3d/` e o Blender vale para a versão 1 (`main`).

## Rodar no computador

```
python -m http.server 5182
```

Abra http://localhost:5182/. Depois de mudar arquivos, recarregue com **Ctrl+Shift+R**, porque o navegador guarda os
antigos.

| Endereço | O que faz |
|---|---|
| `/?debug` | Painel com draw calls, triângulos, texturas, memória, perfil de qualidade e placa de vídeo |
| `/?debug=continuo` | Redesenha sem parar, para medir o FPS |
| `/?celular` | Força o perfil leve (o do celular) no computador |

## Pastas

| Pasta | Conteúdo |
|---|---|
| `index.html`, `css/`, `js/` | O site. O tour todo está em `js/casa.js` |
| `img/3d/` | A casa, as árvores e as texturas que o site carrega (gerados pelo pipeline) |
| `img/fotos/` | Fotos dos ambientes |
| `blender/` | A cena: `casa.py` (prédio), `interior.py` (móveis e luzes), `comum.py`, `cameras.json` |
| `blender/modelos/`, `blender/texturas/` | Móveis 3D e texturas usados na cena |
| `scripts/` | Pipeline: preencher texturas, otimizar, medir vistas, gerar capas |
| `dados/` | Paredes extraídas da planta aprovada |
| `passeio/` | Passeio livre pela casa, só no branch `teste-passeio` (veja abaixo) |

## Como o 3D é feito

1. **Cena:** `blender/casa.py` monta o prédio pela planta; os móveis seguem as fotos do cliente.
2. **Bake:** `sh blender/assar_uma_por_vez.sh` grava a luz de cada peça. Leva cerca de 2 h na GTX 1650, e só refaz as
   peças sem imagem em `blender/assado/`.
3. **Texturas:** `python scripts/texturas-3d.py` preenche as bordas das texturas.
4. **Otimização:** `node scripts/otimizar-3d.mjs` grava em `img/3d/`:
   - texturas em KTX2 (as de 4096 px ficam em WebP);
   - a casa dividida por cômodo, com uma versão simplificada para o perfil leve;
   - as árvores.
5. **Vistas e capas:** com o servidor no ar, `scripts/vistas.py` mede que cômodos cada parada mostra e
   `scripts/capa.py` gera a imagem de abertura.

Os detalhes de cada passo, as coordenadas e as armadilhas estão no `CLAUDE.md`.

## Passeio livre (branch `teste-passeio`)

Cópia exata do artifact "Tour 3D da casa" do Claude (`https://claude.ai/artifact/EPGJJQhRrpEDRG1EKd8KSR`), exportado em
ZIP em 2026-12-23. Abre em http://localhost:5182/passeio/, separado do site.

- **O que faz:** a pessoa anda pela casa com as setas ou W A S D, com a alavanca na tela do celular ou clicando no chão.
  As portas abrem quando ela chega perto. Há uma visita guiada por 16 cômodos e uma planta por andar para escolher o
  cômodo.
- **Arquivos:** `index.html`, `tour.js`, `tour.json` (cômodos, roteiro, planta e mapa de onde dá para andar), `casa.glb`
  (a casa, 7,9 MB), `luz.webp` (a luz gravada) e `capa.jpg`. O three.js 0.186.1 e a fonte Figtree vêm de CDN.
- **Origem da casa:** a mesma estrutura do modelo CAD (níveis 0,90 e 4,05; x vai de 0 a 9,9 e y = 0 na frente). Não é a
  cena do `blender/`, então o bake deste projeto não muda o passeio.
- **Para publicar junto com o site:** acrescente `!/passeio` ao `.vercelignore`. Com ele, o deploy passa de 95 para
  cerca de 104 MB, acima dos 100 MB do plano Hobby.

## Qualidade e desempenho

- **Placa de vídeo dedicada:** qualidade máxima, com resolução dobrada, oclusão de ambiente e reflexo no piso.
- **Celular e placa integrada** (Intel, Radeon de notebook): perfil leve, com malha simplificada, sem reflexo e
  resolução de até 1,5×. Na Intel UHD, o máximo roda a 3–4 quadros/s e o leve a 56–60.
- **Ajuste automático:** em qualquer aparelho, se o FPS ficar abaixo de 28, a qualidade desce um nível por vez.
- **Carregamento:** a casa chega por cômodo. A estrutura vem primeiro, e a foto do ambiente cobre a tela até o cômodo
  chegar. Com a câmera parada, a cena só redesenha quando algo muda.

> Em notebooks com duas placas, o Windows costuma pôr o navegador na integrada. Para ver o máximo, abra
> Configurações → Sistema → Tela → Elementos gráficos, escolha o navegador e marque **Alto desempenho**.

## Publicar na Vercel

O site é estático, sem build. O `.vercelignore` libera só `index.html`, `css/`, `js/` e `img/`, cerca de 95 MB.

```
npm i -g vercel
vercel login
vercel          # prévia, para testar
vercel --prod   # no ar
```

Na primeira vez, aceite o padrão: framework "Other", sem comando de build. O domínio próprio é configurado na Vercel,
em Settings → Domains. Ela mostra os registros de DNS que você deve criar no registro.br.

Antes de escolher o plano:

- **Uso comercial:** o plano Hobby (grátis) não permite. O site de um cliente vai no plano Pro ou na conta do cliente.
- **Tamanho:** o Hobby aceita até 100 MB por deploy. O site tem 95 MB.
- **Tráfego:** cada visita baixa de 48 a 64 MB. O Hobby inclui 100 GB por mês (cerca de 1.500 a 2.000 visitas) e o Pro,
  1 TB.

## GitHub

O `.gitignore` deixa o repositório com cerca de 310 MB. Sobem o site, o código, a cena e os modelos e texturas.

Ficam de fora (o arquivo explica cada linha):

| O quê | Por quê | Como recuperar |
|---|---|---|
| `blender/assado`, `preenchido`, `export`, `render`, logs | São gerados | Rodar o pipeline (bake, texturas, otimização) |
| `scripts/node_modules` | Pacotes do npm | `cd scripts && npm install` |
| `blender/modelos/poly_haven` | Árvores do Poly Haven, com arquivos acima de 100 MB, que o GitHub recusa | Baixar o `.blend` 2k em polyhaven.com (veja abaixo) |
| `scripts/basis-1.50` | Ferramenta baixada, sem uso no pipeline | Não é necessária |
| `_backup-*`, `modelos/_antigos`, `modelos/_teste_trellis2` | Cópias e testes locais | Não vão para o repositório |
| `Prancha *.pdf`, `WhatsApp Image *.jpeg` | Arquivos originais do cliente | Ficam só no computador |

As árvores só são necessárias para refazer `img/3d/arvores3d*.glb`. Os modelos ficam em
`blender/modelos/poly_haven/<nome>/`: `jacaranda_tree`, `island_tree_01`, `island_tree_02`, `tree_small_02`,
`searsia_burchellii`, `searsia_lucida`, `shrub_02` e `shrub_04`.

Para deixar o repositório com uns 100 MB, descomente `blender/modelos/` e `blender/texturas/` no fim do `.gitignore`.
Nesse caso, guarde essas pastas em outro lugar: os modelos foram gerados com IA, sem como repetir igual.

Cada vez que o pipeline roda de novo, os `.glb` e `.ktx2` que mudaram entram de novo no histórico, com dezenas de MB.
O GitHub recomenda manter o repositório abaixo de 1 GB; se crescer além disso, a saída é o Git LFS.

Primeiro envio (repositório privado):

```
git init
git add .
git status      # confira a lista antes de commitar
git commit -m "Tour 3D do Sobrado Ipê"
gh repo create sobrado-ipe --private --source=. --push
```

Com o repositório no GitHub, dá para ligar a Vercel a ele e publicar a cada push. O `.vercelignore` continua valendo.

## Ferramentas

- **Blender 5.3**, com GPU para o bake.
- **Python 3.11:** Pillow, NumPy, Playwright (precisa do Chrome instalado). Para extrair as paredes da planta, também
  PyMuPDF e SciPy.
- **Node** (testado no 22): dependências em `scripts/package.json`.
- **Replicate**, só para gerar móveis e texturas novos (`scripts/gerar-assets.mjs`).

## Créditos

- Carro: "2015 Hyundai Tucson", de razor24 (Sketchfab), licença CC BY 4.0. O crédito no rodapé do site é obrigatório.
- Árvores: Poly Haven (CC0).
- Móveis e texturas: gerados com FLUX e TRELLIS (Replicate).
- Bibliotecas carregadas pelo unpkg: three.js e N8AO.

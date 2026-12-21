# Posto Premium 3D — instruções do projeto

Reconstrução 3D navegável (Three.js + Vite) de um posto Shell. Peças detalhadas são
modeladas no Blender por script (`blender/*.py` → `src/assets/modelos/*.glb`) e carregadas
por `src/core/Assets.js`; sem o GLB, cada construtor volta ao modelo procedural antigo.

## Padrão de qualidade da modelagem

PADRÃO DE QUALIDADE OBRIGATÓRIO (vale sempre, sem o usuário pedir): 1) nenhum objeto real visível pode ser cubo/cilindro cru; modele a forma de verdade (perfil girado, chanfros, espessura, detalhes). 2) nada atravessando, flutuando ou afundado; papéis e placas com espessura. 3) materiais reais (madeira com veios, metal, vidro/plástico transparente, desgaste). 4) antes de entregar, aproxime a câmera em cada objeto, compare com as fotos e corrija o que parecer bloco ou falso; repita até passar. 5) entregue em alta resolução (≥1920 px), antes e depois lado a lado, dizendo o que ainda está estimado. 6) nunca mude posições aprovadas.

## Regras fixas do proprietário

- Refinamento nunca muda posição, rotação ou tamanho de objetos aprovados. Conferir com o
  registro de posições (snapshot) antes/depois.
- Só recursos grátis (nada de geração paga de modelos, imagens, vídeos ou render na nuvem).
- Commit e push a cada etapa que funcionar; relatório em português dizendo o que foi e o que
  não foi conferido. Progresso do trabalho longo em `PROGRESSO.md`.
- Objetos repetidos: modelar um perfeito e copiar (instâncias).

## Comandos

- `npm run build` → `dist/`; `npm run build:single` → `dist-single/index.html` (arquivo único).
- Blender: `blender -b -P blender/<peca>.py -- <saida.glb> blender/<peca>.blend`; otimizar com
  `gltf-transform optimize --compress meshopt --simplify false --join false --instance false
  --palette false --flatten false --prune-attributes false`.
- Oclusão das salas: depois de mudar paredes, fachadas, forros ou pisos, refazer `src/config/oclusao.json`
  com `npm run build`, servir `dist/` e `URL=http://localhost:4321/ node scripts/oclusao.cjs` (sem isso a
  oclusão da sala alterada se desliga sozinha — fica tudo desenhado, sem erro visual).

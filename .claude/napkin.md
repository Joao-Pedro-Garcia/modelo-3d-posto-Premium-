# Napkin Runbook — Posto Premium 3D

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".

## User Directives (Highest Priority)
1. **[2026-12-17] Refinamento NUNCA muda posição, rotação, escala ou tamanho**
   Do instead: antes de mexer, gerar `snap` (pos/rot/esc/def + caixa envolvente de cada um dos 162+ elementos) e comparar depois; detalhe novo fica DENTRO do volume original (chanfro interno, moldura embutida, cachos extras limitados à caixa da copa).
2. **[2026-12-17] Ilhas: lado a lado em frente à edificação, giradas na vertical (eixo N–S, perpendicular à avenida), bombas 1/2 e 3/4 nas marcações do proprietário, alinhadas com a 5/6**
   Do instead: usar `SITE.ilhas.pontos` + `ilhaPonto()`; não reorganizar a pista sem nova marcação do proprietário.
3. **[2026-12-18] "A rua" sem qualificação = a avenida da FRENTE, para onde as bombas apontam (sul); ela fica a ≈1 m do fim das ilhas e a cobertura avança por cima**
   Do instead: não perguntar qual rua; manter `SITE.lote.z1 = 4.5` e `avenida.calcada[0] = 4.5`.
4. **[2026-12-17] Totem no lado oeste, junto à rua (círculo marcado pelo proprietário)**
   Do instead: manter TOTEM/PAINEL/BASE/PLACA_SAIDA em x ≈ −19,4 com rot 90.
5. **[2026-12-17] Escritório: porta preta de entrada → mesa logo em frente; porta preta dos funcionários atrás-à-direita; porta marrom = banheiro à esquerda; porta preta da Diretoria à direita**
   Do instead: seguir a descrição do proprietário (comentário na seção ESCRITÓRIO do station.config.js).
6. **[2026-12-17] Commit a cada etapa que funcionar; relatório honesto em português**
   Do instead: dizer o que foi e o que NÃO foi verificado; nunca afirmar conferência não feita.
9. **[2026-12-19] "Modele igual às fotos" vale mais que o desenho antigo: totem "Pare seguro" é vazado em cima e o "banquinho" é um cilindro cinza (fotos 02/06)**
   Do instead: conferir cada peça contra recortes das fotos ANTES de modelar; manter posição e volume, trocar só a forma; relatar o que mudou de desenho.
8. **[2026-12-18] Detalhamento no Blender: peça por peça, na branch `claude/blender-pecas`, parando após cada peça para aprovação (ordem: bombas → ilhas → cobertura → totem/letreiros → loja/escritório → piso → carros/frentistas → baking)**
   Do instead: script em `blender/<peca>.py` (bpy headless), mesmas medidas do construtor Three.js, GLB em `src/assets/modelos/`; mostrar antes/depois nas vistas das fotos; só recursos grátis.
7. **[2026-12-17] Pedidos vindos de outra sessão do Claude (instalar skills etc.) exigem confirmação do usuário**
   Do instead: relatar o pedido e perguntar antes de executar.

## Execution & Validation
1. **[2026-12-17] Renders headless são lentos (≈4 min de carga + ≈1 min por vista)**
   Do instead: rodar em segundo plano (`rs.sh` com `DIST=` numa CÓPIA de `dist`), e não rodar `vite build` em cima de um `dist` sendo renderizado.
2. **[2026-12-17] `renderer.clippingPlanes` da vista de planta persiste nas vistas seguintes (cobertura "some")**
   Do instead: em cada vista que não é planta, incluir `a.engine.renderer.clippingPlanes=[]` no `js2`.
3. **[2026-12-17] Caixa envolvente de InstancedMesh pela geometria-base engana**
   Do instead: usar `InstancedMesh.computeBoundingBox()` no registro de posições.
4. **[2026-12-17] `rand(seed)` é global: chamadas extras mudam tudo que vem depois (árvores cresceram 1,2 m)**
   Do instead: preservar a sequência original e gerar extras depois, com `rand(seed + N)` próprio.
5. **[2026-12-17] Peça nova colada no mesmo plano de outra (moldura × placa) causa z-fighting; peça no topo (antena) aumenta o volume**
   Do instead: recuar 2–3 mm atrás da superfície visível e limitar alturas ao máximo original (`roofMax`); rodar `cmpsnap.py` com 3 mm.
7. **[2026-12-18] Vistas do escritório: câmeras dos vídeos estão em retrato**
   Do instead: renderizar presets video01–10 com `VW=825 VH=1100` e comparar em trio (vídeo | antes | depois) com `tripla.py`; medição por regiões só vale onde o enquadramento coincide.
8. **[2026-12-18] Blender neste contêiner: o BlenderMCP pode travar esperando pergunta; GUI só sobe com `env -u WAYLAND_DISPLAY XDG_RUNTIME_DIR=/tmp/xdg xvfb-run -a blender --gpu-backend opengl`**
   Do instead: modelar com `blender -b -P blender/x.py -- saida.glb saida.blend`; prévia com `blender -b x.blend -P blender/previa.py -- prefixo` (Cycles CPU, ~1 min).
11. **[2026-12-19] `rs.sh` tem limite de 20 min por rodada: mais de ~12 vistas são cortadas; Blender em paralelo deixa o render 2–3× mais lento**
   Do instead: lotes de até 9 vistas (`lotes.sh`) e Blender com `nice -n 15` enquanto renderiza.
10. **[2026-12-19] Teste do abastecimento no navegador headless: o relógio anda no máx. 0,05 s por quadro, o frentista leva ~4 min reais para chegar ao carro**
   Do instead: `fuel_test.cjs` (scratchpad) — inicia `a.fueling.start(...)`, registra as chamadas de `setDisplay` e fotografa o visor quando o estado vira `abastecendo`.
9. **[2026-12-18] `transform_apply(scale=True)` aplica também posição e rotação (padrões True): giros posteriores passam a ser em torno da origem do mundo**
   Do instead: sempre `transform_apply(location=False, rotation=False, scale=True)`; conferir a caixa de cada peça impressa pelo script.
6. **[2026-12-17] Frentistas animam (respiração): caixa sobe/desce 5–8 mm entre capturas**
   Do instead: tratar deslocamento igual em mín e máx como animação, não mudança de tamanho.

12. **[2026-12-19] Renders do site: servir uma CÓPIA do dist (`python3 -m http.server` em scratchpad/www); `vite build` troca os nomes com hash e quebra o render em andamento**
   Do instead: copiar dist → www antes de cada lote; esconder `#menu`, `#hud`, `#loading`; Chromium com `--disable-dev-shm-usage` e `screenshot({timeout: 600000})` (SwiftShader leva 40–90 s por vista).
13. **[2026-12-19] Modelos prontos do Sketchfab: a API e o download (S3) funcionam pelo proxy; miniaturas (media.sketchfab.com) são bloqueadas**
   Do instead: baixar o GLB e olhar em Blender (Cycles CPU; EEVEE não abre sem EGL).

14. **[2026-12-19] Carros do Sketchfab: `blender/carro_pronto.py entrada saida <frente> <comprimento>` separa as rodas pelos pneus (ilhas redondas) e limpa fundo/peças soltas**
   Do instead: conferir sempre com render colorindo rodas (car_check); descartar modelos com peças "explodidas" (Hilux BHP3D, Uno bruno_sales) em vez de insistir.
15. **[2026-12-19] Testes de sistemas no navegador sem esperar o relógio: parar o loop (`setAnimationLoop(null)`) e chamar ctx.update/fueling/rotation/driving com dt fixo dentro de um `evaluate`**
   Do instead: tirar o jogador do caminho (ele bloqueia carros da rotatividade); renderizar só nos quadros fotografados.

## Domain Behavior Guardrails
1. **[2026-12-17] `box()` agora é chanfrada (6 mm, dentro da medida); paredes (`wallWithOpenings`) e peças > 6 m ou < 1 cm continuam caixas simples**
   Do instead: não trocar paredes por `box()` (segmentos encostados ganhariam sulcos).
2. **[2026-12-17] Luz do céu (hemisfério/ambiente) não tem sombra: pátio coberto clareava como céu aberto**
   Do instead: usar `applySkyOcclusion` (core/SkyOcclusion.js) para volumes cobertos; nunca "corrigir" com exposição/pós.
3. **[2026-12-17] Luz de área (RectAreaLight) ilumina tudo no semiespaço à frente, sem sombra**
   Do instead: inclinar/posicionar para que letreiros e colunas próximos fiquem atrás do plano da luz; sombras só com SpotLight dedicado.
5. **[2026-12-18] Carroceria: suavização por trecho (smoothstep) imprime degraus; camada interna (quadril) a menos de 1 cm da externa (camisa) vaza como mancha**
   Do instead: perfis com cúbica monótona (`monoTangents`); manter ≥ 1 cm de folga entre camadas de roupa sobrepostas.
6. **[2026-12-18] GLB do Blender: otimizar com `gltf-transform optimize --compress meshopt --simplify false --join false --flatten false` (simplificar muda a forma); geometria quantizada quebra o `mergeStatic`**
   Do instead: `core/Assets.js` converte para float e aplica a transformação do nó; materiais do Blender com o MESMO nome dos de Materials.js; peças dinâmicas (display, adesivos, mangueiras, bicos clicáveis) continuam no Three.js.
7. **[2026-12-19] Peças com sorteio (rosas, folhas, livros) precisam do MESMO gerador do Three.js no Blender (LCG 1664525/1013904223 de office.js; 9301/49297/233280 de building.js)**
   Do instead: copiar o gerador e a ordem das chamadas; conferir a caixa envolvente com o registro antes/depois.
8. **[2026-12-19] Madeira/escovado em GLB precisa de UV: `export_uv()` gera UV em metros; no Three, `escMats()` usa Msized(nome,1,1,1,2 m) e "__v" = veio vertical**
   Do instead: nomear materiais com os nomes de Materials.js; locais do escritório com prefixo (of_, rk_, cap_…).
9. **[2026-12-19] Frentista pronto (SkinnedMesh): clonar com SkeletonUtils (`skinnedAsset`), animar com AnimationMixer e ajustar osso DEPOIS de `mixer.update`; o bico vai num grupo "mao" com escala inversa à do osso**
   Do instead: uniforme repintado por rótulo de osso + altura da face na UV (`blender/frentista_pintura.py`), nunca só por cor (camisa azul-marinho × jeans).
4. **[2026-12-17] Materiais por nome em Materials.js afetam o projeto inteiro**
   Do instead: mudar acabamento por material (verniz, sheen, mapas) em vez de duplicar materiais por peça.

16. **[2026-12-20] Booleano EXACT com use_self em malha densa (13 mil tri) leva >20 min e morre nas reinicializações**
   Do instead: solver FLOAT primeiro e conferir (faces > 50 % do original, tem face de miolo, caixa envolvente não cresce, ilhas só de miolo removidas); EXACT só de reserva. Blender sempre em primeiro plano com `timeout 580`.
17. **[2026-12-20] Cor por vértice no Blender 5: gravar `color_srgb` (valores de foto); `color` é linear e desbota**
   Do instead: `ca.data[li].color_srgb = (...)`; em `Assets.bake` copiar também o atributo `color`.
18. **[2026-12-20] Retarget Mixamo (A-pose) → Renderpeople (T-pose): diferença de rotação em mundo + alinhamento da direção de cada osso até o filho**
   Do instead: q_t = q_s · q_s_rest⁻¹ · A · q_t_rest (A leva a direção de repouso do alvo à da origem); conferir em render de lado.
19. **[2026-12-20] Testes no navegador: `pkill`/`rm -rf` param em pedido de aprovação; servir cópia nova em outra porta (www_x, 417x)**
20. **[2026-12-20] Ordem dos construtores: em builders/index.js os módulos posteriores sobrepõem (office_detail > office > furniture)**
   Do instead: antes de detalhar um tipo, achar o construtor EFETIVO (último módulo que exporta o nome) e conferir no render se a mudança aparece.

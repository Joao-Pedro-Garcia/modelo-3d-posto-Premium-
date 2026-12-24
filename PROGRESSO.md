# PROGRESSO — trabalho autônomo "detalhamento total"

Branch atual: `claude/tender-gauss-0dzhcp` (continua `claude/carros-frentistas`) · atualizado a cada commit.

## Decisões tomadas (sem consultar o proprietário, como pedido)

1. **Base do branch:** criado a partir de `claude/blender-pecas`, e não de
   `claude/wizardly-mendel-hknj7f`. O `blender-pecas` já contém TODO o `wizardly-mendel`
   mais as peças 1–4 aprovadas (bombas, ilhas, cobertura, totem/letreiros) e o escritório
   em Blender; partir do `wizardly` perderia esse trabalho aprovado.
2. **Loja (modelos já prontos, ainda não conferidos):** incluída no branch; entra na revisão
   da etapa 6 antes de ser considerada pronta.
3. **Padrão de qualidade:** gravado em `CLAUDE.md` e no fim das skills `/blender3d` e
   `/modelo3d`.
4. **Medida de tamanho:** o registro de posições mede a caixa envolvente; peças antigas
   giradas no Three.js têm caixa inflada (ex.: capacete do armário). Diferenças desse tipo
   não são mudança de tamanho — conferir pela forma, não só pela caixa.

## Ordem do trabalho

| # | Área | Situação |
|---|------|----------|
| 1 | Escritório — revisão objeto por objeto | ✅ feito (ver ressalvas) |
| 2 | Escritório — super detalhamento | ✅ em grande parte junto com a 1 (veios, chanfros, costuras, cabos) |
| 3 | Carros detalhados e dirigíveis (teclado + toque, câmbio R/N/1–5, velocímetro, colisão) | ✅ 6 modelos do Sketchfab, faróis/lanternas à noite, colisão pelo tamanho real |
| 4 | Frentistas | ✅ modelo escaneado com esqueleto e animações, uniforme das fotos |
| 5 | Testeira | pendente |
| 6 | Loja | modelos prontos, revisão pendente |
| 7 | Troca de óleo | pendente |
| 8 | Bombas | pendente (peça 1 já em Blender) |
| 9 | Pista | pendente |
| 10 | Forro | pendente (luminárias já em Blender) |
| 11 | Detalhes extras | pendente |

## 1. Escritório — lista de objetos e revisão

Legenda: ✅ passou · 🔧 refazer · ⏳ a conferir

| Objeto | Situação | Observação |
|---|---|---|
| Garrafa d'água (mesa do diretor) | ✅ | PET real: fundo petaloide, frisos, ombro, gargalo, tampa serrilhada, água e rótulo |
| Papéis (todas as mesas) | ✅ | folhas com 0,4 mm, empilhadas a partir do tampo; fita da calculadora com espessura |
| Copos (mesa em L, frigobar) | ✅ | copo descartável de parede fina com borda; caneca oca com alça na bancada |
| Vasos (rosas, dourado, palmeira, plantinha do WC) | ✅ rosas | rosas em taça com 3 coroas de pétalas e sépalas; folhas recortadas com espessura |
| Mouse | ✅ | casca curva com botões, roda e cabo (Blender A); conferido em close-up |
| Teclado | ✅ | teclas individuais em degrau, sem bisel (11,9k→leve); close-up ok |
| Monitores | ✅ | corpo fino com moldura, pescoço e base; tela com conteúdo |
| Telefone, calculadoras | ✅ | calculadora de mesa (era bloco) refeita: cunha, visor, célula solar, 20 teclas |
| Porta-lápis / canetas | ✅ | porta-lápis oco com frisos; canetas com tampa, clipe e ponta, apoiadas no fundo |
| Maquininha de cartão | ✅ | modelada na loja A (tela, teclado, bobina) |
| Cadeiras (giratória, presidente, visitante) | ✅ | estrela 5 pés com rodízios de eixo correto; visitante com trenó apoiado no piso |
| Mesas (simples, em L, diretor ×2, arquivo, bancada) | ✅ | tampos chanfrados com veio, saias, pés e calhas; controle remoto da TV = ESTIMADO |
| Sofá | ✅ | almofadas estofadas com costura e pés |
| Armários (alto, aéreo, espelhado, aparadores, gaveteiro, estante) | ✅ | portas com puxador, frestas; livros com capa, miolo e lombada |
| Ar-condicionado (×3) | ✅ | split com aletas, visor e defletor |
| Quadros de alvarás, quadro elétrico, avisos | ✅ avisos | avisos e placa do extintor com espessura (antes eram só planos) |
| TV do CFTV, DVR, rack | ✅ | TV com moldura atrás da tela; rack com LEDs |
| Prateleiras e pastas AZ | ✅ | pasta AZ com lombada, furo e etiqueta; cores por pasta corrigidas |
| Portas (madeira, vidro fumê, vidro com grade) | ✅ | folhas e batentes em Blender; grade tijolinho real; letreiro visível |
| Janela alta, persiana, vidro da Administração | ✅ | persiana com lâminas e bastão |
| Frigobar, impressora, multifuncional | ✅ | |
| Banheiros (simples e da Diretoria) | ✅ | vaso com caixa acoplada, bancada com cuba |
| Piso e paredes | ✅ sem mudança | mantidos (texturas já aprovadas); capacho com textura repetida corrigida |

### Ressalvas honestas do escritório
- Conferido por 25 vistas de perto antes/depois (`entrega_esc`) e renders dos objetos pequenos.
- O registro de posições depois dos últimos ajustes (rodízios, bastão da persiana, faixa do
  capacete) NÃO foi refeito até o fim (processo interrompido). O anterior deu 0 mudanças de
  posição; os ajustes seguintes não mexem em posição, só em geometria interna da peça.
- Controle remoto da TV e livros da estante: detalhes ESTIMADOS (não aparecem nas fotos).

## 3. Carros — o que foi feito e conferido

- `src/systems/Driving.js`: botão **🚗 Dirigir** (entra no carro mais perto), teclado (W/↑ acelera,
  S/↓ freia, A/D vira, E/Q marcha, C câmera, F/Esc sai) e botões de toque (◀ ▶ freio acelerador,
  Marcha ▲▼, Câmera, Sair). Câmbio R·N·1–5 com velocidade máxima por marcha (25/45/70/100/140 km/h,
  ré 15). Velocímetro e marcha na tela E no quadro digital do carro (canvas atualizado ao vivo).
- Colisão: carroceria = 2 círculos; para em bombas, ilhas, colunas, paredes, frentistas e outros
  carros; limite do mapa ±115 m. Carro abastecendo não pode ser dirigido.
- Rodas giram com a velocidade, dianteiras esterçam, volante gira.
- Interior para a vista de dentro: casco aberto sob o vidro, forro das portas, piso, corta-fogo,
  quadro digital, tela central, 4 difusores com aro cromado, 3 pedais, manopla.
- Conferido: teste automático (anda, troca marcha, faz curva, freia, ré por toque, sai e volta a
  pé ao lado da porta; para a 1 cm da ponta da ilha; não sai do mapa). Arquivo único "ok 30".
- NÃO conferido / ressalvas: desempenho num celular real (aqui só navegador sem GPU, muito lento);
  vista de dentro não tem forro do teto nem colunas internas (tentativa de forro cruzou o
  para-brisa e foi retirada); som do motor não varia com a rotação; ao recarregar a página o
  carro volta à vaga original (de propósito, posição aprovada não muda).

## 3b. Carros prontos (Sketchfab) — terminados

- Os 6 carros (BMW X5, Audi R8, Mercedes SLS, Range Rover, Porsche 911 RWB, Toyota SW4) entram
  pelos GLB `src/assets/sketchfab/carro_N.glb`; nomes no cadastro trocados para os modelos reais.
- Faróis e lanternas acendem à noite (e pelo botão): brilho na posição medida em vistas
  ortográficas de cada modelo (`blender/carros_orto.py`, tabela `LUZES`), mais a mancha de luz no
  chão à frente. Conferido à noite: BMW (faróis), Audi e Range Rover (lanternas) no lugar.
- Colisão agora usa o comprimento/largura/altura do próprio modelo (antes: do carro antigo).
- Pintura com verniz e metal puro (Mercedes prata parecia cromada) limitada a metal 0,6.
- Ressalvas: os carros prontos não têm volante separado (não gira ao dirigir) nem portinhola de
  combustível que abre; a luz dos faróis não ilumina outros objetos (só brilho + mancha no chão).

## 4. Frentistas — feito

- Modelo "Mapontes v2" (Sketchfab, CC BY) com esqueleto Mixamo e animações; uniforme repintado
  na textura pelas fotos 02/03 (camisa polo e boné vermelhos, calça clara), emblemas e letreiros do
  uniforme original apagados, boné modelado no Blender e preso ao osso da cabeça
  (`blender/frentista*.py`, `blender/frentista.blend`), 30 mil faces, 986 KB.
- No site: parado (respira, mãos na cintura), de vez em quando olha em volta, anda (animação
  de caminhada real) até a bomba e o carro, e segura o bico com o braço esquerdo estendido.
- Mesmas posições e rotações dos frentistas antigos; altura varia de 1,68 a 1,82 m.
- Ressalvas: os 6 têm o mesmo rosto (variam só a altura); o braço que segura o bico é girado por
  código sobre a animação (aproximado); um frentista fica a ≈30 cm da lateral do carro mais largo.
  Renders: `docs/entregas/frentista*.jpg`, `carros_*.jpg`.

## 2b. Escritório — mais detalhes (19/12)

- Comparado com os 10 quadros dos vídeos (`docs/entregas/escritorio_detalhes*.jpg`). Peças novas em
  `blender/escritorio_g.py` → `escritorio_g.glb` (46 KB), colocadas pelo elemento `DETALHES_ESC_001`:
  tomadas 4×2 com dois módulos de 3 pinos (furos de verdade) e interruptores de tecla nas paredes
  (posição achada por raio até a parede), grampeador, régua de 30 cm com marcas, celular e folhas
  soltas na mesa do diretor, duas caixas-arquivo de polionda e dois porta-retratos na estante.
- Capacete sobre o armário refeito (era uma "cúpula"): casco integral com abertura dos olhos e do
  pescoço, forro, queixeira com respiros, viseira fumê curva com pivôs, aerofólio, faixa branca e
  saia preta. Registro: só a peça `armario_alto` mudou, caixa igual a 1 mm.
- Estimado: posições exatas das tomadas (só algumas aparecem nos vídeos), cores das caixas e
  a foto do porta-retrato (paisagem genérica). Caixas-arquivo com 28 cm de fundo (cabem no nicho).

## Pedido de 19/12 (2º) — feito

| Item | Situação | Onde |
|---|---|---|
| Logotipo Shell no peito, nas costas e no boné | ✅ | projetado na textura pelo mapa de posições (`blender/frentista_pintura.py`, `frentista_posicoes.py`); boné com logotipo assentado na casca (`blender/frentista.py`) |
| Um frentista de branco com logotipo | ✅ | posição 1 (bomba 1), camisa e boné brancos — `frentista_branco.webp` |
| SW4 dirigível na bomba 1, sem frentista: o jogador abastece | ✅ | `src/systems/SelfService.js`: paga → pega o bico → encaixa → gatilho → trava automática → devolve → cupom |
| Visor da bomba sincronizado com frentistas e jogador | ✅ | mesmo `setDisplay` para todos; novo estado “LIBERADA” (azul) |
| Cartão na carteira e maquininha usável | ✅ | `Wallet.js` (crédito/débito, senha 1234, extrato, pré-autorização) e `CardTerminal.js` (crédito/débito, valor, chip ou aproximação, senha, aprovada/negada, comprovante); 3D em `blender/autoatendimento.py`; também no caixa da loja |
| Rotatividade com populares (picapes e outros), começando pelos de luxo | ✅ | `Rotation.js`; HB20, Onix, Renegade, Toro, S10 (`blender/carro_pronto.py`) |
| Direção realista: volante, mãos, câmbio com ré, freio de mão | ✅ | `Cockpit.js` + `Driving.js`; `blender/cabine.py`; braços do Sketchfab com IK |

Ressalvas honestas:
- Calibração da cabine só feita para a SW4; nos outros carros a cabine usa valores médios e o volante
  próprio do modelo pode aparecer junto com o volante da cabine.
- Nas olhadas para o freio de mão aparece a manga da camiseta bem perto da câmera.
- Os braços são de outro modelo (luvas sem dedos), não do avatar.
- O Hilux e o Uno baixados não serviram (peças fora do lugar no arquivo) e ficaram de fora.
- Só um carro da rotatividade anda por vez; se o jogador ficar na frente, ele espera e buzina.
- A tampa de combustível da SW4 fica do lado da bomba (no carro real pode ser do outro lado).

## Em andamento / próximo passo exato

- Ordem pedida em 19/12: conveniência (loja) → pista → testeira → troca de óleo → caixa.
  - ✅ Conveniência: pacotes de snack modelados (6 artes de marcas inventadas) e testeira de ripas
    com a placa Shell Select sobre as geladeiras (`blender/loja_c.py`).
  - ✅ Pista (1ª passada): manchas de óleo sob as vagas, respingos junto aos bicos, marcas de pneu e
    áreas úmidas da lavagem (`piso_detalhes` em `site.js`). Ressalva: as poças não refletem o
    ambiente de verdade (só escurecem o concreto e têm brilho leve); ficaram sutis.
  - ✅ Testeira (1ª passada): faixa agora com espessura real — face com as faixas, retorno
    inferior de 14 cm, face interna e rufo com pingadeira (seção varrida, `src/builders/sweep.js`,
    com teste), juntas de painéis de ACM a cada 1,25 m e leve sujeira sob a pingadeira; friso de LED
    embutido no retorno. De longe (rua02) a diferença é pequena; de perto aparecem juntas e espessura.
  - ✅ Troca de óleo (`blender/troca_oleo.py`): armário de aço 3 × 4 portas com venezianas furadas,
    tambor de 200 L com frisos, bombona de 20 L com alça moldada e coletor de óleo usado sobre rodízios.
  - ✅ Caixa (`blender/caixa.py`): bancada e retorno de granito com saia e passa-cabo, frente de MDF
    com juntas (antes atravessava o retorno), mesa com gavetas e painel de apoio (o tampo ficava em
    balanço e o gabinete 2 cm no ar), armário aéreo com portas de vidro de correr, impressora
    térmica, bobinas em prateleira de aço (flutuavam), prateleira sob o monitor do CFTV (estava no
    ar), roteador, câmera dome; multifuncional = a mesma do escritório; bloco de notas com espessura.
- Pedido de 19/12 (foto do proprietário): totem refeito e BAIXADO de 7,2 para 5,0 m (nas fotos 06/09 o
  corpo mede ≈ 2,4 × a largura; estava alto demais) — concha no alto, Gasolina Comum 6,39 em
  cima, Diesel S-10 6,68 embaixo, faixa V-Power e painel Shell Box (antes os painéis ficavam altos
  demais e havia um preço da V-Power que não existe nas fotos). Calibrador de coluna branco
  (`blender/calibrador.py`) colado ao totem, 3 cm de folga, recuado atrás da placa de saída.
  Estimado: medidas do calibrador e alturas exatas dos painéis (lidas em proporção pela foto).
  O preço S-10 6,68 também vale para as bombas e para o painel de preços (linha Diesel).
- ✅ Pista (2ª passada, `blender/pista.py`): cones ocos com faixas refletivas e corrente de elos
  amarelos/pretos, extintor 50 kg sobre carreta (válvula, manômetro, mangueira, rodas), tampas dos
  tanques em ferro fundido com relevo, moldura de cantoneira do fosso com tampa de concreto.
- ✅ Lanchonete (20/12, pedido "funcionária que prepara à vista e dá para comer", feito com /blender3d):
  - Atendente: `blender/atendente.py` (Sophia, Renderpeople CC BY + avental Shell Select moldado com pesos
    de pele + caminhada retargetada do frentista) e `src/builders/atendente.js` (IK de 2 ossos nos braços,
    mão orientada, dedos fechando, objetos presos à palma, cabeça olhando com limite humano).
  - Comidas e louça: `blender/lanchonete.py` (pão de queijo, coxinha, pastel, esfiha, croissant — cada um
    inteiro, 1 e 2 mordidas com miolo/recheio; prato, guardanapo, xícaras, pires, colher, copo americano,
    pegador, jarra de leite, superfícies de café/cappuccino com coração/café com leite).
  - Sistema: `src/systems/Lanchonete.js` — clique na atendente, vitrine ou máquina → cardápio; o pedido vai
    ao carrinho (paga no PDV) e ela prepara à vista: prato + guardanapo, pegador, porta traseira da estufa,
    unidade por unidade; café: xícara do aquecedor (ou copo), extração na máquina, vapor do leite, despejo,
    pires com colher; serve no balcão. O jogador clica para comer (mordidas, som, farelos) ou beber (goles,
    nível baixando); depois ela recolhe a louça. Estufa com porta de correr e salgados do Blender (repõe em 90 s).
  - Entrega: `docs/entregas/lanchonete_preparo_comer.jpg`, `docs/entregas/atendente_avental_caminhada.jpg`.
  - Ressalvas: a mão segura objetos pela palma (sem encaixe dedo a dedo); moer/compactar o café não é
    mostrado (a máquina tem os porta-filtros fixos no modelo); o leite já está na jarra; a saia do avental é
    um pano rígido que segue o quadril (sem simulação de tecido); o jogador come sem braços visíveis.
- 20/12 (pedido "continue detalhando o escritório e a loja"): levantamento refeito na ordem real dos
  construtores (office_detail.js sobrepõe furniture.js) — o escritório inteiro já usa peças do Blender
  (etapas A–G); uma etapa H feita por engano sobre versões já detalhadas foi descartada (código morto).
  Loja: relógio de parede corrigido (o mostrador ficava no plano do fundo escuro do aro e piscava preto) e
  refeito com números, ponteiros 3D andando com a hora do jogo e vidro; cardápio luminoso com o cardápio
  novo da lanchonete (clicar abre o pedido); placas da fachada com espessura; placa do pão de queijo em pé
  na calçada (antes sobrepunha o painel da cervejaria no mesmo plano) e arte redesenhada.
  Conferido e mantido: divisórias do WC em porcelanato texturizado (confere com a foto 12).
  Escritório (inspeção em render): telas dos monitores piscavam preto (imagem a 0,05 mm do painel do Blender,
  agora 1,1 mm — vale para todos os monitores do posto); faltava a parede de fundos da Ala B (WC dos
  funcionários e Arquivo, x 8–15, z −18): via-se o muro e uma faixa de grama no rodapé — parede acrescentada.
  Entrega: `docs/entregas/escritorio_correcoes_antes_depois.jpg`.
- 20/12: letreiro e vitrine da loja no Blender (`blender/loja_d.py`): caixa luminosa com moldura de alumínio,
  acrílico recuado e espaçadores; base vermelha com borda e rebaixo (encostada na caixa: antes 5 mm de fresta);
  montantes e travessas com friso, canal do vidro de 16 mm e guarnições (o vidro entra 1 cm no canal).
  Entrega: `docs/entregas/loja_letreiro_vitrine_antes_depois.jpg`.
  Entrega: `docs/entregas/loja_detalhes_antes_depois.jpg`.
- 20/12 (pedido "está muito travado… faz ficar lisinho sem perder nenhuma qualidade" — celular e computador):
  medido no navegador (Chromium/SwiftShader, 1920×1080, qualidade alta), chamadas de desenho por quadro:
  pátio 10 516 → 4 363; vista geral 13 656 → 5 946; loja 5 629 → 742; café 9 866 → 3 134; escritório
  8 160 → 2 541; totem 5 668 → 805; noite 9 046 → 4 392. Qualidade baixa (celular), pátio: passada principal
  3 171 → 2 435 e sombra 2 385 → ~20.
  - `src/core/CacheSombras.js`: o mapa de sombra (sol e focos da cobertura) guarda as peças paradas e só
    redesenha o que se move; antes era a cena inteira a cada quadro — e duas vezes no modo alta (a passada do
    GTAO chamava o render de novo). Imagem idêntica pixel a pixel (comparado ligando/desligando no navegador).
  - `src/core/LotesEstaticos.js`: peças paradas de elementos diferentes com o mesmo material → uma malha por
    material e célula de 8 m (paredes, pisos, forros, móveis); originais continuam na cena (clique, piso e
    colisão); se alguma muda (porta de armário, descarga…), o lote se desfaz antes do desenho do mesmo quadro.
  - `src/core/Mesclagem.js`: faces de malhas multimaterial e materiais que só diferem na repetição da textura
    entram na mesclagem; `src/core/InstanciasRigidas.js`: os 16 bicos de cada bomba como instâncias.
  - Interação: pré-filtro por esfera (sem raycast em tudo a cada 0,1 s); lista do GTAO em cache.
  - Conferido: antes × depois em 7 vistas a 1920×1080 com tempo congelado (o mesmo build renderizado duas
    vezes dá 0 pixel de diferença): diferença média 0,16–0,41 de 255, só em pixels de borda e no grão do AO
    (arredondamento das malhas juntadas); pior bloco 12×12 ≤ 8,7 de 255 — nenhum objeto sumiu ou mudou.
    Simulação de 60 s com descargas, armários e frentistas abastecendo: imagem com lotes+cache = sem eles.
    Memória estável (heap e geometrias iguais em 240 quadros). Entrega: `docs/entregas/desempenho_antes_depois.jpg`.
  - Não conferido: FPS em celular e computador reais (aqui só há GPU em software; medi chamadas de desenho e
    triângulos, não quadros por segundo). Não mexido (mudaria a imagem): carros do Sketchfab (~100 chamadas
    cada, um material por peça), luzes de área e o GTAO.
- 21/12 (POCO M7 Pro): oclusão por salas (`src/core/OclusaoPortais.js`, aberturas medidas na geometria por
  `scripts/oclusao.cjs` → `src/config/oclusao.json`): o que está dentro de uma sala e nenhuma abertura deixa ver
  não é desenhado (continua com sombra, clique e colisão). Escritório 2053 → 1300 chamadas e 4,2 M → 1,7 M
  triângulos; vista geral 5080 → 4006; pátio 2887 → 2702 (a fachada da loja e da troca de óleo é quase toda
  aberta). Custo 0,3–0,4 ms por quadro. Conferido em 120 posições aleatórias: 104 idênticas; nas outras só
  somem pontinhos isolados que vazavam por frestas entre peças de parede e forro. Também tirei alocações por
  quadro (menos coleta de lixo). Não conferido: FPS no aparelho real.
- 23/12 (não abria no computador nem no POCO M7 Pro; plano fechado por /grill-me): abertura e custo por quadro.
  Medidas no navegador com placa de vídeo SIMULADA (não são segundos do aparelho real), celular simulado:
  abertura 242 s → 65 s; maior congelamento da página 227 s → 1,3 s; quadro no pátio ~3,0 s → ~1,0 s.
  - Causa do congelamento: tipo de sombra aposentado (PCFSoft) fazia jogar fora e recompilar todos os
    programas no 1º quadro, com a página parada. `src/core/Preparo.js` prepara tudo aos poucos atrás da carga.
  - `src/core/LuzesDeArea.js`: as 17 luzes de área num laço (antes 17 cópias em cada programa).
  - `src/core/RecorteTransmissao.js`: o vidro do Porsche fazia desenhar o posto duas vezes por quadro.
  - Só os 6 carros do pátio na abertura; os outros 5 quando o cliente chega. `src/core/Diario.js`: aviso de falha.
  - Imagem, qualidade baixa: 0 pixel de diferença em pátio, loja, escritório e noite (preparo) e em pátio, loja,
    escritório e café (luzes); recorte do vidro: 0 a 10 pixels por vista, no máximo 8 de 255.
  - Não conferido: aparelhos reais. No POCO a versão intermediária ficou parada em "Preparando luzes e materiais"
    (print do dono, 11 min depois de publicada); esta reduz justamente essa etapa.
- 23/12, 2ª parte (abriu no POCO, mas travado e com imagem ruim): menos desenhos e imagem melhor no celular.
  - `src/core/TabelaMateriais.js` + `src/core/Fusao.js`: cor, rugosidade, metal e emissão de cada material vão para
    uma tabela na placa; peças de materiais diferentes viram um desenho só. Pátio em pé: ~1510 → 634 desenhos.
  - Processador por quadro (4x mais lento, placa anulada, varia ±15 ms entre medidas): 171 → 81 a 110 ms.
  - `src/core/Reflexos.js` (gerar: `scripts/reflexos.cjs`): reflexos prontos. HIPÓTESE para os quadradinhos
    coloridos do vidro no POCO (sol de 60 832 perto do limite do formato); não reproduzido aqui, só o aparelho confirma.
  - `src/core/ResolucaoAutomatica.js`: no celular (qualidade baixa) a resolução sobe de 0,8 até onde o aparelho
    aguenta; bordas suavizadas pela placa. No celular a sombra de quem anda atualiza quadro sim, quadro não.
  - Imagem com/sem fusão: baixa até 298 de 219 mil pixels por vista; alta (mesmo grão do GTAO) até 947 de 343 mil; bordas.
  - Jogo com/sem fusão: mira (256 direções), volante dos 6 carros, portas, abastecimento e pedido com o mesmo resultado.
  - Não conferido: aparelhos reais (quadros por segundo no POCO e no computador do dono).
- 24/12 (POCO abre mas continua travado e os botões demoram; plano por /grill-me: só no celular, luz e sombra prontas;
  computador intacto; mostrar antes/depois e publicar só com aprovação). Medido em placa SIMULADA, formato do celular:
  - Peso achado: luminárias calculadas ao vivo = metade do quadro no pátio e dois terços na loja; 2,9 M de triângulos.
  - `src/core/LuzPronta.js`: luminárias e pontuais numa grade 3D de 45 cm (6 direções), calculada na abertura e ao trocar o horário.
  - `src/core/DetalheDistancia.js`: menos triângulos no que está longe, com erro menor que 1 ponto da tela; clique usa o completo.
  - Clicáveis que não saem do lugar entram nos lotes; texturas de relevo/rugosidade com filtro menor.
  - Quadro: pátio 1185 → 489 ms, loja 1464 → 590, lanchonete 1611 → 670; pátio à noite 1422 → 634. Triângulos no pátio 2,86 → 1,12 M.
    Processador no pátio (4x mais lento, uma medida; varia ±15): ~85 → 69 ms.
  - Muda na imagem (só celular): reflexo nítido da luminária em superfície polida vira brilho suave; à noite some o corte
    preto na base dos carros. `?completo` abre sem isto, `?leve` força no computador.
  - Não conferido: aparelho real. Falha antiga vista: pneus do Mercedes aparecem brancos (também no computador).
- 24/12: Mercedes SLS (carro 3) prata → azul a pedido do dono (`PINTURA` em `src/builders/vehicles.js`; só a lataria). Publicado com o
  modo leve no mesmo link, com aprovação do dono. Pendente: à noite, no celular, os quadros que refazem a sombra dos focos
  fazem ~1.580 desenhos (os outros ~620) — os tempos da noite acima podem ser de quadros sem sombra refeita.
- 24/12, noite (dono conseguiu jogar no POCO; prints com 21–29 FPS na Diretoria, PowerVR, 183–229 desenhos, 0,62–0,75 M de triângulos):
  - Tampinha do tanque: `src/builders/bocal.js` + `blender/bocal.py` + `src/config/bocais.json` (medir: `scripts/bocais.cjs`). Furo real na lataria dos 11
    carros; BMW, SLS, Renegade e Toro usam a tampinha que o modelo já desenhava. Nos outros a posição é ESTIMADA.
  - Bico, mãos e mangueira: `MovimentoBico.js`, `Braco.js` (IK + pega), `Mangueira.js` (corda simulada), `MaosJogador.js`.
  - `SelfService.js`: jogador abastece em qualquer bomba; mãozinha = uma ação, a do alvo da mira; pagar antes ou depois (posição 1); nas outras o cliente paga.
  - Direção: alavanca em H arrastável (`trilho`/`marchaEm` em Cockpit.js), volante analógico, giro do motor; posto do motorista por carro em
    `src/config/cabines.config.js` (medido em cortes); o volante do modelo sai e entra o que gira. S10: para-brisa preto virou película.
  - Mudança de posições PEDIDA pelo dono (5 prints): mesa principal (9,95/−4,9), 2ª mesa (13,55/−5,4), estante (parede leste, em volta da janela),
    sofá (11,61/−9,3). Consequência: palmeira foi para a parede sul (12,2/−3,66) e o frigobar andou 6 cm.
  - Caixa: PAREDE_024 fecha o banheiro do escritório (faltava parede); PORTA_OLEO_CX liga a troca de óleo ao depósito do caixa (posição estimada). Oclusão refeita.
  - Desempenho: mira num carro 17–41 ms → < 1 ms (`MiraRapida.js`); noite 1584 → 659 desenhos (assinatura de foco com NaN refazia tudo); Diretoria
    947 → 516 mil e pátio 1296 → 849 mil triângulos (`ArvoresLeves.js`, detalhe por peça no lote, sombra leve de pessoas).
  - Conferido: 7 min simulados com 18 abastecimentos sem bico solto; caminhos a pé; toque com 3 dedos. Não conferido: aparelho real.
- Testes: `npm test` (vitest, 162 testes: + alavanca, assinatura de foco, + luz pronta, detalhe conforme a distância, + fusão, resolução automática, reflexos, + preparo, recorte do vidro, luzes de área, + oclusão, + cache de sombra, lotes, mesclagem, instâncias, + troca de óleo, caixa, totem/calibrador, pista, lanchonete) — carteira, maquininha, autoatendimento, rotatividade,
  câmbio/cabine e varredura da testeira. A revisão de código achou 2 defeitos graves e 6 importantes;
  todos corrigidos com teste antes (ver commit 9a64d45).

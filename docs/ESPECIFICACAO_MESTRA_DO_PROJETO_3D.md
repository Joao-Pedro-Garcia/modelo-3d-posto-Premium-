# ESPECIFICAÇÃO MESTRA DO PROJETO 3D — Posto Premium (Shell)

Documento de referência único do modelo. Ele reúne o que as fotos e vídeos mostram, as decisões do cliente, a disposição de cada ambiente, as posições de todos os elementos, os materiais e as correções já aplicadas. Com ele é possível continuar o projeto sem abrir as fotos. As seções 1 a 11 foram escritas à mão. A seção 12 é gerada a partir de `src/config/station.config.js`, a fonte única das posições: ao mudar a configuração, regenere a tabela.

> **Regra sobre medidas.** Nenhuma medida do posto foi levantada em campo. Toda dimensão é uma das três coisas abaixo:
> - **lida** por proporção nas fotos;
> - **padrão de mercado**, quando o objeto tem tamanho comercial conhecido (bomba, porta, lata, garrafa);
> - **estimada**.
>
> O campo `status` de cada elemento diz qual é o caso. Antes de usar o modelo para obra ou orçamento, é preciso medir no local.

## 1. Prioridades e regras do projeto

1. A fidelidade às fotos e vídeos vem antes de tudo. Pessoas e veículos das fotos não entram no modelo. Tudo é geometria real; não há fotos coladas em planos.
2. A posição de cada objeto segue as fotos: lado, orientação, encosto na parede e vizinhança entre objetos. Não se reorganiza nada para deixar mais simétrico.
3. Os objetos devem ser modelados com o perfil real: curvas, chanfros e componentes. Primitivas só valem quando o objeto real tem aquela forma.
4. A liberdade criativa vale **apenas** para:
   - ruas e edificações sem foto;
   - um carro esportivo e um frentista por posição;
   - o interior da Shell Select, seguindo as regras do cliente;
   - a interatividade.
5. Entre instruções que se contradizem, vale a última decisão explícita do cliente. Nada é inventado para resolver a contradição.
6. As edições são não destrutivas: cada elemento é independente e tem ID permanente, e há overrides, versões e histórico.

## 2. Fontes de referência (descrição para trabalhar sem as imagens)

| Ref. | O que mostra |
|---|---|
| foto01 | Fachada da Troca de Óleo, com testeira branca de letras vermelhas e faixa amarelo/vermelho. Box aberto com armários, quadro elétrico, tambores e moto. À direita, o guichê do Caixa com grade e cartazes ("Aqui tem teste de qualidade"). Claraboia em arcos no alto. |
| foto02 | Pátio visto de oeste para leste sob a cobertura: forro branco, ilhas em linha, placas V-Power, totem Shell ao fundo, piso de concreto molhado e mangueira no chão. |
| foto03 | Bomba com placa suspensa "Shell V-Power", coluna com sinalização, carrinho de extintor e picape em primeiro plano. |
| foto04 | Fachada da Ala A vista sob a claraboia: placa "Sanitários", portas dos WCs, expositor de lubrificante (Helix) e motos estacionadas. |
| foto05 | Bomba e coluna "3 4", com a avenida ao sul: pista, canteiro gramado com terra e árvores. |
| foto06 | Pátio e totem a sudeste, com base zebrada, painel de preços e a rua no fundo. |
| foto07 | Troca de Óleo, Caixa e Administração (letreiro sobre vitrine fumê) vistos do pátio, com carros e cones. |
| foto08 | Interior do Caixa: bancada de granito, PCs, maquininhas, grade e letreiro "CAIXA" no vidro. |
| foto09 | Totem e esquina sudeste vistos de baixo da cobertura; prédio comercial do outro lado. |
| foto10 | Fachada da loja: placa "pralevar / Bem-vindo" sobre a faixa amarela, vitrine de vidro, banner "Casa do Pão de Queijo" e cartaz CERPA. **Fachada preservada.** |
| foto11 | Interior do Caixa: armário aéreo de vidro com moldura de madeira, PCs e impressora. |
| foto12 | Porta do WC masculino revestida em porcelanato texturizado bege, ferrolho cromado e placa "MASCULINO". |
| foto13 | Interior do WC: porcelanato de parede bege 120×60, divisórias e piso com faixa escura. |
| foto14 | WC masculino: bancada com cubas esculpidas, torneiras altas, dispenser de papel bege e lixeira basculante. |
| foto15 | Administração: persiana horizontal de alumínio prata diante de vidro, mesa com papéis. |
| foto16 | Administração: painel ripado escuro com TV mostrando o CFTV (25 câmeras) e nicho com DVR. |
| ia_select | Imagem gerada por IA, usada **só como referência de estilo** do interior da Shell Select: geladeiras ao fundo, café com vitrine à direita, mesas no centro. A bancada com banquetas que aparece nela **não** entra no modelo (decisão do cliente). |
| video01–05 | Escritório: armário alto preto, mesa em L, painel preto com avisos, quadros de alvarás, porta de vidro e ar-condicionado split. |
| video06 | Sala de apoio: bancada preta com PCs e armário aéreo. |
| video07 | Porta de madeira cor mel com almofada em arco. |
| video08–10 | Administração: lambri tabaco, mesa diretoria, cadeira presidente, cadeiras de visitante, planta, sofá azul-marinho e arquivo. |
| video11 | WC dos funcionários, com o rack de rede sobre o espelho. |
| rua01 | Vista da rua oeste, a partir do noroeste. Mostra a cobertura com testeira (filete branco, faixa amarela, filete vermelho) e o caixote branco do Pecten **sobre** a faixa na quina noroeste. À esquerda, a lateral oeste da loja com o letreiro "Posto Premium", a faixa, a vitrine adesivada e o pilar em pastilha branca. Também aparecem um poste alto de iluminação, um poste de concreto com fiação densa e, em primeiro plano, o canteiro de grama com terra vermelha. O totem fica ao fundo, à direita. |
| rua02 | Vista do oeste: a face oeste da testeira, contínua até a quina sudoeste, que é **fortemente arredondada**. O letreiro "Administração" aparece legível à esquerda, sob a cobertura, e confirma a orientação. Coluna com placa V-Power Diesel e coluna "5 6". Esta foto foi usada para medir as faixas. |
| rua03 | Mesma rua, mais ao norte: prédio comercial vizinho (painéis de letreiro escuros, totem vertical) colado ao norte da lateral da loja, poste de concreto, árvore e arbustos com flores vermelhas no canteiro. |

## 3. Sistema de coordenadas

A unidade é o **metro**, com +X para leste, +Z para o sul (avenida) e +Y para cima. Y = 0 é o piso do pátio, o piso da edificação está em Y = 0.15 e o pé-direito interno é 2.9 m. O topo da fachada (platibanda) fica em Y = 4.4. A rotação é dada em graus em torno de Y.

## 4. Implantação e entorno

- **Lote:** x -18.5 a 17, z -18 a 11.5. Lote de esquina, com a avenida ao sul e uma rua a oeste.
- **Ala A:** faixa norte do lote, x -16 a 8, z -18 a -12, com a fachada voltada para o sul (pátio). De oeste para leste: Loja, WC masculino, WC feminino, Troca de Óleo e Caixa (com o depósito atrás).
- **Ala B:** x 8 a 15, z -18 a -3, com a fachada voltada para o oeste (pátio). Contém Escritório, Sala de apoio, WC dos funcionários, Depósito e Administração.
- **Cobertura:** x -18 a 7.6, z -9.6 a 9, altura livre 5.2 m e testeira de 1.1 m. A borda sul é convexa (+1.2 m). As quinas SO e SE são arredondadas, com raio 6 m (estimado). A quina SO aparece na foto rua02; a quina SE não tem foto. A quina NO é viva e leva o caixote do Pecten.
- **Claraboia** em arcos de policarbonato, ligando a platibanda da Ala A à cobertura (fotos 01, 04, 07).
- **Ilhas:** 3, lado a lado em frente à edificação, giradas na vertical (eixo longo norte–sul, perpendicular à avenida). Centros (x, z): -13.3, 1; -5.8, 1; 4, 1; comprimento 5 m. Em cada ilha, de norte para sul: totem cinza, bomba (centro − 0,5 m) e coluna (centro + 1,45 m); numeração 1-2 / 3-4 / 5-6 de oeste para leste.
- **Avenida (sul):** calçada do lote em z (11.5, 14), pista (14, 21.5), canteiro (21.5, 26), pista (26, 33.5).
- **Rua oeste** (fotos rua01–03): calçada do lote em x (-18.5, -21), pista (-21, -28), **canteiro de grama com terra vermelha** (-28, -32), pista (-32, -39), calçada oposta (-39, -41.5). Larguras estimadas. Postes de concreto (seção duplo-T, cruzeta, isoladores, transformador em postes alternados) seguem pela calçada do lote, com fiação em catenária, e há um poste alto de iluminação na quina NO.
- **Rua leste:** criação autorizada, calçada em x (17, 19.5) e pista (19.5, 26.5).
- **Vizinho ao norte** (foto rua03): prédio comercial de 2 pavimentos, de frente para a rua oeste, com painéis escuros de letreiro e vitrine no térreo. Os textos são genéricos e não há marcas reais.
- **Orientação conferida:** na foto rua02, tirada da rua oeste, o letreiro "Administração" (Ala B, fachada oeste) aparece legível à esquerda. A quina curva está à direita (SO) e o caixote do Pecten à esquerda (NO). As fotos rua01 e rua03 mostram a lateral da loja à esquerda, de frente para a rua, com o vizinho comercial ainda mais à esquerda, ao norte.

## 5. Testeira e cobertura (decisões travadas)

- **Faixas da face externa**, de cima para baixo, medidas em pixels na foto rua02:
  - branco 32 %
  - amarelo Shell 47 %
  - vermelho 17 %
  - filete branco 4 %

  As cores seguem a identidade Shell: amarelo #FBCE07 e vermelho #DD1D21.
- A face interna da faixa é ACM branco. A borda inferior fica rente ao forro, para que nenhuma faixa vermelha apareça a quem está sob a cobertura (defeito corrigido na rodada de QA).
- A faixa contorna as quatro faces.
- **Caixote do Pecten:** caixa branca de ACM com a concha iluminada.
  - Fica **apoiado sobre a faixa** na quina NO, voltado para a diagonal NO.
  - Altura ≈ 1,5 × a altura da faixa. A base fica no nível do filete vermelho e o topo passa acima da faixa (proporção lida nas fotos rua01/rua03).
  - As outras faces **não** têm caixote, porque nenhuma foto mostra um.
- O forro é de lâminas brancas, com luminárias quadradas embutidas (só dentro do contorno) e grelhas.

## 6. Ambientes internos

### 6.1 Loja (Shell Select) — x -16 a -7,5; z -18 a -12

A fachada sul é a vitrine de vidro, com a placa "pralevar / Bem-vindo" (foto 10). A lateral oeste tem o letreiro "Posto Premium", a faixa, a vitrine adesivada e o pilar em pastilha (rua01).

| Item | ID | Posição (x, y, z) | Regra |
|---|---|---|---|
| Mesa 1 | `MESA_LOJA_001` | (-14.2, 0.15, -15.5) | fileira de trás, oeste |
| Mesa 2 | `MESA_LOJA_002` | (-11.8, 0.15, -15.5) | fileira de trás, leste; café e vitrine ficam na lateral desta mesa |
| Mesa 3 | `MESA_LOJA_003` | (-14.2, 0.15, -13.95) | fileira da frente, oeste |
| Mesa 4 | `MESA_LOJA_004` | (-11.8, 0.15, -13.95) | fileira da frente, leste |
| Balcão de apoio do café + máquina | `CAFE_BALCAO_001` | (-7.9, 0.15, -15.6) | parede leste, na lateral da mesa 2 |
| Máquina de café | `CAFE_MAQUINA_001` | (-7.95, 1.07, -16.3) | sobre o balcão de apoio, na lateral da mesa 2 |
| Balcão de alimentação com vitrine | `CAFE_ATEND_001` | (-9.45, 0.15, -15.6) | na lateral (leste) da mesa 2 |
| Caixa (PDV) | `LOJA_CAIXA_001` | (-9.45, 0.15, -13.95) | à frente da vitrine, na lateral da mesa 4 |
| Cardápio luminoso | `CAFE_CARDAPIO_001` | (-7.6, 2.2, -15.6) | parede leste, sobre o balcão do café |
| Gôndola de snacks | `GONDOLA_001` | (-15.68, 0.15, -16.75) | parede oeste, ao fundo |
| Refrigerador 1 | `GELADEIRA_001` | (-14.2, 0.15, -17.55) | parede do fundo, portas de vidro, produtos individuais |
| Refrigerador 2 | `GELADEIRA_002` | (-13.4, 0.15, -17.55) | parede do fundo, portas de vidro, produtos individuais |
| Refrigerador 3 | `GELADEIRA_003` | (-12.6, 0.15, -17.55) | parede do fundo, portas de vidro, produtos individuais |
| Refrigerador 4 | `GELADEIRA_004` | (-11.8, 0.15, -17.55) | parede do fundo, portas de vidro, produtos individuais |
| Refrigerador 5 | `GELADEIRA_005` | (-11, 0.15, -17.55) | parede do fundo, portas de vidro, produtos individuais |

- **Mesas:** exatamente **4**, com 4 cadeiras cada.
  - As cadeiras ficam encostadas: o assento avança cerca de 9 cm sob o tampo.
  - Entre as fileiras (1,55 m de centro a centro) os encostos ficam com ≈ 9 cm de folga, sem sobreposição.
- **Bancada de apoio e banquetas junto ao vidro: REMOVIDAS.** Não recolocar em outra posição e não substituir por objeto semelhante (decisão do cliente; o elemento `BANCADA_VIDRO_001` foi apagado da configuração e o construtor foi removido do código).
- **Café e vitrine de alimentação** ficam na lateral leste da mesa 2, no mesmo alinhamento z da fileira de trás.
  - "Caixa de alimentação" foi interpretada como a vitrine de salgados do balcão de alimentação.
  - O PDV fica imediatamente à frente da vitrine.
  - Corredores de cerca de 1,3 m entre as mesas e os balcões.
- **Produtos:**
  - PET com perfil real: fundo com rebaixo, frisos de pega, rótulo, ombro curvo, gargalo com anel de suporte e tampa serrilhada; casca transparente com o líquido dentro.
  - Latas com domo, pescoço, borda recravada e lacre.
  - Pacotes de salgadinho em forma de travesseiro, com selagens.
  - Na vitrine: pães de queijo irregulares, coxinhas em gota, esfihas abertas e croissants.

### 6.2 Sanitários — WC masculino x -7,5 a -4,5; WC feminino x -4,5 a -1,5

- **Masculino:** bancada com 2 cubas na parede lateral leste, 3 mictórios na parede do fundo (à frente de quem entra) e 3 cabines na parede lateral oeste.
- **Feminino:** 3 cabines, **sem mictórios**.
- Paredes internas em porcelanato bege 120×60 (foto 13) e divisórias em porcelanato texturizado.
- As portas de entrada são revestidas em porcelanato texturizado, com placa "MASCULINO"/"FEMININO" e bandeira de vidro jateado (foto 12).
- **Correção de QA:** o gerador de paredes não recortava porta + bandeira empilhadas, e as duas portas ficavam tapadas. O defeito foi corrigido.

### 6.3 Troca de Óleo, Caixa, Escritório, Sala de apoio, Administração

- **Troca de Óleo** (x -1,5 a 4,5): box aberto com armários, quadros, inversores e tambores (foto 01).
- **Caixa** (x 4,5 a 8): bancada de granito sob os guichês, armário aéreo de vidro, PCs e maquininhas (fotos 08 e 11).
- **Escritório** (vídeos 01–05): armário alto preto, mesa em L, painel preto, quadros, multifuncional, ar-condicionado e porta de vidro.
- **Sala de apoio** (vídeo 06): bancada preta com 2 PCs e armário aéreo.
- **Administração** (fotos 15 e 16, vídeos 08–10):
  - lambri tabaco e mesa diretoria;
  - cadeira presidente e 2 cadeiras de visitante;
  - sofá azul-marinho;
  - TV de CFTV no painel ripado;
  - persiana de alumínio prata (lâminas de 25 mm, abre e fecha);
  - frigobar, planta e arquivo.

## 7. Materiais

| Nome no código | Descrição |
|---|---|
| `concreto_patio` | Concreto polido do pátio (placas 4×4 m) |
| `asfalto` | Asfalto (CBUQ) |
| `calcada` | Calçada de concreto |
| `meio_fio` | Meio-fio de concreto |
| `grama` | Grama |
| `pastilha_branca` | Pastilha cerâmica branca 10×10 |
| `grama_terra` | Canteiro: grama com terra vermelha |
| `terra` | Terra |
| `gabiao` | Muro de gabião |
| `porcelanato_bege` | Porcelanato bege 60×60 polido |
| `porcelanato_claro` | Porcelanato claro 60×60 |
| `porcelanato_parede_wc` | Porcelanato de parede bege 120×60 (sanitários, foto 13) |
| `ceramica_branca` | Revestimento cerâmico branco 30×60 |
| `pintura_branca` | Pintura acrílica branco gelo |
| `pintura_cinza_claro` | Pintura acrílica cinza claro |
| `pintura_bege` | Pintura acrílica bege (Administração) |
| `gesso_forro` | Forro de gesso |
| `porcelanato_textura` | Porcelanato bege texturizado (divisórias WC) |
| `madeira_carvalho` | MDF carvalho claro |
| `madeira_tabaco` | MDF tabaco (marrom escuro) |
| `madeira_mel` | Madeira maciça envernizada marrom-avermelhada (portas — vídeos 02/06/07) |
| `madeira_cafe` | MDF café brilhante (mesa diretoria) |
| `madeira_balcao` | Madeira do balcão da loja |
| `mdf_preto` | MDF preto |
| `mdf_preto_madeirado` | MDF preto madeirado (armário) |
| `granito_preto` | Granito preto polido |
| `aluminio` | Alumínio escovado |
| `inox` | Aço inox |
| `cromado` | Cromado |
| `metal_preto` | Metalon pintado preto |
| `metal_branco` | Chapa pintada branca (eletrostática) |
| `metal_cinza` | Chapa galvanizada |
| `acm_branco` | ACM branco |
| `acm_amarelo` | ACM amarelo Shell (Pantone 116C) |
| `acm_vermelho` | ACM vermelho Shell (Pantone 485C) |
| `pintura_amarela` | Pintura amarela de demarcação |
| `pintura_vermelha` | Pintura vermelha |
| `borracha` | Borracha |
| `plastico_preto` | Plástico preto |
| `plastico_branco` | Plástico branco |
| `plastico_bege` | Plástico bege (dispensers) |
| `couro_preto` | Couro sintético preto |
| `couro_azul` | Couro sintético azul-marinho (sofá) |
| `tecido_preto` | Tecido/mesh preto (cadeiras) |
| `louca_branca` | Louça sanitária branca |
| `marmore_sintetico` | Mármore sintético bege (bancada WC) |
| `ceramica_vaso` | Vaso cerâmico marrom |
| `vaso_vermelho` | Vaso vermelho brilhante |
| `folha` | Folhagem |
| `tronco` | Tronco de árvore |
| `cone_laranja` | Plástico laranja (cone) |
| `mangueira_laranja` | Mangueira de lavagem laranja |
| `mangueira_preta` | Mangueira de combustível |
| `emissivo_branco` | Luminária LED |
| `tela_preta` | Tela desligada |
| `lixeira_cinza` | Lixeira cinza grafite |
| `vidro` | Vidro temperado incolor 10 mm |
| `vidro_fume` | Vidro fumê escuro (Administração/Caixa) |
| `vidro_jateado` | Vidro jateado/espelho fosco |
| `espelho` | Espelho |
| `policarbonato` | Policarbonato alveolar leitoso (claraboia) |
| `pintura_carro` | Pintura automotiva metálica com verniz |

Iluminação:
- Céu físico (Preetham) com mapa de ambiente PMREM.
- Quando a câmera entra na edificação, o reflexo passa a usar um ambiente neutro de interior e a luz do céu é atenuada.
- Espelhos refletem sempre o ambiente de interior, nunca o céu.
- O forro de gesso tem uma emissão leve que representa a luz rebatida pelo piso, já que o motor não calcula iluminação indireta.

## 8. Correções aplicadas e decisões travadas (histórico)

- Bancada de apoio junto ao vidro e banquetas: removidas, sem reposição em outro lugar.
- Café e vitrine de alimentação na lateral da mesa 2: conferido em planta e em 4 vistas anotadas.
- Fachada "pralevar / Bem-vindo" (foto 10): mantida.
- Exatamente 4 mesas centrais.
- WC masculino com pia na lateral, mictórios à frente e 3 cabines na outra lateral. WC feminino com 3 cabines e sem mictórios.
- Testeira refeita pelas fotos da rua: faixas medidas, caixote do Pecten na quina NO, quina SO curva.
- Linha vermelha diagonal no forro da cobertura (a face interna da testeira aparecia por baixo): corrigida.
- Portas dos sanitários tapadas pela parede (abertura empilhada porta + bandeira): corrigido.
- Paredes dos WCs em porcelanato bege (foto 13), no lugar da cerâmica branca.
- Espelhos refletindo o céu: corrigido. Interiores azulados: corrigido com o ambiente de interior.
- Persiana com serrilhado (moiré): refeita com textura e mipmaps.
- Rua oeste com canteiro de grama e terra vermelha, postes de concreto e fiação; vizinho comercial ao norte (fotos rua01–03).
- Cadeiras de mesas vizinhas se sobrepondo: corrigido.

**Pendente: "casa-ponte".** A instrução pede para preservar a casa-ponte e colocar vidro na parte frontal indicada. Nenhuma foto, vídeo ou documento recebido identifica esse elemento. Por isso **nada foi inventado**, e é preciso que o cliente indique qual é a estrutura e onde fica o vidro.

**Pendente: letreiro "pralevar" ou "Shell Select".** A fachada da foto 10 foi mantida até haver confirmação.

## 9. Situação da fidelidade por elemento

| Status | Quantidade | Significado |
|---|---|---|
| fiel | 69 | conferido com foto, proporções lidas |
| parcial | 46 | baseado em foto, com partes estimadas |
| criado | 30 | criação autorizada (entorno, carros, frentistas, interior da loja) |
| estimado | 17 | sem foto suficiente; dimensões e posição estimadas |
| **total** | **162** | |

## 10. Como continuar o projeto

1. **Posições e dimensões:** edite `src/config/station.config.js`. Cada elemento tem ID permanente; não renomeie.
2. **Ajuste fino sem mexer no código:** use o painel Inspetor (pos/rot/escala/dimensões). Os ajustes ficam salvos por ID, com versões e histórico, e podem ser exportados ou importados em JSON.
3. **Conferência com as fotos:** use o modo Comparar, lado a lado ou sobreposto, com as câmeras pré-ajustadas de cada foto (foto01–16, vídeos, rua01–03).
4. **Antes de entregar, faça o QA:**
   - renderize cada preset;
   - monte a imagem foto × render;
   - procure sobreposições, objetos flutuando, circulação bloqueada e posições trocadas;
   - corrija e confira de novo.
5. **Gerar a entrega:**
   - `npm run build:single` gera um arquivo HTML único que abre direto do disco;
   - `npm run build` gera a versão com assets separados.

## 11. Limitações conhecidas

- Nenhuma medida foi levantada no local. Veja o campo `status`.
- Carros e frentistas são procedurais e sem marca. Foram detalhados (carroceria com caixas de roda, rodas completas, interior; corpo, rosto, mãos e uniforme), mas não equivalem a modelos escaneados.
- Árvores são procedurais (galhos ramificados e copas de folhas recortadas). As espécies são aproximadas pelas fotos, não identificadas botanicamente.
- Não há iluminação global calculada. A luz rebatida é aproximada por ambiente e por uma emissão leve no forro.
- Os testes visuais foram feitos em renderização por software (Chromium headless/SwiftShader). Não houve teste em GPU dedicada nem em celular real.

## 12. Tabela completa de elementos (gerada da configuração)

### Pátio

| ID | Nome | Tipo | Posição (x, y, z) | Rot. Y | Dimensões | Material | Status | Fontes |
|---|---|---|---|---|---|---|---|---|
| `TERRENO_001` | Piso do pátio (concreto) | piso_patio | (0, 0, 0) | 0 | x0 -18.5; x1 17; z0 -10.6; z1 11.5 | concreto_patio | parcial | foto02, foto06, foto09 |
| `CALCADA_FACHADA_001` | Passeio elevado em frente à Ala A | passeio | (0, 0, 0) | 0 | x0 -16; x1 8; z0 -12; z1 -10.6; h 0.15 | concreto_patio | parcial | foto04, foto07 |
| `CANALETA_001` | Canaleta de drenagem com grelha | canaleta | (9.2, 0, 3.5) | 0 | w 0.25; d 15 | metal_cinza | parcial | foto02, foto09 |
| `CANALETA_002` | Canaleta de drenagem frontal | canaleta | (-4, 0, -9.9) | 90 | w 0.25; d 26 | metal_cinza | estimado | foto07 |
| `FOSSO_001` | Tampa metálica de caixa/fosso (frente da Troca de Óleo) | tampa_piso | (3.6, 0, -8.6) | 0 | w 1.4; d 3.2 | metal_cinza | parcial | foto07 |
| `TAMPAS_TANQUE_001` | Tampas das câmaras de descarga dos tanques (fileira junto ao totem) | tampas_tanque | (-16.6, 0, 6.6) | 90 | n 4; passo 1.25; r 0.34 | metal_preto | parcial | foto06, foto09 |
| `COBERTURA_001` | Cobertura principal (forro de lâminas brancas) | cobertura | (0, 0, 0) | 0 | x0 -18; x1 7.6; z0 -9.6; z1 9; alturaLivre 5.2; testeira 1.1; curvaSul 1.2; raioSO 6; raioSE 6 | acm_branco | parcial | foto02, foto05, foto06, foto09 |
| `TESTEIRA_001` | Testeira Shell (faixas branco/amarelo/vermelho/branco + caixote do Pecten na quina NO) | testeira | (0, 0, 0) | 0 | x0 -18; x1 7.6; z0 -9.6; z1 9; alturaLivre 5.2; testeira 1.1; curvaSul 1.2; raioSO 6; raioSE 6 | acm_amarelo | parcial | rua01, rua02, rua03 |
| `CLARABOIA_001` | Claraboia em arcos de policarbonato | claraboia | (0, 0, 0) | 0 | x0 -16; x1 7.6; z0 -12; z1 -9.6; yBase 4.4; yTopo 5.9; vaos 1.6 | policarbonato | parcial | foto01, foto04, foto07 |
| `ILHA_001` | Ilha de abastecimento 1 (posições 1/2) | ilha | (-13.3, 0, 1) | -90 | w 5; h 0.2; d 1.25 | concreto_patio | parcial | foto02, foto05, foto06, proprietário |
| `COLUNA_001` | Coluna da cobertura 1 (placas 1/2) | coluna | (-13.3, 0.2, 2.45) | 0 | w 0.5; h 5; d 0.5 | metal_branco | fiel | foto05 |
| `BOMBA_001` | Bomba (dispenser) 1 — atende posições 1 e 2 | bomba | (-13.3, 0.2, 0.5) | -90 | w 1.3; h 2.35; d 0.62 | metal_branco | parcial | foto02, foto03, foto05, foto06 |
| `PLACA_VP_001` | Placa suspensa Shell V-Power 1 | placa_vpower | (-13.3, 5.2, 1.3) | -20 | w 1.8; h 1.05; d 0.12; variante vpower | acm_vermelho | fiel | foto02, foto03, foto05 |
| `ACESS_ILHA_001` | Acessórios da ilha 1 (extintor, sinalização, BOX, mangueira, lixeira, calibrador, banco) | acessorios_ilha | (-13.3, 0.2, 1) | -90 | — | metal_branco | parcial | foto02, foto03, foto05, foto06 |
| `ILHA_002` | Ilha de abastecimento 2 (posições 3/4) | ilha | (-5.8, 0, 1) | -90 | w 5; h 0.2; d 1.25 | concreto_patio | parcial | foto02, foto05, foto06, proprietário |
| `COLUNA_002` | Coluna da cobertura 2 (placas 3/4) | coluna | (-5.8, 0.2, 2.45) | 0 | w 0.5; h 5; d 0.5 | metal_branco | fiel | foto05 |
| `BOMBA_002` | Bomba (dispenser) 2 — atende posições 3 e 4 | bomba | (-5.8, 0.2, 0.5) | -90 | w 1.3; h 2.35; d 0.62 | metal_branco | parcial | foto02, foto03, foto05, foto06 |
| `PLACA_VP_002` | Placa suspensa Shell V-Power 2 | placa_vpower | (-5.8, 5.2, 1.3) | -20 | w 1.8; h 1.05; d 0.12; variante vpower | acm_vermelho | fiel | foto02, foto03, foto05 |
| `ACESS_ILHA_002` | Acessórios da ilha 2 (extintor, sinalização, BOX, mangueira, lixeira, calibrador, banco) | acessorios_ilha | (-5.8, 0.2, 1) | -90 | — | metal_branco | parcial | foto02, foto03, foto05, foto06 |
| `ILHA_003` | Ilha de abastecimento 3 (posições 5/6) | ilha | (4, 0, 1) | -90 | w 5; h 0.2; d 1.25 | concreto_patio | parcial | foto02, foto05, foto06, proprietário |
| `COLUNA_003` | Coluna da cobertura 3 (placas 5/6) | coluna | (4, 0.2, 2.45) | 0 | w 0.5; h 5; d 0.5 | metal_branco | fiel | foto05 |
| `BOMBA_003` | Bomba (dispenser) 3 — atende posições 5 e 6 | bomba | (4, 0.2, 0.5) | -90 | w 1.3; h 2.35; d 0.62 | metal_branco | parcial | foto02, foto03, foto05, foto06 |
| `PLACA_VP_003` | Placa suspensa Shell V-Power Diesel (azul) — ilha 5/6 | placa_vpower | (4, 5.2, 1.3) | -20 | w 1.8; h 1.05; d 0.12; variante diesel | acm_vermelho | parcial | rua01, rua02 |
| `ACESS_ILHA_003` | Acessórios da ilha 3 (extintor, sinalização, BOX, mangueira, lixeira, calibrador, banco) | acessorios_ilha | (4, 0.2, 1) | -90 | — | metal_branco | parcial | foto02, foto03, foto05, foto06 |
| `PLACA_PROD_001` | Placa de produtos (V-Power · Gasolina Comum · Evolux Diesel S-10) | placa_produtos | (-7.1, 0, 3.6) | -75 | w 0.85; h 1.55; d 0.05 | acm_amarelo | fiel | foto05 |
| `TOTEM_001` | Totem Shell (lado oeste, junto à rua — posição marcada pelo proprietário) | totem | (-19.4, 0, 3.2) | 90 | w 1.9; h 7.2; d 0.6 | acm_branco | parcial | foto02, foto06, foto09 |
| `PAINEL_PRECOS_001` | Painel de preços (Gasolina Comum, Aditivada, Diesel) | painel_precos | (-19.4, 0, 0.7) | 90 | w 1.45; h 2.4; d 0.4 | acm_branco | fiel | foto06, foto09 |
| `BASE_TOTEM_001` | Base zebrada (amarelo/preto) do totem | base_zebrada | (-19.4, 0, 2.3) | 90 | w 5.2; h 0.45; d 1.3 | pintura_amarela | fiel | foto06, foto09 |
| `PLACA_SAIDA_001` | Placa “Proibido estacionar — área saída de veículos” | placa_pedestal | (-19.4, 0.45, 4.5) | 90 | w 0.55; h 0.8 |  | fiel | foto06, foto09 |
| `EXTINTOR_CARRETA_001` | Extintor sobre carreta | extintor_carreta | (7.3, 0, -3.6) | -90 | — | pintura_vermelha | fiel | foto07 |
| `CONES_001` | Cones e corrente (frente da Troca de Óleo) | cones | (-0.6, 0, -9.4) | 0 | — | cone_laranja | fiel | foto07 |
| `VEICULO_001` | Cupê GT vermelho — posição 1 | veiculo | (-10.7, 0, 0.8) | -90 | modelo gt; cor 13111322 | pintura_carro | criado |  |
| `FRENTISTA_001` | Frentista da posição 1 | frentista | (-12.05, 0, 1.75) | 110 | variante 1 | tecido_preto | criado |  |
| `VEICULO_002` | Superesportivo amarelo — posição 2 | veiculo | (-15.9, 0, 0.8) | 90 | modelo super; cor 15909376 | pintura_carro | criado |  |
| `FRENTISTA_002` | Frentista da posição 2 | frentista | (-14.55, 0, 1.75) | -110 | variante 2 | tecido_preto | criado |  |
| `VEICULO_003` | Superesportivo preto — posição 3 | veiculo | (-3.2, 0, 0.8) | -90 | modelo super; cor 855826 | pintura_carro | criado |  |
| `FRENTISTA_003` | Frentista da posição 3 | frentista | (-4.55, 0, 1.75) | 110 | variante 3 | tecido_preto | criado |  |
| `VEICULO_004` | Cupê GT branco pérola — posição 4 | veiculo | (-8.4, 0, 0.8) | 90 | modelo gt; cor 15264234 | pintura_carro | criado |  |
| `FRENTISTA_004` | Frentista da posição 4 | frentista | (-7.05, 0, 1.75) | -110 | variante 4 | tecido_preto | criado |  |
| `VEICULO_005` | Esportivo compacto azul — posição 5 | veiculo | (6.6, 0, 0.8) | -90 | modelo hot; cor 998026 | pintura_carro | criado |  |
| `FRENTISTA_005` | Frentista da posição 5 | frentista | (5.25, 0, 1.75) | 110 | variante 5 | tecido_preto | criado |  |
| `VEICULO_006` | Cupê GT verde britânico — posição 6 | veiculo | (1.4, 0, 0.8) | 90 | modelo gt; cor 2771507 | pintura_carro | criado |  |
| `FRENTISTA_006` | Frentista da posição 6 | frentista | (2.75, 0, 1.75) | -110 | variante 6 | tecido_preto | criado |  |

### Externo

| ID | Nome | Tipo | Posição (x, y, z) | Rot. Y | Dimensões | Material | Status | Fontes |
|---|---|---|---|---|---|---|---|---|
| `RUAS_001` | Avenida, ruas laterais, calçadas e canteiro (fictício) | ruas | (0, 0, 0) | 0 | — | asfalto | criado |  |
| `ENTORNO_001` | Edificações e vegetação do entorno (complemento) | entorno | (0, 0, 0) | 0 | — | pintura_branca | criado | foto02, foto05, foto06 |

### Edificação

| ID | Nome | Tipo | Posição (x, y, z) | Rot. Y | Dimensões | Material | Status | Fontes |
|---|---|---|---|---|---|---|---|---|
| `PISO_INTERNO_001` | Pisos internos (porcelanato) | pisos_internos | (0, 0, 0) | 0 | — | porcelanato_bege | parcial | foto13, video01 |
| `FORROS_001` | Forros e lajes de cobertura da edificação | forros | (0, 0, 0) | 0 | — | gesso_forro | estimado |  |
| `PAREDE_006` | Parede de fundos Ala A | parede | (8, 0.15, -18) | -180 | w 24; h 4.25; d 0.15 | pintura_branca | estimado |  |

### Fachada

| ID | Nome | Tipo | Posição (x, y, z) | Rot. Y | Dimensões | Material | Status | Fontes |
|---|---|---|---|---|---|---|---|---|
| `FACHADA_A_001` | Fachada Ala A — testeiras amarelo/vermelho, pilastras e platibanda | fachada_a | (0, 0, 0) | 0 | — | ceramica_branca | parcial | foto01, foto04, foto07, foto10 |
| `FACHADA_OESTE_LOJA_001` | Lateral oeste da loja (letreiro Posto Premium, faixa, vitrine adesivada, pilar em pastilha) | fachada_lateral_loja | (0, 0, 0) | 0 | — | acm_branco | parcial | rua01, rua03 |
| `FACHADA_B_001` | Fachada Ala B — Escritório e Administração | fachada_b | (0, 0, 0) | 0 | — | ceramica_branca | parcial | foto07 |
| `PLACAS_FACHADA_001` | Placas de informação da fachada (ANP, CDC, avisos) | placas_fachada | (0, 0, 0) | 0 | — | acm_branco | parcial | foto01, foto04, foto07 |
| `EXPOSITOR_HELIX_001` | Expositor refrigerado Shell Helix (“Já checou o óleo?”) | expositor_helix | (-1.05, 0.15, -11) | 0 | w 0.7; h 1.75; d 0.6 | plastico_branco | fiel | foto04, foto07 |
| `VASOS_ADM_001` | Vasos vermelhos com dracenas (Administração) | vaso_planta | (7.35, 0.15, -8.9) | 0 | h 0.95 | vaso_vermelho | fiel | foto07 |
| `VASOS_ADM_002` | Vaso vermelho com dracena 2 | vaso_planta | (7.35, 0.15, -4.6) | 0 | h 1.15 | vaso_vermelho | fiel | foto07 |
| `PLANTA_FACHADA_001` | Palmeira ráfia em vaso (junto ao Caixa) | vaso_planta | (7.6, 0, -11.62) | 0 | h 1; grande 1 | ceramica_vaso | parcial | foto01 |

### Shell Select

| ID | Nome | Tipo | Posição (x, y, z) | Rot. Y | Dimensões | Material | Status | Fontes |
|---|---|---|---|---|---|---|---|---|
| `PAREDE_001` | Fachada Loja (vitrine — estrutura) | parede | (-16, 0.15, -12) | 0 | w 8.5; h 4.25; d 0.15 | ceramica_branca | parcial | foto10 |
| `PAREDE_005` | Parede lateral oeste (Loja) | parede | (-16, 0.15, -18) | -90 | w 6; h 4.25; d 0.15 | ceramica_branca | estimado |  |
| `PORTA_LOJA_001` | Porta de vidro da loja (folha esquerda) | porta | (-12.1, 0.15, -12) | 0 | w 0.95; h 2.25; d 0.04 | vidro_fume | parcial | foto10 |
| `PORTA_LOJA_002` | Porta de vidro da loja (folha direita) | porta | (-10.2, 0.15, -12) | 180 | w 0.95; h 2.25; d 0.04 | vidro_fume | parcial | foto10 |
| `VITRINE_LOJA_001` | Vitrine de vidro da loja (caixilhos de alumínio) | vitrine | (-15.65, 0.15, -12) | 0 | w 8; h 2.95; montantes (0, 1.9, 3.55, 5.45, 6.6, 8); porta (3.55, 5.45) | vidro | fiel | foto10 |
| `LOJA_SINAL_001` | Letreiro da fachada da loja (conforme foto: pralevar / Bem-vindo) | letreiro_loja | (-12.1, 0, -12) | 0 | marca pralevar | acm_branco | fiel | foto10 |
| `CAFE_BALCAO_001` | Balcão de apoio do café (parede, com máquina e utensílios) | balcao_cafe | (-7.9, 0.15, -15.6) | -90 | w 3.2; h 0.92; d 0.6 | madeira_balcao | criado | ia_select |
| `CAFE_MAQUINA_001` | Máquina de café espresso profissional (2 grupos) | maquina_cafe | (-7.95, 1.07, -16.3) | -90 | — | inox | criado | ia_select |
| `CAFE_ATEND_001` | Balcão de atendimento com vitrine de salgados e pão de queijo | balcao_atendimento | (-9.45, 0.15, -15.6) | -90 | w 2.4; h 1; d 0.62 | madeira_balcao | criado | ia_select |
| `LOJA_CAIXA_001` | Caixa da loja (PDV) com expositor de balas | caixa_loja | (-9.45, 0.15, -13.95) | -90 | w 0.9; h 1; d 0.62 | madeira_balcao | criado | ia_select |
| `CAFE_CARDAPIO_001` | Cardápio luminoso | cardapio | (-7.6, 2.2, -15.6) | -90 | w 2.6; h 0.7 | mdf_preto | criado | ia_select |
| `GELADEIRA_001` | Refrigerador comercial 1 (águas) | geladeira | (-14.2, 0.15, -17.55) | 0 | w 0.78; h 2.05; d 0.75; bebida agua | metal_preto | criado | ia_select |
| `GELADEIRA_002` | Refrigerador comercial 2 (refrigerantes) | geladeira | (-13.4, 0.15, -17.55) | 0 | w 0.78; h 2.05; d 0.75; bebida refri | metal_preto | criado | ia_select |
| `GELADEIRA_003` | Refrigerador comercial 3 (sucos e chás gelados) | geladeira | (-12.6, 0.15, -17.55) | 0 | w 0.78; h 2.05; d 0.75; bebida suco | metal_preto | criado | ia_select |
| `GELADEIRA_004` | Refrigerador comercial 4 (energéticos) | geladeira | (-11.8, 0.15, -17.55) | 0 | w 0.78; h 2.05; d 0.75; bebida energetico | metal_preto | criado | ia_select |
| `GELADEIRA_005` | Refrigerador comercial 5 (isotônicos e diversos) | geladeira | (-11, 0.15, -17.55) | 0 | w 0.78; h 2.05; d 0.75; bebida mix | metal_preto | criado | ia_select |
| `GONDOLA_001` | Gôndola de snacks (parede oeste) | gondola | (-15.68, 0.15, -16.75) | 90 | w 2; h 1.8; d 0.45 | mdf_preto | criado | ia_select |
| `MESA_LOJA_001` | Mesa 1 (4 lugares) | mesa_loja | (-14.2, 0.15, -15.5) | 0 | w 0.7; d 0.7 | madeira_carvalho | criado | ia_select |
| `MESA_LOJA_002` | Mesa 2 (4 lugares) | mesa_loja | (-11.8, 0.15, -15.5) | 0 | w 0.7; d 0.7 | madeira_carvalho | criado | ia_select |
| `MESA_LOJA_003` | Mesa 3 (4 lugares) | mesa_loja | (-14.2, 0.15, -13.95) | 0 | w 0.7; d 0.7 | madeira_carvalho | criado | ia_select |
| `MESA_LOJA_004` | Mesa 4 (4 lugares) | mesa_loja | (-11.8, 0.15, -13.95) | 0 | w 0.7; d 0.7 | madeira_carvalho | criado | ia_select |
| `LOJA_DECOR_001` | Acabamentos internos da loja (faixas, painéis, iluminação) | loja_decor | (0, 0, 0) | 0 | x0 -16; x1 -7.5; z0 -18; z1 -12 | acm_amarelo | criado | ia_select |

### Sanitários

| ID | Nome | Tipo | Posição (x, y, z) | Rot. Y | Dimensões | Material | Status | Fontes |
|---|---|---|---|---|---|---|---|---|
| `PAREDE_002` | Fachada Sanitários | parede | (-7.5, 0.15, -12) | 0 | w 6; h 4.25; d 0.15 | ceramica_branca | parcial | foto04, foto12 |
| `PAREDE_007` | Divisa Loja / Sanitário masculino | parede | (-7.5, 0.15, -12) | 90 | w 6; h 2.9; d 0.15 | pintura_branca | estimado |  |
| `PAREDE_008` | Divisa Sanitário masc. / fem. | parede | (-4.5, 0.15, -12) | 90 | w 6; h 2.9; d 0.15 | ceramica_branca | estimado |  |
| `PORTA_WCM_001` | Porta Sanitário Masculino | porta | (-5.95, 0.15, -12) | 0 | w 0.9; h 2.1; d 0.04 | porcelanato_textura | fiel | foto04, foto12 |
| `PORTA_WCF_001` | Porta Sanitário Feminino | porta | (-3.95, 0.15, -12) | 0 | w 0.9; h 2.1; d 0.04 | porcelanato_textura | parcial | foto04 |
| `WC_MASC_001` | Sanitário Masculino (bancada lateral, mictórios à frente, 3 cabines na lateral) | sanitario | (-6, 0.15, -15) | 0 | x0 -7.5; x1 -4.5; z0 -18; z1 -12; mictorios 3; cabines 3; lado masc | porcelanato_textura | parcial | foto12, foto13, foto14 |
| `WC_FEM_001` | Sanitário Feminino (bancada lateral, 3 cabines, sem mictórios) | sanitario | (-3, 0.15, -15) | 0 | x0 -4.5; x1 -1.5; z0 -18; z1 -12; mictorios 0; cabines 3; lado fem | porcelanato_textura | estimado |  |

### Troca de Óleo

| ID | Nome | Tipo | Posição (x, y, z) | Rot. Y | Dimensões | Material | Status | Fontes |
|---|---|---|---|---|---|---|---|---|
| `PAREDE_003` | Fachada Troca de Óleo | parede | (-1.5, 0.15, -12) | 0 | w 6; h 4.25; d 0.15 | ceramica_branca | parcial | foto01, foto04 |
| `PAREDE_009` | Divisa Sanitário fem. / Troca de Óleo | parede | (-1.5, 0.15, -18) | -90 | w 6; h 2.9; d 0.15 | ceramica_branca | estimado |  |
| `PORTA_ENROLAR_001` | Porta de aço de enrolar — Troca de Óleo | porta_enrolar | (1.5, 0.15, -12) | 0 | w 4.8; h 2.85 | metal_cinza | fiel | foto01 |
| `TROCA_OLEO_001` | Box da Troca de Óleo (armários, quadros, inversores, tambores) | troca_oleo | (1.5, 0.15, -15) | 0 | x0 -1.5; x1 4.5; z0 -18; z1 -12 | ceramica_branca | parcial | foto01 |

### Caixa

| ID | Nome | Tipo | Posição (x, y, z) | Rot. Y | Dimensões | Material | Status | Fontes |
|---|---|---|---|---|---|---|---|---|
| `PAREDE_004` | Fachada Caixa (dois guichês) | parede | (4.5, 0.15, -12) | 0 | w 3.5; h 4.25; d 0.15 | ceramica_branca | parcial | foto01, foto07, foto08 |
| `PAREDE_010` | Divisa Troca de Óleo / Caixa | parede | (4.5, 0.15, -18) | -90 | w 6; h 2.9; d 0.15 | ceramica_branca | estimado |  |
| `PAREDE_011` | Fundo do Caixa | parede | (4.5, 0.15, -15) | 0 | w 3.5; h 2.9; d 0.15 | pintura_bege | estimado |  |
| `PORTA_CX_DEP` | Porta Caixa/Depósito | porta | (6.8, 0.15, -15) | 0 | w 0.8; h 2.1; d 0.04 | madeira_mel | estimado |  |
| `GUICHE_001` | Guichê do caixa 1 (vidro fumê, grade, letreiro CAIXA) | guiche | (5.47, 0.15, -12) | 0 | w 1.45; h 1.6; y0 0.95 | vidro_fume | fiel | foto01, foto07, foto08 |
| `GUICHE_002` | Guichê do caixa 2 | guiche | (7.08, 0.15, -12) | 0 | w 1.45; h 1.6; y0 0.95 | vidro_fume | fiel | foto07 |
| `CAIXA_001` | Caixa — bancada em L de granito, armários com vidro, PDV | caixa | (6.25, 0.15, -13.5) | 0 | x0 4.5; x1 8; z0 -15; z1 -12 | granito_preto | fiel | foto08, foto11 |
| `DEPOSITO_001` | Depósito atrás do Caixa | deposito | (6.25, 0.15, -16.5) | 0 | x0 4.5; x1 8; z0 -18; z1 -15 | pintura_branca | estimado |  |

### Escritório

| ID | Nome | Tipo | Posição (x, y, z) | Rot. Y | Dimensões | Material | Status | Fontes |
|---|---|---|---|---|---|---|---|---|
| `PAREDE_012` | Fachada Escritório (porta de vidro) | parede | (8, 0.15, -12) | -90 | w 2.2; h 4.25; d 0.15 | ceramica_branca | parcial | foto07, video01 |
| `PAREDE_015B` | Parede leste Ala B — Sala de apoio e Arquivo (pintura branca, vídeo …1165 t = 10–14 s) | parede | (15, 0.15, -9.8) | 90 | w 8.2; h 4.25; d 0.15 | pintura_branca | parcial | video06 |
| `PAREDE_016` | Divisa Caixa / Escritório (sem porta: aparador e mesa encostados — vídeo …1165) | parede | (8, 0.15, -15.2) | -90 | w 3.2; h 2.9; d 0.15 | pintura_branca | parcial | video01 |
| `PAREDE_018` | Divisa Escritório / Sala de apoio (porta de vidro fumê com quadros acima) | parede | (11.8, 0.15, -9.8) | 90 | w 5.4; h 2.9; d 0.15 | pintura_branca | parcial | video01, video06 |
| `PAREDE_019` | Corredor de fundos — Escritório / WC / Rack | parede | (15, 0.15, -15.2) | -180 | w 7; h 2.9; d 0.15 | pintura_branca | parcial | video01, video06 |
| `PAREDE_020` | Divisa WC funcionários / Arquivo | parede | (11.8, 0.15, -15.2) | 90 | w 2.8; h 2.9; d 0.15 | pintura_branca | estimado |  |
| `PORTA_ESC_001` | Porta de vidro com grade “ESCRITÓRIO” | porta | (8, 0.15, -11.3) | -90 | w 0.95; h 2.2; d 0.04 | vidro_fume | fiel | foto07, video05 |
| `PORTA_ESC_002` | Porta preta (vidro fumê) dos funcionários — atrás da mesa, um pouco à direita | porta | (11.8, 0.15, -10.25) | 90 | w 0.9; h 2.1; d 0.04 | vidro_fume | fiel | video01, video06 |
| `PORTA_WCESC_001` | Porta marrom (madeira envernizada) — banheiro, ao lado do armário preto | porta | (11.4, 0.15, -15.2) | 180 | w 0.8; h 2.1; d 0.04 | madeira_mel | fiel | video01, informação do proprietário |
| `PORTA_RACK_001` | Porta marrom (madeira envernizada) — Arquivo, fundo da Sala de apoio | porta | (13.8, 0.15, -15.2) | 180 | w 0.8; h 2.1; d 0.04 | madeira_mel | fiel | video01, video06 |
| `APARADOR_ESC_001` | Aparador escuro com rosas vermelhas e vaso dourado (canto noroeste) | aparador_flores | (8.3, 0.15, -14.65) | 90 | w 0.9; h 0.8; d 0.42 | mdf_preto_madeirado | fiel | video01 |
| `MESA_ESC_002` | Mesa preta com gaveteiro, PC, telefone e calculadora de bobina (parede oeste) | mesa_simples | (8.36, 0.15, -13.35) | 90 | w 1.45; h 0.75; d 0.65; seed 31 | mdf_preto | fiel | video01, video07 |
| `CADEIRA_ESC_003` | Cadeira giratória (mesa oeste) | cadeira_escritorio | (9.1, 0.15, -13.25) | -90 | — | tecido_preto | fiel | video01 |
| `EXTINTOR_ESC_001` | Extintor (parede norte, entre o aparador e o armário) | extintor | (8.95, 0.15, -15.1) | 0 | — | pintura_vermelha | fiel | video01 |
| `ARMARIO_ESC_001` | Armário alto preto (2 portas + gavetões, puxadores de alumínio) com capacete em cima | armario_alto | (9.95, 0.15, -14.85) | 0 | w 0.9; h 2.05; d 0.55 | mdf_preto_madeirado | fiel | video01 |
| `AC_ESC_001` | Ar-condicionado split (sobre o armário/porta do banheiro) | ar_condicionado | (10.2, 2.6, -15.12) | 0 | — | plastico_branco | fiel | video01 |
| `PAINEL_ESC_001` | Painel preto de parede até o forro (atrás da mesa em L) com avisos amarelos | painel_parede | (11.71, 0.15, -12.2) | -90 | w 2.1; h 2.7; d 0.03 | mdf_preto | fiel | video01 |
| `MESA_ESC_001` | Mesa em L (tampo preto + retorno carvalho) diante do painel preto — logo em frente à porta de entrada ESCRITÓRIO | mesa_l | (10.95, 0.15, -11.75) | 90 | w 1.8; h 0.75; d 0.7; retorno 0.75; retLado -1; retFrente 1 | madeira_carvalho | fiel | video01 |
| `PC_ESC_001` | Computador da mesa em L (monitor, teclado, mouse) | computador | (10.85, 0.9, -11.95) | 90 | — | plastico_preto | fiel | video01 |
| `CADEIRA_ESC_001` | Cadeira giratória (mesa em L) | cadeira_escritorio | (11.45, 0.15, -11.85) | -90 | — | tecido_preto | fiel | video01 |
| `CADEIRA_ESC_002` | Cadeira de visitante | cadeira_escritorio | (9.85, 0.15, -11.9) | 80 | — | tecido_preto | fiel | video01 |
| `IMPRESSORA_ESC_001` | Impressora/scanner sobre gaveteiro, à esquerda da mesa em L (junto à porta marrom) | impressora | (11.52, 0.77, -13.6) | -90 | w 0.42; h 0.36; d 0.4 | plastico_preto | fiel | video01 |
| `GAVETEIRO_ESC_001` | Gaveteiro preto (apoio da impressora) | aparador | (11.55, 0.15, -13.6) | -90 | w 0.45; h 0.62; d 0.45; simples 1 | mdf_preto | fiel | video01 |
| `QUADROS_ESC_001` | Quadros de alvarás/certificados acima da porta de vidro fumê | quadros_docs | (11.71, 2.7, -10.5) | -90 | w 1.25; linhas 2; colunas 4 | aluminio | fiel | video01 |
| `QUADRO_LUZ_ESC_001` | Avisos (perigo/quadro de iluminação) entre as portas de vidro | quadro_eletrico | (11.3, 1.35, -9.88) | 180 | — | metal_branco | fiel | video01 |
| `TAPETE_ESC_001` | Capacho diante da porta da Diretoria | tapete | (10.18, 0.15, -10.2) | 0 | w 0.85; d 0.5 | tecido_preto | fiel | video07 |
| `MESA_ESC2_001` | Bancada preta com computadores (parede leste) | bancada_trabalho | (14.57, 0.15, -12.4) | -90 | w 4; h 0.75; d 0.7; pcs 3 | mdf_preto | fiel | video01, video06 |
| `ARMARIO_ESC2_001` | Armário aéreo (preto + vidro jateado + nicho) sobre a bancada | armario_aereo | (14.73, 1.9, -12.4) | -90 | w 4; h 0.75; d 0.38 | mdf_preto | fiel | video01 |
| `CADEIRA_ESC2_001` | Cadeira giratória | cadeira_escritorio | (13.8, 0.15, -13.6) | 95 | — | tecido_preto | fiel | video01 |
| `CADEIRA_ESC2_002` | Cadeira giratória 2 | cadeira_escritorio | (13.85, 0.15, -12.2) | 80 | — | tecido_preto | fiel | video01 |
| `CADEIRA_ESC2_003` | Cadeira giratória 3 | cadeira_escritorio | (13.75, 0.15, -10.85) | 110 | — | tecido_preto | fiel | video01 |
| `MFP_ESC2_001` | Multifuncional laser de chão (junto à porta de vidro) | multifuncional | (12.22, 0.15, -11.85) | 90 | — | plastico_preto | fiel | video01 |
| `AC_ESC2_001` | Ar-condicionado split sobre a porta marrom do fundo (câmera dome ao lado) | ar_condicionado | (13.4, 2.6, -15.12) | 0 | — | plastico_branco | fiel | video01, video06 |
| `RACK_001` | Rack de rede/DVR de parede (canto nordeste da Sala de apoio) | rack_rede | (14.55, 2.1, -14.9) | 0 | — | metal_preto | fiel | video01 |
| `WC_ESC_001` | Banheiro (porta marrom ao lado do armário): vaso, pia com gabinete, espelho | wc_simples | (9.9, 0.15, -16.6) | 0 | x0 8; x1 11.8; z0 -18; z1 -15.2 | louca_branca | estimado | informação do proprietário |
| `ARQUIVO_ESC_001` | Arquivo (sala escura): estantes com pastas AZ e mesa com monitor em braço | arquivo_sala | (13.4, 0.15, -16.6) | 0 | x0 11.8; x1 15; z0 -18; z1 -15.2 | mdf_preto | parcial | video06 |

### Administração

| ID | Nome | Tipo | Posição (x, y, z) | Rot. Y | Dimensões | Material | Status | Fontes |
|---|---|---|---|---|---|---|---|---|
| `PAREDE_013` | Fachada Administração (vidro fumê) | parede | (8, 0.15, -9.8) | -90 | w 6.8; h 4.25; d 0.15 | ceramica_branca | parcial | foto07, foto15 |
| `PAREDE_014` | Parede sul Ala B | parede | (8, 0.15, -3) | 0 | w 7; h 4.25; d 0.15 | ceramica_branca | estimado |  |
| `PAREDE_015` | Parede leste Ala B — Diretoria (janela alta sobre o sofá) | parede | (15, 0.15, -3) | 90 | w 6.8; h 4.25; d 0.15 | pintura_branca | estimado | video07 |
| `PAREDE_017` | Divisa Escritório/Sala de apoio / Diretoria | parede | (8, 0.15, -9.8) | 0 | w 7; h 2.9; d 0.15 | pintura_bege | parcial | video01, video07, foto16 |
| `PAREDE_021` | WC da Diretoria (parede oeste — armário, frigobar e planta encostados) | parede | (12.9, 0.15, -9.8) | -90 | w 2.4; h 2.9; d 0.15 | pintura_bege | parcial | video07 |
| `PAREDE_022` | WC da Diretoria (frente, porta marrom ao lado do sofá) | parede | (12.9, 0.15, -7.4) | 0 | w 2.1; h 2.9; d 0.15 | pintura_bege | parcial | video07 |
| `PORTA_ADM_001` | Porta de vidro fumê — Escritório/Diretoria (ao lado do painel do CFTV) | porta | (9.75, 0.15, -9.8) | 0 | w 0.85; h 2.1; d 0.04 | vidro_fume | fiel | video01, video07 |
| `PORTA_WCDIR_001` | Porta marrom (madeira envernizada) — banheiro da Diretoria | porta | (13.4, 0.15, -7.4) | 0 | w 0.8; h 2.1; d 0.04 | madeira_mel | fiel | video07 |
| `VIDRO_ADM_001` | Vidro fumê da Administração com grade interna | vidro_adm | (8, 0.15, -9.4) | -90 | w 5.6; h 2.3; y0 0.35 | vidro_fume | fiel | foto07, foto15 |
| `TV_ADM_001` | TV com monitoramento (CFTV 25 canais) em painel de madeira + DVR (ao lado da porta) | tv_cftv | (8.95, 0.15, -9.72) | 0 | — | madeira_tabaco | fiel | foto16, video07 |
| `PERSIANA_ADM_001` | Persiana horizontal de alumínio | persiana | (8.12, 0.15, -9.4) | -90 | w 5.6; h 2.3; y0 0.35 | aluminio | fiel | foto15, foto16 |
| `MESA_ADM_001` | Mesa do diretor (madeira café envernizada) com papéis, garrafa e calculadora | mesa_diretoria | (11.15, 0.15, -7) | 90 | w 1.9; h 0.76; d 0.85 | madeira_cafe | fiel | video07, foto15, foto16 |
| `CADEIRA_ADM_001` | Cadeira presidente (couro preto) | cadeira_presidente | (12.05, 0.15, -7) | -90 | — | couro_preto | fiel | video07, foto15, foto16 |
| `CADEIRA_ADM_002` | Cadeira de visitante (couro preto) | cadeira_visitante | (10.1, 0.15, -7.45) | 90 | — | couro_preto | fiel | video07, foto15, foto16 |
| `CADEIRA_ADM_003` | Cadeira de visitante 2 | cadeira_visitante | (10.1, 0.15, -6.55) | 90 | — | couro_preto | fiel | video07, foto15, foto16 |
| `PLANTA_ADM_001` | Palmeira em vaso alto marrom (atrás da mesa do diretor) | vaso_planta | (12.55, 0.15, -9.4) | 0 | h 0.75; alto 1 | ceramica_vaso | fiel | video07, foto15, foto16 |
| `FRIGOBAR_ADM_001` | Frigobar com copos verdes | frigobar_copos | (12.6, 0.15, -8.7) | -90 | — | plastico_branco | fiel | video07, foto15, foto16 |
| `ARMARIO_ADM_001` | Armário alto de madeira com porta espelhada | armario_espelho | (12.57, 0.15, -7.95) | -90 | w 0.9; h 2.4; d 0.5 | madeira_cafe | fiel | video07, foto15, foto16 |
| `MESA_ADM_002` | Segunda mesa (madeira escura envernizada) com duas cadeiras | mesa_diretoria | (11.2, 0.15, -4.45) | 0 | w 1.6; h 0.76; d 0.8 | madeira_cafe | fiel | video07, foto15, foto16 |
| `CADEIRA_ADM_004` | Cadeira giratória (segunda mesa) | cadeira_escritorio | (10.8, 0.15, -3.7) | 180 | — | tecido_preto | fiel | video07, foto15, foto16 |
| `CADEIRA_ADM_005` | Cadeira giratória 2 (segunda mesa) | cadeira_escritorio | (11.6, 0.15, -3.7) | 180 | — | tecido_preto | fiel | video07, foto15, foto16 |
| `ESTANTE_ADM_001` | Estante de nichos com TV e armário baixo (parede sul) | estante_tv | (11, 0.15, -3.08) | 180 | w 2.8 | madeira_cafe | fiel | video07, foto15, foto16 |
| `APARADOR_ADM_001` | Aparador baixo de madeira (parede sul, canto leste) | aparador | (13.6, 0.15, -3.3) | 180 | w 1.5; h 0.75; d 0.45 | madeira_tabaco | fiel | video07, foto15, foto16 |
| `LAMBRI_ADM_001` | Painel de madeira tabaco atrás do diretor (parede do banheiro) | lambri | (12.81, 0.15, -8.6) | -90 | w 2.35; h 2.6 | madeira_tabaco | fiel | video07, foto15, foto16 |
| `SOFA_ADM_001` | Sofá azul-marinho de couro sob a janela alta (parede leste) | sofa | (14.5, 0.15, -5.3) | -90 | w 1.9 | couro_azul | fiel | video07, foto15, foto16 |
| `JANELA_DIR_001` | Janela alta de alumínio preto sobre o sofá | janela_alta | (15, 0.15, -5.2) | -90 | w 1; h 0.9; y0 1.45 | metal_preto | fiel | video07, foto15, foto16 |
| `AC_ADM_001` | Ar-condicionado split | ar_condicionado | (14.92, 2.6, -3.75) | -90 | — | plastico_branco | estimado | video07, foto15, foto16 |
| `WC_DIR_001` | Banheiro da Diretoria: vaso preto, bancada branca com cuba preta de apoio, espelho | wc_diretoria | (13.95, 0.15, -8.6) | 0 | x0 12.9; x1 15; z0 -9.8; z1 -7.4 | louca_branca | parcial | video07 |

### Geral

| ID | Nome | Tipo | Posição (x, y, z) | Rot. Y | Dimensões | Material | Status | Fontes |
|---|---|---|---|---|---|---|---|---|
| `ILUMINACAO_001` | Sistema de iluminação (sol, céu, luminárias por ambiente) | iluminacao | (0, 0, 0) | 0 | — | emissivo_branco | parcial |  |

# Posto Premium — Modelo 3D navegável e interativo

Reconstrução 3D do **Posto Premium** (bandeira Shell), feita a partir das 16 fotos e dos 3 vídeos do escritório que foram enviados. Roda no navegador (Three.js) e funciona no computador e no celular.

## Como executar

```bash
npm install
npm run dev            # servidor de desenvolvimento (http://localhost:5173)
npm run build          # versão de produção em dist/
npm run build:single   # um único arquivo HTML autocontido em dist-single/index.html
```

O `dist-single/index.html` abre direto no navegador, sem servidor: basta dar dois cliques.

## O que existe no modelo

| Área | Conteúdo |
|---|---|
| Pátio | Cobertura com forro de lâminas, borda sul convexa e quina sudoeste arredondada, testeira branco/amarelo/vermelho com o caixote do Pecten na quina noroeste (fotos da rua), claraboia em arcos, 3 ilhas com 3 bombas (6 posições), colunas numeradas, placas V-Power, totem, painel de preços, base zebrada, canaletas, cones, extintor sobre carreta |
| Fachada | Ala A: Loja ("pralevar / Bem-vindo"), Sanitários, Troca de Óleo e Caixa (guichês com grade). Ala B: Escritório e Administração (vidro fumê com grade) |
| Loja (Shell Select) | Balcão de café com máquina espresso animada, vitrine de salgados e pão de queijo, PDV, cardápio, 5 refrigeradores com portas que abrem e produtos individuais, gôndola, **4 mesas centrais** com 4 cadeiras cada. Café e vitrine de alimentação ficam na lateral da mesa 2. Sem bancada nem banquetas junto ao vidro (removidas por decisão do cliente) |
| Sanitários | Masculino: bancada com pia em uma parede lateral, mictórios à frente, 3 cabines na outra parede lateral. Feminino: 3 cabines, sem mictórios |
| Escritório | Armário alto preto, mesa em L, painel preto com avisos, multifuncional, PCs, quadros de alvarás, ar-condicionado split, quadro de iluminação, sala de apoio com bancada e armário aéreo, WC dos funcionários com o rack de rede sobre o espelho |
| Administração | Lambri tabaco, mesa diretoria, cadeira presidente e de visitantes, sofá azul-marinho, TV com CFTV de 25 canais, persiana (abre e fecha), frigobar, planta, arquivo |
| Entorno | Rua oeste com canteiro de grama e terra vermelha, postes de concreto e fiação (fotos da rua); lateral oeste da loja com o letreiro "Posto Premium"; vizinho comercial ao norte. Criação autorizada: avenida, rua leste, semáforos e edificações genéricas |

## Interatividade

- **Câmeras:** 1ª pessoa, 3ª pessoa, aérea/orbital 360°, inspeção e tour cinematográfico. Atalhos: teclas 1 a 5.
- **Abastecimento:** escolha a bomba/posição, o combustível (com preço por litro), o modo (por valor, por litros ou completar) e a forma de pagamento. O frentista vai até a bomba, retira o bico, abre a portinhola e abastece. A mangueira acompanha o bico. O display mostra litros e R$ em tempo real. No fim há cupom e o registro vai para o histórico (exportável em CSV).
- **Loja:**
  - Abrir as geladeiras e pegar produtos.
  - Pedir café, com animação de extração.
  - Escolher salgados e snacks.
  - Pagar no PDV.
  - Sentar nas cadeiras das mesas e do escritório.
- **Portas:** abrem e fecham, inclusive as portas das cabines. Também é possível operar a persiana, ligar e desligar monitores, faróis e motor dos carros, dar descarga e usar a impressora.
- **Horários:** manhã, meio-dia, tarde, pôr do sol e noite. À noite acendem testeira, totem, cobertura, postes e faróis.
- **Som** sintetizado e espacial: trânsito, pássaros ou grilos, bomba, portas, café e motor. Pode ser ligado e desligado.
- **Preços** configuráveis pelo botão 💲 ou em `src/config/fuels.config.js`.

## Controle arquitetônico (para ajustes)

- **Arquivo central:** `src/config/station.config.js`. Cada elemento tem:
  - ID permanente (`COBERTURA_001`, `BOMBA_002`, `PORTA_LOJA_001`…)
  - nome, tipo, ambiente
  - posição, rotação, escala e dimensões
  - material
  - status: fiel / parcial / estimado / criado
  - fontes (fotos e vídeos)
  - observações
- **Elementos independentes:** cada um é construído isoladamente. Mover a bomba 2 não move a coluna 2. Alterar dimensões reconstrói somente aquele elemento.
- **Modo 🔍 Inspeção:**
  - Clique em qualquer peça para ver as propriedades e editar posição, rotação, escala, dimensões e material numericamente.
  - Salve **versões**, restaure (um backup automático é feito antes), veja o **histórico de alterações** e exporte ou importe os ajustes em JSON.
  - Regra **não destrutiva:** os ajustes ficam guardados por ID e o arquivo-base nunca é alterado.
- **🖼️ Comparar:** presets de câmera aproximando o ponto de vista de cada foto, com visualização lado a lado ou sobreposta (opacidade ajustável). Os pontos de vista podem ser refinados e salvos.
- **✅ Fidelidade:** checklist gerado do arquivo central. Ver também [docs/FIDELIDADE.md](docs/FIDELIDADE.md).

## Estrutura

```
src/
  config/     station.config.js (arquivo central) · fuels.config.js · shop.config.js
  core/       Materials (PBR) · Textures (procedurais) · Registry (versões) · Collision · Context
  builders/   site · forecourt · building · furniture · loja · vehicles · people · lighting
  systems/    Engine · Player · Input · Interaction · TimeOfDay · Fueling · Shop · Audio
  ui/         UI · Inspector · Compare · Checklist
  assets/referencias/   fotos e quadros dos vídeos (usados no modo Comparar)
```

## Renderização e desempenho

- **Iluminação e materiais:** materiais PBR com texturas procedurais (mapa de cor, rugosidade e normal), céu físico com reflexos (PMREM), sombras, luzes de área nos ambientes, oclusão de ambiente (GTAO), bloom noturno e antisserrilhamento SMAA.
- **Qualidade gráfica:** quatro níveis (Baixa, Média, Alta e Ultra). O celular entra em "Baixa".
- **Otimização:**
  - instancing (árvores, produtos, lâminas);
  - mescla automática de malhas estáticas por material (cerca de 4.200 → 1.600 malhas);
  - matrizes congeladas em objetos estáticos e cache de geometrias e materiais;
  - frustum culling.

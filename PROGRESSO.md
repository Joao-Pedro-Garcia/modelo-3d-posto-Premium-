# PROGRESSO — trabalho autônomo "detalhamento total"

Branch: `claude/detalhamento-total` · atualizado a cada commit.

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
| 1 | Escritório — revisão objeto por objeto | em andamento |
| 2 | Escritório — super detalhamento | pendente |
| 3 | Carros detalhados e dirigíveis (teclado + toque, câmbio R/N/1–5, velocímetro, colisão) | pendente |
| 4 | Frentistas | pendente |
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
| Mouse | ⏳ | |
| Teclado | ⏳ | |
| Monitores | ⏳ | |
| Telefone, calculadoras | ✅ | calculadora de mesa (era bloco) refeita: cunha, visor, célula solar, 20 teclas |
| Porta-lápis / canetas | ✅ | porta-lápis oco com frisos; canetas com tampa, clipe e ponta, apoiadas no fundo |
| Maquininha de cartão | ⏳ | |
| Cadeiras (giratória, presidente, visitante) | ⏳ | |
| Mesas (simples, em L, diretor ×2, arquivo, bancada) | ⏳ | |
| Sofá | ⏳ | |
| Armários (alto, aéreo, espelhado, aparadores, gaveteiro, estante) | ⏳ | |
| Ar-condicionado (×3) | ⏳ | |
| Quadros de alvarás, quadro elétrico, avisos | ✅ avisos | avisos e placa do extintor com espessura (antes eram só planos) |
| TV do CFTV, DVR, rack | ⏳ | |
| Prateleiras e pastas AZ | ⏳ | |
| Portas (madeira, vidro fumê, vidro com grade) | ⏳ | |
| Janela alta, persiana, vidro da Administração | ⏳ | |
| Frigobar, impressora, multifuncional | ⏳ | |
| Banheiros (simples e da Diretoria) | ⏳ | |
| Piso e paredes | ⏳ | |

## Em andamento / próximo passo exato

- Próximo: livros da estante (capa, miolo, lombada) e controle remoto da TV já modelados
  (controle = detalhe ESTIMADO, não aparece nas fotos); conferir de perto os itens ⏳ restantes.

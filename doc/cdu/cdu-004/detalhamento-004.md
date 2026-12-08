# CDU004. Excluir coleta

- **Ator principal**: Técnico
- **Atores secundários**: -
- **Resumo**: Permite ao técnico excluir uma coleta cadastrada.
- **Pré-condição**: O técnico está autenticado (CDU006) e a coleta existe.
- **Pós-Condição**: A coleta é removida (ou inativada) e deixa de compor os indicadores, a tabela e o mapa.

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Clica em uma linha da tabela de coletas. | |
| | 2 - Abre a coleta expandida com todos os dados. |
| 3 - Clica em "Excluir". | |
| | 4 - Exibe o modal de confirmação. |
| 5 - Confirma a exclusão. | |
| | 6 - Remove (ou inativa) a coleta, fecha a janela, exibe mensagem de sucesso e atualiza cards, tabela e mapa. |

## Fluxo Alternativo I - Cancelar exclusão
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Clica em "Cancelar" no modal. | |
| | 5.2 - Fecha o modal sem alterar a coleta e retorna ao passo 2. |


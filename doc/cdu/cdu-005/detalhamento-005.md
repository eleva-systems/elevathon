# CDU005. Editar coleta

- **Ator principal**: Técnico
- **Atores secundários**: -
- **Resumo**: Permite ao técnico corrigir ou atualizar os dados de uma coleta já cadastrada.
- **Pré-condição**: O técnico está autenticado (CDU006) e a coleta existe.
- **Pós-Condição**: Os dados da coleta são atualizados, o status de qualidade é recalculado e a alteração é registrada (quem e quando).

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Clica em uma linha da tabela de coletas. | |
| | 2 - Abre a coleta expandida com todos os dados. |
| 3 - Clica em "Editar". | |
| | 4 - Exibe o formulário preenchido com os dados atuais. |
| 5 - Altera os campos desejados e clica em "Salvar coleta". | |
| | 6 - Valida os dados, recalcula o status de qualidade, salva as alterações, registra a edição e exibe mensagem de sucesso. |
| | 7 - Atualiza cards, tabela e mapa. |

## Fluxo Alternativo I - Dados inválidos
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Salva com campo vazio ou valor fora da faixa permitida. | |
| | 5.2 - Destaca os campos com a mensagem de erro e não salva. Retorna ao passo 5. |

## Fluxo Alternativo II - Cancelar edição
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Clica em "Cancelar". | |
| | 5.2 - Descarta as alterações e retorna à coleta expandida (passo 2). |


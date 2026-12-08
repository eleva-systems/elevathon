# CDU002. Excluir operador

- **Ator principal**: Administrador
- **Atores secundários**: -
- **Resumo**: Permite ao administrador remover o acesso de um operador ao sistema.
- **Pré-condição**: O administrador está autenticado (CDU006) e existe ao menos um operador cadastrado.
- **Pós-Condição**: A conta do operador é removida (ou inativada). Coletas e pareceres já registrados por ele são mantidos.

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Acessa a Área Administrativa. | |
| | 2 - Exibe a lista de operadores. |
| 3 - Clica em "Excluir operador" na linha do operador desejado. | |
| | 4 - Exibe o modal de confirmação com o nome do operador. |
| 5 - Confirma a exclusão. | |
| | 6 - Remove (ou inativa) a conta, exibe mensagem de sucesso e atualiza a lista. |

## Fluxo Alternativo I - Cancelar exclusão
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Clica em "Cancelar" no modal. | |
| | 5.2 - Fecha o modal sem alterar nada e retorna ao passo 2. |

## Fluxo Alternativo II - Tentativa de excluir a própria conta
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Clica em "Excluir operador" na própria conta. | |
| | 3.2 - Bloqueia a ação e informa que não é possível excluir a própria conta. Retorna ao passo 2. |


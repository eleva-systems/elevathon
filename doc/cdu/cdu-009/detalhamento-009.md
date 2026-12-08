# CDU009. Visualizar feed de denúncia

- **Ator principal**: Usuário
- **Atores secundários**: -
- **Resumo**: Permite ao usuário acompanhar publicamente as denúncias registradas e o andamento de cada uma.
- **Pré-condição**: Nenhuma (acesso público).
- **Pós-Condição**: Nenhuma alteração de dados.

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Acessa a aba Denúncias. | |
| | 2 - Exibe o feed de cards (foto, categoria, endereço, data, protocolo e badge de status). O contato do denunciante nunca é exibido. |
| 3 - Seleciona filtros de categoria e/ou status. | |
| | 4 - Atualiza o feed com as denúncias correspondentes. |

## Fluxo Alternativo I - Nenhuma denúncia encontrada
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| | 4.1 - Exibe o estado vazio informando que não há denúncias para o filtro escolhido. |
| 4.2 - Clica em "Limpar filtros". | |
| | 4.3 - Restaura o feed completo (passo 2). |

## Fluxo Alternativo II - Falha ao carregar
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| | 2.1 - Exibe mensagem de erro com a opção "Tentar novamente". |
| 2.2 - Clica em "Tentar novamente". | |
| | 2.3 - Recarrega o feed. |


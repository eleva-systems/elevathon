# CDU008. Analisar denúncias

- **Ator principal**: Técnico
- **Atores secundários**: -
- **Resumo**: Permite ao técnico avaliar as denúncias recebidas, alterar o status (Pendente, Resolvido, Negado), escrever o parecer técnico e, quando necessário, excluí-las.
- **Pré-condição**: O técnico está autenticado (CDU006) e existe ao menos uma denúncia registrada.
- **Pós-Condição**: Status e parecer técnico da denúncia atualizados, com registro de autor e data, refletidos no feed público e no mapa.

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Acessa a área de denúncias do técnico. | |
| | 2 - Exibe a tabela de denúncias com filtros por categoria e status. |
| 3 - Seleciona uma denúncia. | |
| | 4 - Exibe o detalhe (protocolo, foto, categoria, endereço, localização no mapa, descrição e status atual). |
| 5 - Altera o status e escreve o parecer técnico. | |
| 6 - Clica em "Salvar". | |
| | 7 - Valida, registra status, parecer, autor e data, exibe mensagem de sucesso e atualiza o feed público e o mapa. |

## Fluxo Alternativo I - Parecer ausente
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 6.1 - Salva status Resolvido ou Negado sem escrever o parecer técnico. | |
| | 6.2 - Informa que o parecer é obrigatório para esse status e não salva. Retorna ao passo 5. |

## Fluxo Alternativo II - Excluir denúncia
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 4.1 - Clica em "Excluir" no detalhe da denúncia. | |
| | 4.2 - Exibe o modal de confirmação. |
| 4.3 - Confirma a exclusão. | |
| | 4.4 - Remove a denúncia, exibe mensagem de sucesso e retorna ao passo 2. |


# CDU003. Cadastrar coleta

- **Ator principal**: Técnico
- **Atores secundários**: -
- **Resumo**: Permite ao técnico registrar uma nova coleta de água com seus parâmetros físico-químicos, nutrientes, microbiologia e metais.
- **Pré-condição**: O técnico está autenticado (CDU006).
- **Pós-Condição**: A coleta é salva com ID/protocolo e status de qualidade calculado, e passa a refletir no dashboard, na tabela e no mapa.

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Acessa o Dashboard e clica em "+ Nova coleta". | |
| | 2 - Exibe o formulário organizado em seções, com o responsável preenchido automaticamente com o usuário logado. |
| 3 - Informa zona de coleta, data e hora e coordenadas. | |
| 4 - Informa os parâmetros físico-químicos, nutrientes, microbiologia e metais. | |
| 5 - Clica em "Salvar coleta". | |
| | 6 - Valida os campos, gera o ID/protocolo, calcula o status de qualidade (verde, amarelo ou vermelho), salva a coleta e exibe mensagem de sucesso. |
| | 7 - Fecha o formulário e atualiza cards, gráfico e tabela. |

## Fluxo Alternativo I - Campo obrigatório vazio ou valor inválido
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Clica em "Salvar coleta" com campo obrigatório vazio ou valor fora da faixa permitida (ex.: pH fora de 0 a 14). | |
| | 5.2 - Destaca os campos com a mensagem de erro e não salva. Retorna ao passo 3. |

## Fluxo Alternativo II - Coordenadas fora de Ceará-Mirim
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Informa coordenadas fora da área do município. | |
| | 3.2 - Rejeita as coordenadas e informa que o ponto deve estar em Ceará-Mirim. Retorna ao passo 3. |

## Fluxo Alternativo III - Cancelar cadastro
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Clica em "Cancelar". | |
| | 5.2 - Se houver dados preenchidos, pede confirmação do descarte. |
| 5.3 - Confirma o descarte. | |
| | 5.4 - Fecha o formulário sem salvar. |


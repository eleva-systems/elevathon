# CDU010. Visualizar mapa

- **Ator principal**: Usuário
- **Atores secundários**: -
- **Resumo**: Permite ao usuário visualizar o mapa de poluição do trecho do rio em Ceará-Mirim, com base em dados da água, denúncias ou ambos.
- **Pré-condição**: Nenhuma (acesso público).
- **Pós-Condição**: Nenhuma alteração de dados.

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Acessa a aba Mapa. | |
| | 2 - Exibe o mapa restrito a Ceará-Mirim com o mapa de calor, a legenda e o painel de filtros à direita. |
| 3 - Escolhe a fonte da zona de calor (dados da água, denúncias ou combinado) e define parâmetro, categoria, status, período e zona. | |
| 4 - Clica em "Aplicar". | |
| | 5 - Redesenha o mapa de calor e atualiza o contador de coletas. |
| 6 - Passa o mouse sobre uma zona. | |
| | 7 - Exibe o card com parâmetros acima do limite, valores principais, nº de coletas, nº de denúncias e data da última coleta. |
| 8 - Clica na zona. | |
| | 9 - Fixa o card com a opção "Ver coletas desta zona". |

## Fluxo Alternativo I - Limpar filtros
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 4.1 - Clica em "Limpar filtros". | |
| | 4.2 - Restaura os filtros padrão e o mapa de calor inicial (passo 2). |

## Fluxo Alternativo II - Ver coletas da zona
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 9.1 - Clica em "Ver coletas desta zona". | |
| | 9.2 - Redireciona ao Dashboard com a tabela filtrada pela zona selecionada. |

## Fluxo Alternativo III - Alterar camada ou marcadores
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 2.1 - Alterna entre satélite e ruas ou liga/desliga os marcadores de coletas e denúncias. | |
| | 2.2 - Atualiza o mapa conforme a escolha, mantendo os filtros aplicados. |


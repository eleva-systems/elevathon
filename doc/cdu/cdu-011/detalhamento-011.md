# CDU011. Visualizar dados

- **Ator principal**: Usuário
- **Atores secundários**: -
- **Resumo**: Permite ao usuário consultar o dashboard (indicadores, gráfico e tabela de coletas) e os dados completos de cada coleta, incluindo o laudo em PDF.
- **Pré-condição**: Nenhuma (acesso público).
- **Pós-Condição**: Nenhuma alteração de dados.

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Acessa o Dashboard. | |
| | 2 - Exibe os cards de indicadores, o gráfico de evolução e a tabela de coletas do período padrão (último trimestre, equivalente a um ciclo de coleta). |
| 3 - Seleciona o período (trimestre, semestre, ano ou todo o período) e, quando aplicável, escolhe qual (ex.: 3º trimestre de 2026). | |
| | 4 - Recalcula cards, gráfico e tabela para o período escolhido, comparando com o período imediatamente anterior (ex.: trimestre anterior). |
| 5 - Clica em uma linha da tabela. | |
| | 6 - Abre a coleta expandida com os dados agrupados por categoria, conformidade de cada parâmetro, coordenadas com mini mapa, zona, data/hora e responsável. |
| 7 - Clica em "Baixar PDF". | |
| | 8 - Gera o laudo (cabeçalho institucional, tabela de parâmetros, coordenadas, responsável e data de emissão) e inicia o download. |

## Fluxo Alternativo I - Filtrar cards
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Clica em "Filtrar cards" e marca os indicadores desejados. | |
| | 3.2 - Atualiza a grade de cards com os indicadores escolhidos. |

## Fluxo Alternativo II - Filtrar tabela
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Filtra por zona, intervalo de datas ou busca textual, ou ordena por coluna. | |
| | 3.2 - Atualiza a tabela. Se não houver resultados, exibe o estado vazio ilustrado. |

## Fluxo Alternativo III - Erro ao gerar o PDF
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| | 8.1 - Exibe mensagem de erro com a opção "Tentar novamente". |
| 8.2 - Clica em "Tentar novamente". | |
| | 8.3 - Repete a geração do laudo (passo 8). |
# CDU007. Importar/exportar planilhas

- **Ator principal**: Técnico
- **Atores secundários**: -
- **Resumo**: Permite ao técnico importar coletas a partir de planilhas (CSV/XLSX) e exportar os dados da tabela de coletas.
- **Pré-condição**: O técnico está autenticado (CDU006).
- **Pós-Condição**: Na importação, as linhas válidas são cadastradas como coletas. Na exportação, o arquivo é gerado e baixado.

## Fluxo Principal (Importar planilha)
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Clica em "Importar planilha" no Dashboard. | |
| | 2 - Exibe a janela de importação com o link para o modelo de planilha. |
| 3 - Seleciona o arquivo CSV ou XLSX. | |
| | 4 - Valida colunas, tipos e faixas de valores e exibe a prévia com o resultado por linha. |
| 5 - Confirma a importação. | |
| | 6 - Cadastra as linhas válidas, calcula o status de qualidade de cada uma, exibe mensagem de sucesso e atualiza cards, tabela e mapa. |

## Fluxo Alternativo I - Exportar planilha
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1.1 - Aplica (opcionalmente) filtros na tabela e clica em "Exportar planilha". | |
| | 1.2 - Exibe as opções de formato (CSV ou XLSX). |
| 1.3 - Escolhe o formato. | |
| | 1.4 - Gera o arquivo com os dados filtrados e inicia o download. |

## Fluxo Alternativo II - Arquivo inválido
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Seleciona arquivo de formato não suportado ou sem as colunas esperadas. | |
| | 3.2 - Rejeita o arquivo e informa o motivo. Retorna ao passo 2. |

## Fluxo Alternativo III - Linhas com erro
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| | 4.1 - Exibe na prévia as linhas com erro e o motivo de cada uma. |
| 4.2 - Escolhe importar apenas as linhas válidas ou cancelar. | |
| | 4.3 - Se importar, segue para o passo 6 apenas com as linhas válidas. Se cancelar, descarta a importação. |


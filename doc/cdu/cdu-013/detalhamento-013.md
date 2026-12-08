# CDU013. Denúncia via site

- **Ator principal**: Usuário
- **Atores secundários**: -
- **Resumo**: Permite ao usuário preencher o formulário de denúncia no site e receber um protocolo de acompanhamento.
- **Pré-condição**: Nenhuma (não exige cadastro).
- **Pós-Condição**: Denúncia registrada com status Pendente, visível no feed público e na área do técnico.

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Acessa a aba Denúncias e clica em "Nova denúncia". | |
| | 2 - Exibe o formulário (categoria, foto, endereço e ponto de referência, localização no mapa, data e hora, descrição e contato opcional) e o aviso sobre a denúncia via WhatsApp. |
| 3 - Preenche os campos, anexa a foto e marca o local no mapa. | |
| | 4 - Exibe a prévia da foto e as coordenadas do ponto marcado. |
| 5 - Clica em "Enviar denúncia". | |
| | 6 - Valida os campos, gera o protocolo, registra a denúncia com status Pendente e exibe a tela de sucesso com o número do protocolo. |

## Fluxo Alternativo I - Campo obrigatório vazio ou inválido
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Clica em "Enviar denúncia" com campo obrigatório vazio ou inválido. | |
| | 5.2 - Destaca os campos com a mensagem de erro e não envia. Retorna ao passo 3. |

## Fluxo Alternativo II - Foto inválida
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Anexa foto de formato ou tamanho não permitido. | |
| | 3.2 - Rejeita o arquivo e informa o motivo. Retorna ao passo 3. |

## Fluxo Alternativo III - Usar localização atual
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Clica em "Usar minha localização". | |
| | 3.2 - Solicita permissão e marca o ponto no mapa. Se a permissão for negada, orienta o usuário a marcar o ponto manualmente. |

## Fluxo Alternativo IV - Local fora de Ceará-Mirim
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Envia a denúncia com ponto fora do município. | |
| | 5.2 - Impede o envio e informa que o local deve estar em Ceará-Mirim. Retorna ao passo 3. |


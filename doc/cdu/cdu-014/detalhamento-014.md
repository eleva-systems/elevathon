# CDU014. Denúncia via WhatsApp/Telegram

- **Ator principal**: Usuário
- **Atores secundários**: Bot
- **Resumo**: Permite ao usuário registrar uma denúncia conversando com o bot do Telegram (canal implementado; WhatsApp previsto), que envia os dados ao sistema pelo mesmo serviço de denúncias do site.
- **Pré-condição**: O usuário possui Telegram. O bot está disponível.
- **Pós-Condição**: Denúncia registrada com status Recebida, canal Telegram, e protocolo devolvido ao usuário pelo chat.

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Abre a conversa com o bot e envia /start ou /denunciar. | |
| | 2 - O bot informa que a denúncia é anônima e mostra as categorias em botões. |
| 3 - Escolhe a categoria. | |
| | 4 - O bot pede a descrição. |
| 5 - Envia a descrição. | |
| | 6 - O bot pede a localização (opcional), com botão de envio da localização do Telegram e opção Pular. |
| 7 - Envia a localização. | |
| | 8 - O bot pede uma foto (opcional), com opção Pular. |
| 9 - Envia a foto ou pula. | |
| | 10 - O sistema valida, gera o protocolo (DEN-AAAA-NNNN) e registra a denúncia com status Recebida. |
| | 11 - O bot informa o protocolo e como acompanhar com /status. |

## Fluxo Alternativo I - Dados inválidos
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 7.1 - Envia uma localização fora da Bacia do Rio Ceará-Mirim. | |
| | 7.2 - O bot informa o problema e pede outra localização ou Pular. Retorna ao passo 7. |

## Fluxo Alternativo II - Sem localização
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 7.1 - Toca em Pular. | |
| | 7.2 - O bot pede o trecho ou ponto de referência em texto (obrigatório). |
| 7.3 - Informa o local. | |
| | 7.4 - Segue para o passo 8. |

## Fluxo Alternativo III - Bot indisponível
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1.1 - Envia a mensagem e não recebe resposta. | |
| | 1.2 - O site mantém o formulário de denúncia via site (CDU013). |

## Fluxo Alternativo IV - Desistência
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Envia /cancelar ou abandona a conversa. | |
| | 3.2 - O bot encerra o atendimento sem registrar a denúncia. |

## Fluxo Alternativo V - Acompanhamento
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1.1 - Envia /status seguido do protocolo. | |
| | 1.2 - O bot responde categoria, situação e data da última atualização, sem dados pessoais. |

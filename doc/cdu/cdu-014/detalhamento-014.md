# CDU014. Denúncia via WhatsApp/Telegram

- **Ator principal**: Usuário
- **Atores secundários**: Bot
- **Resumo**: Permite ao usuário registrar uma denúncia conversando com o bot do WhatsApp, que envia os dados ao sistema.
- **Pré-condição**: O usuário possui WhatsApp. O bot está disponível.
- **Pós-Condição**: Denúncia registrada com status Pendente e protocolo devolvido ao usuário pelo chat.

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Acessa a aba Denúncias e clica no botão ou lê o QR code do WhatsApp. | |
| | 2 - Abre a conversa com o número do bot. |
| 3 - Envia a mensagem inicial ao bot. | |
| | 4 - O bot solicita categoria, foto, localização, data e hora e descrição. |
| 5 - Responde às perguntas do bot. | |
| | 6 - O bot envia os dados ao sistema. |
| | 7 - O sistema valida, gera o protocolo, registra a denúncia com status Pendente e retorna o protocolo ao bot. |
| | 8 - O bot informa o protocolo ao usuário pelo chat. |

## Fluxo Alternativo I - Dados inválidos
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Responde com dado inválido (ex.: localização fora de Ceará-Mirim). | |
| | 5.2 - O bot informa o problema e solicita novamente a informação. Retorna ao passo 5. |

## Fluxo Alternativo II - Bot indisponível
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Envia a mensagem e não recebe resposta. | |
| | 3.2 - O site mantém o aviso sugerindo o uso do formulário de denúncia via site (CDU013). |

## Fluxo Alternativo III - Desistência
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Envia "cancelar" ou abandona a conversa. | |
| | 5.2 - O bot encerra o atendimento sem registrar a denúncia. |

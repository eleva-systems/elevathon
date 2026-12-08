# CDU012. Efetuar denúncia

- **Ator principal**: Usuário
- **Atores secundários**: Bot (apenas quando o canal escolhido é o WhatsApp)
- **Resumo**: Caso de uso geral que permite ao usuário registrar uma denúncia ambiental escolhendo o canal: site (CDU013) ou WhatsApp (CDU014). É especializado por esses dois casos de uso.
- **Pré-condição**: Nenhuma (não exige cadastro).
- **Pós-Condição**: Denúncia registrada com status Pendente e número de protocolo informado ao usuário.

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Acessa a aba Denúncias. | |
| | 2 - Exibe a seção de conscientização (benefícios de denunciar), o botão "Nova denúncia", o aviso sobre a denúncia via WhatsApp (botão e QR code) e o feed de denúncias. |
| 3 - Clica em "Nova denúncia" para denunciar pelo site. | |
| | 4 - Direciona ao formulário e executa o CDU013 (Denúncia via site). |
| | 5 - Ao final, exibe o protocolo da denúncia registrada. |

## Fluxo Alternativo I - Denunciar via WhatsApp
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Clica no botão do WhatsApp ou lê o QR code. | |
| | 3.2 - Abre a conversa com o bot e executa o CDU014 (Denúncia via WhatsApp). |
| | 3.3 - Ao final, o protocolo é informado ao usuário pelo chat. |

## Fluxo Alternativo II - Desistir da denúncia
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Sai da tela sem concluir nenhum dos canais. | |
| | 3.2 - Nenhuma denúncia é registrada e o feed permanece inalterado. |


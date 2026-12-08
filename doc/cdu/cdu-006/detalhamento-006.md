# CDU006. Autenticar-se no sistema

- **Ator principal**: Técnico
- **Atores secundários**: Administrador
- **Resumo**: Permite que técnicos e administradores acessem as funções restritas do sistema por meio de e-mail e senha.
- **Pré-condição**: O ator possui conta ativa.
- **Pós-Condição**: Sessão iniciada e funções do perfil liberadas (Área Administrativa apenas para o administrador).

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Acessa a tela de login. | |
| | 2 - Exibe o formulário de e-mail e senha. |
| 3 - Informa e-mail e senha e clica em "Entrar". | |
| | 4 - Valida as credenciais, identifica o perfil, cria a sessão e redireciona ao Dashboard com as funções do perfil habilitadas. |

## Fluxo Alternativo I - Credenciais inválidas
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Informa e-mail ou senha incorretos. | |
| | 3.2 - Exibe mensagem genérica de credenciais inválidas (sem indicar qual campo errou). Retorna ao passo 2. |

## Fluxo Alternativo II - Conta inativa
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 3.1 - Informa credenciais de conta inativa. | |
| | 3.2 - Nega o acesso e informa que a conta está inativa. Retorna ao passo 2. |

## Fluxo Alternativo III - Sessão expirada
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1.1 - Tenta acessar uma função restrita com a sessão expirada. | |
| | 1.2 - Encerra a sessão e redireciona ao login (passo 2). |


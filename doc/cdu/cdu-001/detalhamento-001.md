# CDU001. Cadastrar operador

- **Ator principal**: Administrador
- **Atores secundários**: -
- **Resumo**: Permite ao administrador criar uma nova conta de operador (técnico) para acessar as funções restritas do sistema.
- **Pré-condição**: O administrador está autenticado (CDU006).
- **Pós-Condição**: Uma nova conta de operador, com status ativo, é registrada e exibida na lista de operadores.

## Fluxo Principal
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 1 - Acessa a Área Administrativa. | |
| | 2 - Exibe a lista de operadores (CPF, e-mail e status). |
| 3 - Clica em "Cadastrar operador". | |
| | 4 - Exibe o formulário de cadastro (CPF, e-mail e senha). |
| 5 - Preenche os campos e clica em "Salvar". | |
| | 6 - Valida os dados, cria a conta ativa (senha armazenada com hash), exibe mensagem de sucesso e atualiza a lista. |

## Fluxo Alternativo I - Dados inválidos
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Envia o formulário com CPF inválido, e-mail mal formado ou senha fraca. | |
| | 5.2 - Destaca os campos inválidos com a mensagem de erro e não salva. Retorna ao passo 5. |

## Fluxo Alternativo II - CPF ou e-mail já cadastrado
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Envia o formulário com CPF ou e-mail já existente. | |
| | 5.2 - Informa que o CPF ou e-mail já está cadastrado e não salva. Retorna ao passo 5. |

## Fluxo Alternativo III - Cancelar cadastro
| Ações do ator | Ações do sistema |
| :-----------------: | :-----------------: |
| 5.1 - Clica em "Cancelar". | |
| | 5.2 - Fecha o formulário sem salvar e retorna ao passo 2. |


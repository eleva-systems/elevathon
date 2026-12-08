# Decisões Técnicas

Este arquivo registra decisões técnicas importantes do projeto e o contexto em que foram tomadas. Ele deve ser atualizado sempre que uma decisão relevante for adotada, alterada ou substituída.

As decisões abaixo estão em ordem cronológica. Utilize o modelo para novos registros.

## Modelo de registro

```markdown
## [Título da decisão]

- **Data:** DD/MM/AAAA
- **Status:** proposta | aceita | substituída

### Contexto

Descreva a situação, o problema ou a necessidade que motivou a decisão.

### Decisão

Descreva objetivamente a decisão adotada.

### Justificativa

Explique por que esta decisão foi escolhida em relação às alternativas consideradas.

### Consequências

Liste os impactos positivos e negativos, trade-offs e mudanças necessárias decorrentes da decisão.
```

## Uso de `venv` e `requirements.txt`

- **Data:** 05/12/2026
- **Status:** aceita

### Contexto

O projeto usará Django, mas a versão, as dependências e o banco de dados ainda não foram definidos. A equipe precisa de um ambiente reproduzível e simples para o hackathon, sem introduzir ferramentas adicionais de gerenciamento de dependências.

### Decisão

Criar o ambiente virtual com `venv` e instalar dependências com `pip`. As dependências de produção ficam em `requirements.txt` e as de desenvolvimento em `requirements-dev.txt`.

### Justificativa

É o fluxo nativo do Python, conhecido pela equipe e suficiente para o escopo do hackathon. Não adiciona complexidade operacional nem exige ferramentas externas.

### Consequências

- O ambiente precisa ser criado e ativado manualmente.
- As dependências devem ser mantidas e fixadas quando o desenvolvimento começar.
- A versão do Django e o banco de dados continuam em aberto e exigem decisão registrada antes da implementação.

## Ferramental de qualidade: Ruff e pytest

- **Data:** 05/12/2026
- **Status:** aceita

### Contexto

A equipe usará agentes de IA para desenvolver o código, o que aumenta a necessidade de verificações objetivas de estilo, formatação e comportamento.

### Decisão

Adotar Ruff para lint e formatação e pytest, com pytest-django, para testes automatizados. As configurações ficam em `pyproject.toml`.

### Justificativa

São ferramentas rápidas e amplamente utilizadas no ecossistema Python, com configuração centralizada e comandos simples de executar localmente e por agentes.

### Consequências

- As dependências de desenvolvimento precisam ser instaladas a partir de `requirements-dev.txt`.
- O `DJANGO_SETTINGS_MODULE` deve ser definido em `pyproject.toml` quando o projeto Django for criado.
- Regras de lint só devem ser alteradas com justificativa.

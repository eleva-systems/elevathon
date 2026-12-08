---
name: testar-django
description: Cria e revisa testes Django com pytest e pytest-django para Services, Views, permissões e validações. Use ao adicionar, corrigir ou revisar testes; não use para implementar regras de negócio novas.
---

# Testes Django

Siga o `AGENTS.md` e a documentação relevante em `doc/`. Teste o comportamento documentado; não invente regras para fazer o teste passar.

## 1. Contexto

- Leia a issue, a regra de negócio em `doc/` e o código testado.
- Verifique a configuração em `pyproject.toml` e o `DJANGO_SETTINGS_MODULE`.
- Siga os padrões e o `conftest.py` já existentes.

## 2. O que testar

- **Services:** regra de negócio, cálculos, transações, casos de sucesso, falha e validações.
- **Views:** status HTTP, template, redirecionamento, formulários, autenticação e autorização.
- **Models:** apenas comportamento próprio simples; não teste o ORM do Django.
- **Permissões:** usuário anônimo, sem permissão, com permissão e acesso a objeto de outro usuário.

## 3. Como testar

- Use `pytest` e `pytest-django` com `@pytest.mark.django_db` quando houver banco.
- Prefira o `client` do Django para Views e instâncias reais para Services.
- Use fixtures para dados repetidos; não adicione `factory_boy` ou outra dependência sem decisão registrada.
- Mocke apenas fronteiras externas (e-mail, HTTP, pagamento). Não mocke o ORM nem a regra que está sendo testada.
- Mantenha cada teste independente e determinístico; não dependa de ordem, horário ou rede.
- Use nomes que descrevam o comportamento esperado.

## 4. Verificar

```bash
pytest
pytest caminho/para/teste.py::test_nome
ruff check .
ruff format --check .
```

## 5. Resposta

Informe os testes criados ou alterados, o comando executado e o resultado. Se algum teste não puder rodar, explique o motivo. Não remova nem desabilite testes para fazer a suíte passar.

---
name: revisar-codigo
description: Revisa alterações do projeto com foco em arquitetura View → Service → Model, regras de negócio, segurança, testes e documentação. Use ao revisar um diff, um Pull Request ou antes de concluir uma tarefa; não use para implementar a funcionalidade revisada.
---

# Revisão de código

Siga o `AGENTS.md` e a documentação relevante em `doc/`. Revise o diff real; não aprove por suposição.

## 1. Contexto

- Leia a issue, o diff e os documentos de `doc/` que explicam o comportamento esperado.
- Confirme o escopo: a alteração resolve o objetivo sem mudanças não relacionadas?
- Se faltar requisito documentado, aponte como bloqueio; não invente a regra.

## 2. Arquitetura

- View: recebe HTTP, valida entrada, delega regra de negócio e retorna resposta. Não concentra regra de negócio.
- Service: concentra regra de negócio e não depende de `request`, template ou resposta HTTP.
- Model: representa entidades, relacionamentos e comportamento simples. Não concentra fluxo complexo.
- Verifique se não foram criadas camadas, abstrações ou Services sem necessidade real.
- Verifique duplicação de regra de negócio e se o Service é reutilizável quando necessário.

## 3. Segurança

- Autenticação e autorização verificadas no servidor, inclusive por objeto.
- Entradas validadas no servidor; não confie apenas no cliente.
- CSRF, escape de templates e ORM usados corretamente.
- Sem segredos, tokens ou dados sensíveis em código, logs, URLs ou mensagens de erro.
- Permissões e consultas não permitem acesso a dados de outro usuário.

## 4. Testes

- Services: sucesso, falha e validações relevantes.
- Views: fluxo, permissões e respostas HTTP.
- Testes determinísticos, isolados e sem dependência de serviços externos.
- Nenhum teste removido ou desabilitado para fazer a alteração passar.

## 5. Qualidade e documentação

- Código simples, legível e sem generalizações desnecessárias.
- `ruff check .` e `ruff format --check .` sem erros, quando aplicável.
- `pytest` executado, quando aplicável.
- `doc/` atualizado se o comportamento mudou.
- `DECISIONS.md` atualizado se houve decisão estrutural.
- `AGENTS.md` atualizado se a alteração afetou instruções ou convenções.

## 6. Resposta

Classifique os achados por severidade:

- **Bloqueador:** corrige antes de integrar.
- **Alto:** risco relevante de segurança, dados ou regra de negócio.
- **Médio:** problema de manutenção, teste ou clareza.
- **Baixo:** melhoria opcional.

Para cada achado, informe `arquivo:linha`, o problema, o impacto e a correção sugerida. Se não houver achados, diga isso explicitamente e informe o que não foi possível verificar. Não reescreva o código sem pedido.

---
name: seguranca-django
description: Aplica uma checklist de segurança em funcionalidades Django, cobrindo autenticação, autorização, CSRF, validação de entradas, ORM, segredos e exposição de dados. Use ao implementar ou revisar operações sensíveis; não substitui revisão humana.
---

# Segurança em Django

Siga o `AGENTS.md` e a documentação relevante em `doc/`. Segurança é verificada no servidor, não apenas na interface.

## 1. Autenticação e autorização

- Views privadas exigem autenticação com os mecanismos nativos do Django.
- Verifique permissão no servidor, inclusive por objeto.
- Não confie em IDs enviados pelo cliente; limite a consulta ao usuário ou escopo autorizado.
- Prefira `LoginRequiredMixin`, `PermissionRequiredMixin` e `UserPassesTestMixin` a verificações duplicadas.
- Negue por padrão; libere apenas o necessário.

## 2. Entradas e saída

- Valide tipo, tamanho, formato e obrigatoriedade no servidor.
- Use formulários ou validações do Django antes de gravar.
- Mantenha o autoescape de templates; use `safe`/`mark_safe` apenas com conteúdo confiável.
- Não coloque dados sensíveis em URLs, logs ou mensagens de erro.

## 3. CSRF, sessão e cookies

- Mantenha o middleware CSRF e o token nos formulários.
- Não use GET para operações que alteram estado.
- Não desative proteções de segurança para “fazer funcionar”.
- Em produção, use cookies seguros e configurações adequadas; registre decisões de settings.

## 4. ORM e banco

- Use o ORM; SQL manual só com justificativa concreta e parâmetros seguros.
- Evite `raw`, `extra` e concatenação de entrada em SQL.
- Verifique se consultas e permissões não expõem dados de outro usuário.

## 5. Segredos e dependências

- Segredos vêm de variáveis de ambiente; nunca versione `.env`.
- Não exponha segredos em logs, exceções ou respostas.
- Não adicione dependências sem necessidade e sem registrar a decisão.

## 6. Resposta

Liste os achados por severidade (bloqueador, alto, médio, baixo), com `arquivo:linha`, cenário de risco e correção sugerida. Se não houver achados, informe os riscos residuais e o que não foi verificado. Não altere configurações de segurança sem decisão registrada.

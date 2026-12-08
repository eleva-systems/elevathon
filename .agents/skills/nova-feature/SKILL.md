---
name: nova-feature
description: Implementa uma funcionalidade Django de ponta a ponta seguindo o fluxo View → Service → Model, com testes e documentação. Use ao criar ou alterar uma feature do projeto; não use para tarefas triviais de configuração ou correções pontuais sem regra de negócio.
---

# Nova funcionalidade

Siga o `AGENTS.md` e a documentação relevante em `doc/`. Se os requisitos não estiverem documentados, pare e peça esclarecimento; não invente regras de negócio.

## 1. Entender

- Leia a issue, os documentos de domínio, casos de uso e banco de dados aplicáveis em `doc/`.
- Liste o comportamento esperado, as entradas, as saídas e os critérios de aceite.
- Identifique entidades, relacionamentos, permissões e validações.
- Registre decisões estruturais em `DECISIONS.md` antes ou junto da implementação.

## 2. Planejar

- Defina o que muda em Model, Service, View, formulário, URL e template.
- Identifique quais regras de negócio pertencem ao Service.
- Evite criar camadas, abstrações ou Services para operações triviais.
- Apresente o plano antes de editar em tarefas não triviais.

## 3. Implementar

Ordem sugerida, ajustando ao escopo real:

1. Model e migration, quando houver mudança de dados.
2. Service com a regra de negócio, usando `transaction.atomic` quando alterar múltiplos registros.
3. Formulário ou validação de entrada.
4. View coordenando HTTP e delegando ao Service.
5. URL e template, quando aplicável.
6. Permissões no servidor, preferindo os mecanismos nativos do Django.

## 4. Testar

- Services: casos de sucesso, falha e validações relevantes.
- Views: fluxos, permissões e respostas HTTP.
- Mantenha os testes determinísticos e isolados.

## 5. Verificar

Execute, quando o ambiente estiver configurado:

```bash
ruff check .
ruff format --check .
pytest
```

## 6. Documentar e entregar

- Atualize `doc/` quando o comportamento do sistema mudar.
- Registre decisões relevantes em `DECISIONS.md`.
- Atualize `AGENTS.md` na mesma tarefa se a alteração afetar instruções, arquitetura ou convenções.
- Informe os arquivos alterados, os testes executados e o que não foi possível verificar.

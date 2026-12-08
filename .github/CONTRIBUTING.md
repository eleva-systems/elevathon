# Guia de Contribuição

Este guia define o fluxo de contribuição do projeto. As regras técnicas completas estão no [`AGENTS.md`](../AGENTS.md) e devem ser seguidas por pessoas e agentes de IA.

## 1. Padrão de branches

- Crie branches a partir de `main`.
- Use o padrão `<numero-da-issue>-<nome-projeto>-<nome-pessoa>`.
- Exemplos: `12-elevathon-gustavo`, `13-elevathon-felipe`.
- Mantenha a branch focada em uma única tarefa.

## 2. Convenção de commits

Use mensagens curtas e claras no padrão:

```text
tipo: descrição no imperativo
```

Tipos comuns:

- `feat:` nova funcionalidade
- `fix:` correção de defeito
- `docs:` documentação
- `test:` testes
- `refactor:` refatoração sem mudança de comportamento
- `chore:` tarefas de manutenção e configuração

Exemplos:

```text
feat: adiciona cadastro de usuário
fix: corrige validação de e-mail duplicado
docs: atualiza modelo de domínio
```

Prefira commits pequenos e com uma alteração coerente. Não versione segredos, arquivos gerados ou dependências locais.

## 3. Fluxo de Pull Requests

1. Escolha ou crie uma issue para a tarefa.
2. Atualize a `main` local e crie a branch de trabalho.
3. Implemente a alteração com testes e documentação quando aplicável.
4. Execute as verificações antes de abrir o Pull Request (quando o ambiente estiver configurado): `ruff check .`, `ruff format --check .` e `pytest`.
5. Abra o Pull Request para `main` usando o modelo em `.github/pull_request_template.md`.
6. Marque o Pull Request como rascunho (*draft*) enquanto estiver em andamento.
7. Solicite revisão de pelo menos um integrante da equipe.
8. Corrija os pontos levantados e marque o Pull Request como pronto quando concluído.
9. Após aprovação, integre a branch à `main`.

## 4. Revisão de código

Ao revisar, verifique:

- Corretude da implementação e aderência ao objetivo da issue.
- Respeito à arquitetura **View → Service → Model**.
- Simplicidade, legibilidade e ausência de abstrações desnecessárias.
- Formatação e lint consistentes com o `.editorconfig` e o `ruff`.
- Segurança: validação de entrada, autenticação, autorização e ausência de segredos.
- Presença e qualidade dos testes relevantes.
- Atualização da documentação e do `DECISIONS.md` quando necessário.
- Atualização do `AGENTS.md` quando a alteração afetar instruções ou convenções.

Reviews devem ser objetivos, respeitosos e focados em melhorar a entrega.

## 5. Responsabilidades dos integrantes

- **Autor da tarefa:** implementar, testar, documentar e responder aos comentários da revisão.
- **Revisor:** avaliar o Pull Request em tempo razoável durante o hackathon e registrar comentários acionáveis.
- **Equipe:** manter a `main` estável, preservar a documentação em `doc/` e registrar decisões técnicas relevantes.
- **Todos:** seguir o `AGENTS.md`, evitar alterações fora do escopo da tarefa e não integrar código sem revisão.

## 6. Orientações para agentes de IA

- Leia o [`AGENTS.md`](../AGENTS.md) e os documentos relevantes de `doc/` antes de trabalhar.
- Não crie commits, branches ou Pull Requests sem solicitação explícita.
- Não altere `README.md` nem o diretório `doc/` sem solicitação explícita.
- Não invente requisitos, temática ou decisões de projeto.
- Revise criticamente todo código gerado; a responsabilidade final pela contribuição é humana.
- Não versione segredos nem desative proteções de segurança.
- Atualize o `AGENTS.md` na mesma tarefa quando a alteração afetar instruções, arquitetura, convenções, tecnologias ou processos.
- Mantenha as instruções específicas de cada agente consistentes com o `AGENTS.md`.

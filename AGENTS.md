# AGENTS.md — Instruções para Agentes de IA

## 1. Contexto do projeto

Este repositório pertence a um projeto que será desenvolvido durante um hackathon. A temática ainda não está definida.

- A aplicação futura será web, monolítica, desenvolvida em **Python com Django**.
- Quando o desenvolvimento começar, a documentação técnica e funcional estará em `doc/`.
- `doc/` é a fonte de verdade sobre domínio, requisitos, banco de dados, casos de uso, protótipos e decisões de projeto.
- Este arquivo (`AGENTS.md`) é a fonte principal das instruções para qualquer agente de IA.
- Arquivos específicos de agentes (`.claude/CLAUDE.md` para o Claude Code; `.agents/GEMINI.md` para o Google Antigravity) devem ser consistentes com este documento e nunca contradizê-lo.
- Skills e regras específicas de ferramentas (`.agents/skills/*/SKILL.md` e `.agents/rules/*.md`) também devem ser consistentes com este documento.

Antes de implementar qualquer tarefa, leia este arquivo e os documentos relevantes de `doc/`.

## 2. Escopo atual

O projeto ainda não possui aplicação Django implementada. Não crie código de aplicação, apps, models, views, forms, URLs, migrations ou services sem uma solicitação explícita e sem consultar a documentação do projeto.

## 3. Arquitetura

A arquitetura será um **monolito Django** com responsabilidades bem definidas e o seguinte fluxo padrão para operações com regras de negócio:

```text
View → Service → Model
```

A estrutura concreta das apps será definida quando o domínio for conhecido. Não crie camadas, pastas ou abstrações genéricas antes da necessidade real.

### Views

As Views devem:

- Receber e processar requisições HTTP.
- Coordenar o fluxo da requisição.
- Validar dados de entrada relacionados ao HTTP.
- Delegar regras de negócio à camada de Services.
- Retornar respostas HTTP apropriadas.

As Views **não** devem concentrar regras de negócio.

### Services

A camada de Services deve:

- Centralizar as regras de negócio.
- Intermediar operações entre Views e Models.
- Ser organizada por responsabilidade de domínio.
- Evitar duplicação de regras de negócio.
- Existir quando houver uma operação ou regra de negócio que justifique sua criação.

A camada de Services **não** deve:

- Ser criada indiscriminadamente para operações triviais sem lógica de negócio.
- Virar uma camada genérica e excessivamente abstrata.
- Depender de detalhes de HTTP (request, response, templates).
- Duplicar validações que já pertencem ao Django ou aos Models.

### Models

Os Models devem:

- Representar as entidades e estruturas de dados do domínio.
- Definir relacionamentos.
- Manter comportamentos diretamente ligados às entidades.
- Usar o ORM do Django de forma apropriada.

Os Models **não** devem concentrar fluxos de negócio complexos.

## 4. Princípios SOLID (pragmáticos)

- **SRP:** cada classe ou módulo deve ter uma responsabilidade bem definida.
- **OCP:** favorecer extensão sem modificações desnecessárias em comportamentos existentes.
- **LSP:** subclasses devem respeitar os contratos das classes base.
- **ISP:** evitar abstrações e interfaces excessivamente amplas.
- **DIP:** reduzir acoplamento entre componentes de alto nível e implementações concretas quando houver benefício real.

Não aplique SOLID de forma dogmática. Evite abstrações, interfaces e padrões de projeto sem justificativa concreta para a complexidade real do sistema.

## 5. Organização e qualidade do código

- Priorize código simples, explícito e legível.
- Evite abstrações, generalizações e padrões de projeto desnecessários.
- Não crie módulos ou classes apenas para “organizar” visualmente o projeto.
- Evite ternários complexos e expressões difíceis de ler.
- Evite duplicação de lógica; extraia apenas quando houver reuso ou regra real.
- Mantenha nomes claros e coerentes com o domínio documentado.
- Siga as convenções nativas do Django e do Python do projeto.
- Não introduza dependências, bibliotecas ou tecnologias sem necessidade e sem registrar a decisão.
- Siga o `.editorconfig` para indentação, charset e fim de linha.
- Use `ruff` para lint e formatação e `pytest` para testes; as configurações ficam em `pyproject.toml`. Não desative regras sem justificativa.

## 6. Orientações para Django

- Utilize os recursos nativos do Django antes de criar soluções próprias: autenticação, permissões, formulários, ORM, admin, mensagens e templates.
- Use o ORM para acesso a dados. SQL manual só deve ser usado quando houver justificativa concreta.
- Valide entradas no servidor; não confie apenas em validação do cliente.
- Migrations devem ser geradas e versionadas junto com a alteração que as originou.
- Configurações sensíveis devem vir de variáveis de ambiente; nunca versione segredos.
- Não altere o comportamento padrão de segurança do Django para “fazer funcionar”.
- Quando uma decisão estrutural for necessária (por exemplo, modelo de usuário customizado), registre-a em `DECISIONS.md` antes ou junto da implementação.
- Use `venv` para o ambiente virtual e declare dependências em `requirements.txt` (produção) e `requirements-dev.txt` (desenvolvimento).
- Não fixe a versão do Django nem escolha banco de dados sem que a decisão esteja registrada em `DECISIONS.md`.

## 7. Camada de Services

- Coloque em Services as regras de negócio, cálculos, integrações e operações que envolvam mais de um passo ou mais de uma entidade.
- Use Services para operações que precisam ser reutilizadas por Views, comandos, APIs ou tarefas assíncronas.
- Mantenha Services independentes de HTTP.
- Use transações (`transaction.atomic`) quando uma operação alterar múltiplos registros e precisar ser consistente.
- Não crie Services para leitura/escrita trivial que o ORM ou o Model já resolvem com clareza.
- Não faça Views chamarem Models diretamente para regras de negócio; use o Service correspondente.
- Não faça Services acessarem `request`, templates ou detalhes de apresentação.

## 8. Mixins e permissões

O uso de Mixins para permissões é **opcional** e deve ser avaliado caso a caso.

- Prefira os mecanismos nativos do Django (`LoginRequiredMixin`, `PermissionRequiredMixin`, `UserPassesTestMixin` e o sistema de permissões).
- Use Mixins para reutilizar verificações de acesso entre Views quando houver repetição real.
- Não duplique verificações de permissão.
- Mixins não substituem regras de negócio; permissões de acesso e regras de domínio são responsabilidades diferentes.
- Evite hierarquias complexas de herança.
- Toda permissão deve ser verificada no servidor, nunca apenas na interface.

## 9. Segurança

- Nunca versione segredos, chaves, senhas, tokens ou arquivos `.env`.
- Valide e sanitize entradas no servidor.
- Mantenha proteção CSRF, escape de templates e uso seguro do ORM.
- Verifique autenticação e autorização em toda operação sensível.
- Não exponha dados sensíveis em logs, mensagens de erro ou respostas.
- Não desative proteções de segurança para contornar erros.
- Revise dependências e não adicione bibliotecas sem necessidade.

## 10. Testes e verificação

- Teste regras de negócio na camada de Services.
- Teste fluxos e permissões nas Views.
- Cubra casos de sucesso, falha e validações relevantes.
- Mantenha testes determinísticos, isolados e independentes de serviços externos; use mocks apenas nas fronteiras.
- Não remova ou desabilite testes para fazer uma alteração passar.
- Execute as verificações antes de abrir um Pull Request:
  - `ruff check .`
  - `ruff format --check .`
  - `pytest`
- Prepare o ambiente com `python -m venv .venv`, ative-o e instale as dependências de `requirements.txt` e `requirements-dev.txt`.
- Ao criar o projeto Django, defina `DJANGO_SETTINGS_MODULE` em `pyproject.toml` para que o `pytest-django` encontre as configurações.
- Mantenha os comandos reais atualizados neste arquivo quando o ambiente mudar.

## 11. Git

- Crie branches a partir de `main` no padrão `<numero-da-issue>-<descricao-curta>`.
- Faça commits pequenos, com mensagens claras no padrão `tipo: descrição` (por exemplo, `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`).
- Não versione arquivos gerados, segredos ou artefatos locais.
- Não faça force push em `main`.
- Abra Pull Request antes de integrar alterações em `main`.
- Agentes de IA não devem criar commits, branches nem Pull Requests sem solicitação explícita.
- Siga o fluxo descrito em `.github/CONTRIBUTING.md`.

## 12. Documentação

- Consulte `doc/` antes de implementar funcionalidades.
- Mantenha a documentação técnica e funcional atualizada quando o comportamento do sistema mudar.
- Não preencha documentos com informações fictícias.
- Registre decisões técnicas relevantes em `DECISIONS.md` usando o modelo existente.
- Não reorganize, crie ou exclua arquivos em `doc/` sem solicitação explícita.
- Não altere o `README.md` sem solicitação explícita.

### Skills e customizações

- Skills compartilhadas ficam em `.agents/skills/<nome>/SKILL.md` e são descobertas pelo OpenCode e pelo Antigravity.
- O Claude Code lê `.claude/skills/`; mantenha `.claude/skills` como link simbólico para `../.agents/skills` para evitar duplicação.
- Skills descrevem procedimentos carregados sob demanda; regras permanentes continuam neste arquivo.
- Skills de terceiros devem manter o crédito e a licença original.
- Não crie skills para duplicar instruções que já estão neste arquivo.
- A skill `llm-council` grava os relatórios de conselho em `doc/conselhos/AAAA-MM-DD-<slug>/` (`relatorio.html` e `transcricao.md`). Esses arquivos são registros de análise, não documentação oficial do produto.

## 13. Atualização contínua deste arquivo (obrigatória)

Atualize o `AGENTS.md` na **mesma tarefa** sempre que uma alteração:

- Modificar a arquitetura.
- Introduzir uma nova convenção.
- Alterar tecnologias principais.
- Modificar procedimentos de execução ou testes.
- Alterar regras de organização do código.
- Tornar instruções existentes obsoletas.
- Introduzir novos padrões de desenvolvimento.

A atualização deve refletir o estado real do projeto. Mudanças triviais que não afetam as instruções não exigem atualização.

Mantenha também `.claude/CLAUDE.md` e as customizações em `.agents/` consistentes com este arquivo. Nenhum arquivo específico de agente pode contradizer as instruções gerais.

## 14. Checklist antes de concluir uma tarefa

- [ ] Li o `AGENTS.md` e a documentação relevante em `doc/`.
- [ ] A alteração respeita o fluxo View → Service → Model.
- [ ] Não introduzi abstrações ou dependências desnecessárias.
- [ ] Validei segurança, permissões e entradas.
- [ ] Adicionei ou atualizei testes quando aplicável.
- [ ] Executei lint, formatação e testes aplicáveis.
- [ ] Atualizei a documentação e/ou `DECISIONS.md` quando necessário.
- [ ] Atualizei o `AGENTS.md` se a alteração afetou instruções.
- [ ] Não versionei segredos nem arquivos gerados.

# AGENTS.md — Instruções para Agentes de IA

## 1. Contexto do projeto

Este repositório pertence à plataforma **ÁguaClara CM** (nome provisório centralizado em `apps/core/constants.py`), voltada ao monitoramento da qualidade da água da Bacia Hidrográfica do Rio Ceará-Mirim (RN), em apoio ao CBH-CM.

- A aplicação backend é um monolito em **Python com Django 5.2 LTS + Django REST Framework + SQLite**, consumido pela SPA frontend em **React + TypeScript + Vite + Tailwind CSS** localizada em `frontend/`.
- A documentação técnica e funcional está em `doc/`.
- `doc/` é a fonte de verdade sobre domínio, requisitos, banco de dados, casos de uso, protótipos e decisões de projeto.
- Este arquivo (`AGENTS.md`) é a fonte principal das instruções para qualquer agente de IA.
- Arquivos específicos de agentes (`.claude/CLAUDE.md` para o Claude Code; `.agents/GEMINI.md` para o Google Antigravity) devem ser consistentes com este documento e nunca contradizê-lo.
- Skills e regras específicas de ferramentas (`.agents/skills/*/SKILL.md` e `.agents/rules/*.md`) também devem ser consistentes com este documento.

Antes de implementar qualquer tarefa, leia este arquivo e os documentos relevantes de `doc/`.

## 2. Escopo atual

O desenvolvimento segue etapas incrementais: **backend** (models → services → views/API) → **frontend React** → **bot**. As três etapas existem; o bot do Telegram (`apps/bot`) e o traçado do rio em GeoJSON estático já têm decisão registrada. Não adicione bibliotecas nem funcionalidades fora da etapa solicitada (ex.: `shapely`, PDF, CORS, JWT, outro canal de bot) sem decisão registrada em `DECISIONS.md`.

## 3. Arquitetura

A arquitetura é um **monolito Django + DRF** organizado em `config/` e `apps/`, com fluxo padrão para operações com regras de negócio:

```text
View (DRF + Serializer) → Service → Model
```

### Apps e direção de dependências

- `config/`: configurações em `config/settings/` (`base.py` comum; `development.py`, padrão do `manage.py` e dos testes; `production.py`, usado no Render por `wsgi.py`/`asgi.py`), todas via `os.environ`, e roteamento raiz (`urls.py`, que no fim devolve o `index.html` do React para rotas fora de `api/`).
- `apps/core/`: constantes globais (`NOME_PROJETO`, limites provisórios), permissões compartilhadas (`IsTecnico`, `IsAdministrador`), validadores e managers de soft delete. **Não importa apps de domínio** (única exceção: o management command `seed_demo`).
- `apps/usuarios/`: `Operador` (`AUTH_USER_MODEL`, login por e-mail), grupos (`Administrador`, `Técnico`), autenticação por sessão e gestão de operadores.
- `apps/territorio/`: `Municipio` e `ZonaColeta`.
- `apps/coletas/`: `Coleta`, `LimiteReferencia`, `RegraUsoAgua`, cálculo de qualidade e semáforo de uso da água. **Não importa `denuncias` nem `painel`.**
- `apps/planilhas/`: importação em 2 passos (preview + confirmação atômica) e exportação `.xlsx`/`.csv`.
- `apps/denuncias/`: `Denuncia`, `HistoricoStatus`, registro anônimo canal-agnóstico, análise técnica e estatísticas públicas. Pode importar `coletas`, `territorio` e `usuarios`.
- `apps/painel/`: consultas agregadas somente leitura (sem models) para o Painel da Bacia (endpoint `dashboard`) e o mapa, incluindo série semanal acima de 45 dias e semáforo por uso (`?uso=`). Pode importar `coletas`, `denuncias` e `territorio`.
- `apps/bot/`: bot do Telegram (token em `TELEGRAM_BOT_TOKEN`; em desenvolvimento por polling com `python manage.py bot_telegram`, em produção por webhook em `POST /api/v1/bot/webhook/`, registrado por `python manage.py bot_webhook`). Handlers só conduzem a conversa; o registro usa `registrar_denuncia` com `canal=TELEGRAM`. Pode importar `denuncias`, `territorio` e `core`. Nunca persiste nem registra em log identificadores do Telegram.

Cada app com lógica organiza seus módulos em pacotes `services/` e `views/`, além de `models.py`, `serializers.py`, `urls.py` e `tests/`.

### Frontend (`frontend/`)

A interface web é uma SPA em **React 19 + TypeScript + Vite + Tailwind CSS v4** (`react-router-dom`, Leaflet, Recharts, Radix Dialog, Sonner) organizada em:

- `frontend/src/types/api.ts`: contratos TypeScript espelhando exatamente `/api/v1/`.
- `frontend/src/lib/api.ts`: cliente HTTP centralizado com `credentials: "include"`, obtenção automática de cookie CSRF (`/api/v1/auth/csrf/`) e envio de `X-CSRFToken`.
- `frontend/src/contexts/AuthContext.tsx`: estado de sessão real (`/api/v1/auth/me/`, `login`, `logout`).
- `frontend/src/pages/` e `frontend/src/components/`: telas (`DashboardPage` — exibida como "Painel da Bacia — Rio Ceará-Mirim"; na interface nunca usar o termo "Dashboard" —, `MapPage`, `ComplaintsPage`, `LoginPage`, `AdminPage`) e modais/componentes de domínio (`coletas`, `denuncias`, `mapa`, `painel`, `planilhas`, `common`, `layout`, `ui`).
- `frontend/public/`: identidade Águas Claras (`favicon.svg`/`.ico`/`-32x32.png` na aba e no menu, `apple-touch-icon.png`, `android-chrome-*.png`, `site.webmanifest`, `brand/emblema.svg` no login e `brand/og-banner.png` para pré-visualização de links) e `geo/rio-ceara-mirim.geojson` (traçado do rio, vértices da nascente à foz).
- Paleta: tokens `brand*` em `frontend/src/styles/index.css`, do pacote de identidade Águas Claras (`brand` `#0284C7` só para ícones/destaques; texto e botões em `brand-dark` `#0369A1`; `brand-accent` `#0F766E`; `bg-brand-gradient` céu → teal). Cores de status do semáforo e verdes de sucesso não usam os tokens de marca.
- Em desenvolvimento, `frontend/vite.config.ts` faz proxy de `/api` e `/media` para `http://127.0.0.1:8000` (sem CORS).
- Regras permanentes no frontend: nunca introduzir mocks ou dados fictícios; nunca coletar contato/PII em denúncias; nunca exibir coordenadas exatas de denúncias no mapa público; sanitizar strings antes de inserir em HTML de popups do Leaflet.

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
  - Backend: `ruff check .`, `ruff format --check .`, `pytest`
  - Bot (manual, com token de teste): `TELEGRAM_BOT_TOKEN=... python manage.py bot_telegram`. O polling apaga o webhook do mesmo bot: use um bot separado para desenvolvimento, ou rode `python manage.py bot_webhook` depois para religar a produção.
  - Produção local (opcional): `DJANGO_SETTINGS_MODULE=config.settings.production` com `SECRET_KEY`, `DATABASE_URL`, `DJANGO_ALLOWED_HOSTS=localhost` e `SECURE_SSL_REDIRECT=False`; depois `python manage.py check --deploy` e `python -m gunicorn config.asgi:application -k uvicorn.workers.UvicornWorker`.
  - Frontend (em `frontend/`, requer Node.js 20+): `npm run typecheck`, `npm run build`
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

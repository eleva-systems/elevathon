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

## Stack Backend: Django 5.2 LTS, Django REST Framework e SQLite

- **Data:** 08/12/2026
- **Status:** aceita

### Contexto

O backend da plataforma ÁguaClara CM será consumido por um frontend React em rodada posterior e precisará importar/exportar planilhas e armazenar fotos de denúncias, mantendo setup simples para o hackathon e compatibilidade com Python 3.14.

### Decisão

Adotar Django 5.2 LTS (`Django>=5.2.8,<6.0`), Django REST Framework, SQLite, `pandas`, `openpyxl` e `Pillow`. Autenticação baseada em sessão do Django + CSRF (sem JWT e sem CORS em desenvolvimento, pois o React usará proxy).

### Justificativa

Django 5.2.8+ é o LTS vigente com suporte ao Python 3.14; DRF fornece serialização, permissões e throttling nativos (`AnonRateThrottle`, `ScopedRateThrottle`); SQLite simplifica o ambiente local sem exigir servidor externo.

### Consequências

- Dependências fixadas em `requirements.txt` sem bibliotecas extras fora do escopo (sem `shapely`, GeoJSON, PDF ou bot nesta rodada).
- `DEFAULT_PERMISSION_CLASSES` configurado como `IsAuthenticated` (default deny); endpoints públicos declaram `AllowAny` explicitamente.
- Atualização (deploy): SQLite continua no desenvolvimento e nos testes; em produção o banco é PostgreSQL (ver "Deploy no Render").

## Arquitetura modular de apps e direção de dependências

- **Data:** 08/12/2026
- **Status:** aceita

### Contexto

O backend reúne gestão de operadores, território, coletas laboratoriais, planilhas, denúncias e consultas agregadas de dashboard/mapa, além do semáforo de uso da água. É preciso evitar acoplamento circular entre apps.

### Decisão

Organizar o projeto em `config/` e `apps/` com os apps `core`, `usuarios`, `territorio`, `coletas`, `planilhas`, `denuncias` e `painel` (somente leitura, sem models), cada um com pacotes `services/` e `views/`. Impor dependências unidirecionais:

- `painel` → `coletas`, `denuncias`, `territorio`
- `denuncias` → `coletas`, `territorio`, `usuarios`
- `planilhas` → `coletas`, `territorio`
- `coletas` → `territorio`, `usuarios` (nunca importa `denuncias` nem `painel`)
- `core` não importa apps de domínio (única exceção: o management command `seed_demo`)

### Justificativa

Mantém fronteiras claras de domínio, evita importações circulares e preserva `View → Service → Model` sem abstrações desnecessárias.

### Consequências

- Dashboard e mapa vivem em `apps/painel`, mantendo `apps/coletas` focado em coleta, qualidade e semáforo.
- Regras de negócio permanecem exclusivamente em `services/`, sem receber `request`.

## Custom User Model (`usuarios.Operador`) e permissões por Groups

- **Data:** 08/12/2026
- **Status:** aceita

### Contexto

Os casos de uso definem login por e-mail e senha (CDU-006), gestão de operadores com CPF e nome (CDU-001/002) e dois perfis hierárquicos (`Administrador` herda tudo de `Técnico`).

### Decisão

Definir `AUTH_USER_MODEL = "usuarios.Operador"` antes da primeira migration, com `USERNAME_FIELD = "email"`, validação nativa via `AUTH_PASSWORD_VALIDATORS`, campos `nome`, `cpf`, `is_root`, `is_excluido` e `is_demonstrativo`. Perfis implementados com Django `Group` (`Administrador` e `Técnico`), sem tabela separada para Administrador. `email` e `cpf` mantêm unicidade no banco inclusive entre contas excluídas.

### Justificativa

Utiliza os mecanismos nativos de autenticação e grupos do Django sem duplicar tabelas ou lógica de controle de acesso, respeitando o requisito de soft delete e integridade histórica.

### Consequências

- `Operador.objects` exclui registros com `is_excluido=True` por padrão; `Operador.todos_objetos` dá acesso completo para auditoria e validação de unicidade.
- Contas excluídas também têm `is_active=False` para bloquear novas sessões.

## Evoluções do modelo de domínio em relação ao diagrama

- **Data:** 08/12/2026
- **Status:** aceita

### Contexto

Durante a consolidação dos casos de uso com as decisões recentes da equipe para o backend do ÁguaClara CM, surgiram refinamentos necessários em relação ao `DiagramaDominio.png`.

### Decisão

Registrar as seguintes evoluções em relação ao diagrama original:

1. **`Coleta.status_qualidade`**: inclusão do valor `SEM_DADOS` (além de `BOM`, `ATENCAO`, `CRITICO`), para que a ausência de parâmetros nunca resulte em status conforme; status persistido e calculado exclusivamente em Service usando classe CONAMA de referência configurável (padrão Classe 2) e margem padrão de 20%.
2. **`Coleta.solidos_totais`**: correção do erro de digitação `solidot_totais` do diagrama.
3. **`Coleta.parametros_abaixo_lq`**: campo `JSONField` adicional para sinalizar parâmetros reportados abaixo do limite de quantificação (`<LQ`), mantendo o valor numérico do LQ na coluna do parâmetro.
4. **`LimiteReferencia` e `RegraUsoAgua`**: adição de `classe_conama` e substituição de `limite_atencao` por `margem_atencao_percentual` (nulo usa constante global); adição de `RegraUsoAgua` para o semáforo de uso da água (dados carregados de fixture JSON versionado, sem hardcode).
5. **`HistoricoStatus` no lugar de `ParecerTecnico`**: generaliza o parecer `0..1` do diagrama em histórico completo de transições (`RECEBIDA`, `EM_ANALISE`, `ENCAMINHADA`, `RESOLVIDA`, `ARQUIVADA`, `SEM_MELHORA`), armazenando `parecer`, `autor` e data para cálculo de tempo médio de resposta.
6. **`Denuncia`**: 6 categorias (incluindo `DEJETOS_INDUSTRIAIS_RURAIS`), protocolo em formato `CharField` (`DEN-AAAA-0001`), anonimato estrito (sem campo de contato), campo `local_descritivo` para exibição pública sem vazar endereço/coordenadas exatas e FKs opcionais `coleta_referencia` e `coleta_verificacao` (antes/depois).
7. **`Operador.nome`**: adicionado para suportar exibição de responsável e confirmação de exclusão (CDU-002 e CDU-011).
8. **`is_demonstrativo`**: adicionado nos models principais (`Operador`, `Municipio`, `ZonaColeta`, `Coleta`, `Denuncia`) para identificar e isolar com segurança os registros gerados pelo `seed_demo`.

### Justificativa

Alinha o banco de dados às regras de negócio aprovadas pela equipe (privacidade, anonimato, rastreabilidade de denúncias, tratamento de `<LQ` e cálculo de qualidade) sem criar tabelas supérfluas.

### Consequências

- O diagrama de domínio em `doc/dominio/` poderá ser atualizado em uma etapa dedicada de documentação, sem bloquear a implementação do backend.

## Regras de avaliação CONAMA 357/2005 (v1) e remoção do Django Admin em produção

- **Data:** 08/12/2026
- **Status:** aceita

### Contexto

A definição da tabela de referência de água doce (CONAMA 357/2005 — Classe 2, baseada na Tabela 3-1 do relatório da Lagoa do Boqueirão) trouxe quatro parâmetros adicionais, limites faixados por pH, desigualdade estrita, regra booleana, valores `<LD` sem número e definição do escopo de salinidade e indicadores do dashboard. Além disso, o Django Admin permitiria alterar registros sem passar pelas regras de negócio da camada de Services.

### Decisão

1. **Novos parâmetros opcionais em `Coleta`**: adicionar `dbo`, `cadmio_total`, `cromo_total` e `salinidade` (`FloatField`, `null=True, blank=True`, `MinValueValidator(0.0)`).
2. **Modelagem de `LimiteReferencia`**: adicionar `condicao_parametro`, `condicao_min` (exclusivo `>`) e `condicao_max` (inclusivo `<=`) para suportar limites faixados por pH do `nitrogenio_amoniacal`, além de `maximo_exclusivo` (`< 1.000` em `coliformes_termotolerantes`) e `valor_booleano_permitido` (`False` para `teor_oleos_graxas`, onde presença = fora do limite). A `UniqueConstraint` cobre limites incondicionais (`condicao_parametro=""`), e testes automatizados sobre a fixture garantem que as faixas de pH não se sobrepõem nem deixam lacunas.
3. **Escopo de água doce e premissa de salinidade nula**: a v1 avalia apenas água doce (`salinidade <= 0,5‰`). **Salinidade nula é tratada como água doce** (premissa explícita desta versão). Coletas com `salinidade > 0,5‰` não são avaliadas contra limites de água doce (`status_qualidade = SEM_DADOS` com motivo explícito no retorno do service).
4. **Parâmetros fora do cálculo de status em água doce**: `temperatura_amostra`, `nitrogenio_total`, `solidos_totais` (não equivale a sólidos dissolvidos totais) e `cot` (limite de 3,0 mg/L é exclusivo de águas salobras/salinas) não entram no cálculo de status. Para `fosforo_total`, usa-se exclusivamente o limite de ambiente **lótico** (`<= 0,1 mg P/L`).
5. **Valores `<LD` / `<LQ` sem número**: aceitos na importação; quando não houver valor numérico do limite de detecção, o campo numérico permanece `None`, o marcador fica registrado em `parametros_abaixo_lq` e o parâmetro é tratado como **não conclusivo** (fora do status e sinalizado).
6. **Indicadores do dashboard sem IQA/IET/Toxidez na v1**: IQA, IET e Índice de Toxidez ficam fora do model na v1. O card "Qualidade geral" calcula `taxa_conformidade = (BOM + ATENCAO) / coletas avaliadas` (excluindo `SEM_DADOS` do denominador) e informa também a fatia exclusiva de `BOM`.
7. **Sem `admin.py` de domínio e sem `/admin/` em produção**: removidos os registros de `admin.py` dos apps de domínio e restrita a rota `/admin/` apenas quando `DEBUG=True`, impedindo edições diretas fora dos Services.

### Justificativa

Garante aderência técnica à norma CONAMA 357/2005 (Classe 2) sem inventar limites de Classes 1/3 ou de águas salobras/salinas, evita falsos conformes por ausência de dado ou `<LD` sem número e preserva a integridade da camada de Services.

### Consequências

- Os limites das Classes 1 e 3 continuam pendentes de fornecimento antes da ativação completa do semáforo.
- A fixture CONAMA de Classe 2 terá validação em testes contra lacunas e sobreposição de faixas de pH.

## Arquitetura do Frontend React (`frontend/`)

- **Data:** 08/12/2026
- **Status:** aceita

### Contexto

Com a API REST `/api/v1/` concluída (incluindo autenticação por sessão + CSRF, dashboard, mapa por centroide, coletas, planilhas, denúncias e semáforo de uso da água), foi iniciada a camada de interface web em React, adaptando o protótipo visual aos contratos e regras reais do backend.

### Decisão

1. **Stack enxuta em `frontend/`:** SPA em **React 19 + TypeScript + Vite 6 + Tailwind CSS v4**, roteamento via **`react-router-dom`** (sem necessidade de codegen), gráficos com **Recharts**, mapa interativo com **Leaflet**, modais acessíveis com **`@radix-ui/react-dialog`**, ícones com **`lucide-react`** e notificações com **`sonner`**.
2. **Integração sem CORS em desenvolvimento:** o `vite.config.ts` configura proxy para `/api` e `/media` apontando para `http://127.0.0.1:8000` com `changeOrigin: false`, preservando mesma origem para cookies de sessão (`credentials: "include"`) e validação CSRF (`GET /api/v1/auth/csrf/` + cabeçalho `X-CSRFToken`).
3. **Alinhamento estrito às regras de domínio e privacidade:**
   - Todos os dados simulados (*mocks*) foram eliminados; todas as telas consomem `/api/v1/`.
   - **Anonimato em denúncias:** nenhum campo de contato/identificação no formulário; mapa público renderiza exclusivamente centroides de zona e contagens agregadas (nunca coordenadas exatas de denúncias).
   - **Qualidade e Semáforo:** sem escore fictício `/100`; dashboard exibe `taxa_conformidade` CONAMA e série diária por parâmetro (`?parametro=`) excluindo `<LQ`; semáforo "Posso usar essa água?" integrado nos cards de zona do Dashboard e no modal de detalhes da coleta.
   - **Planilhas e PDF:** importação em 2 passos (`previa` → `confirmar`) e exportação `.xlsx`/`.csv` pelo backend; botão de PDF mantido fora do escopo desta etapa.

### Justificativa

Evita dependência de CORS/JWT em desenvolvimento, elimina bloat de componentes não utilizados e garante que a interface reflita integralmente as regras de segurança, privacidade e avaliação CONAMA implementadas nos Services Django.

### Consequências

- O desenvolvimento local requer Node.js 20+ para `npm install`, `npm run typecheck`, `npm run build` e `npm run dev` dentro de `frontend/`.
- Qualquer nova tela ou campo de API deve ser tipado em `frontend/src/types/api.ts` e consumido exclusivamente via `frontend/src/lib/api.ts`.

## Bot do Telegram (`apps/bot`) integrado ao registro de denúncias

- **Data:** 08/12/2026
- **Status:** aceita

### Contexto

O CDU-014 prevê denúncia por bot de mensageria. Para o pitch, a equipe escolheu o Telegram, com fluxo rápido (categoria em botões, descrição, localização nativa opcional, foto opcional) e consulta anônima por protocolo.

### Decisão

1. Criar o app `apps/bot`, dependente de `denuncias` e `territorio`, usando a biblioteca `python-telegram-bot` em modo *long polling* via management command `python manage.py bot_telegram`.
2. O bot chama diretamente o service `registrar_denuncia` com `canal=CanalDenuncia.TELEGRAM` (canal já existente; sem novo valor `BOT`) e `consultar_denuncia_por_protocolo` para `/status <protocolo>`.
3. O token vem exclusivamente da variável de ambiente `TELEGRAM_BOT_TOKEN`.
4. Privacidade: nenhum identificador do Telegram (`chat_id`, usuário, nome, telefone) é persistido ou registrado em log; o limitador de envios por conversa vive apenas em memória. O log do `httpx` é elevado para `WARNING` para não expor o token nas URLs.

### Justificativa

Reaproveita integralmente as validações, o protocolo e o anonimato do registro pelo site, sem duplicar regras nem expor um endpoint HTTP extra. `python-telegram-bot` oferece `ConversationHandler` e teclados nativos, reduzindo código próprio.

### Consequências

- Nova dependência em `requirements.txt`.
- O bot roda como processo separado do servidor web em desenvolvimento. Em produção roda por webhook dentro do serviço web (ver "Deploy no Render").
- Quando o usuário não envia localização, o bot pede o local aproximado em texto, pois `local_descritivo` é obrigatório.

## Traçado do Rio Ceará-Mirim em GeoJSON estático

- **Data:** 08/12/2026
- **Status:** aceita

### Contexto

O mapa público precisa mostrar o curso do rio e o sentido Montante → Centro → Jusante para explicar como um problema rio acima afeta os trechos abaixo.

### Decisão

Versionar o traçado do curso principal como arquivo estático `frontend/public/geo/rio-ceara-mirim.geojson` (WGS84, vértices ordenados da nascente à foz, fonte e licença na propriedade `fonte`) e carregá-lo com `L.geoJSON` do próprio Leaflet. As setas de sentido são calculadas no frontend a partir dos vértices, sem bibliotecas adicionais. Sem `shapely` e sem endpoint de backend.

### Justificativa

O traçado é dado de referência que não muda com a operação da plataforma; servir como arquivo estático é o caminho mais simples e não adiciona dependências.

### Consequências

- Se o arquivo estiver ausente, o mapa funciona normalmente sem a camada do rio.
- A atualização do traçado exige substituir o arquivo.
- Origem do arquivo: da nascente até perto de Taipu, camada WFS `SEMARH:Cursos_Agua` do SIGHMA-RN (Base Hidrográfica Ottocodificada da ANA, versão de 2023, curso `cocursodag` 75718); daí até a foz, o `waterway=river` "Rio Ceará-Mirim" do OpenStreetMap (© contribuidores do OpenStreetMap, licença ODbL), que é o mesmo desenhado no mapa de fundo. O OSM só tem o rio nomeado nesse baixo curso (~75 km); na parte alta ele se afasta em média ~50 m do SIGHMA, por isso a emenda. Simplificação Douglas-Peucker com tolerância de 3 m (1.334 vértices, ~31 KB). A atribuição aparece no mapa a partir da propriedade `fonte`.
- Os três trechos do `seed_demo` ficam sobre esse traçado, no vértice mais próximo dos pontos de coleta publicados no GeoSIG do IGARN: Barragem de Poço Branco (Montante, município de Poço Branco), Ponte da BR-406 em Taipu (Centro, município de Taipu) e Jusante de Ceará-Mirim/Usina São Francisco (Jusante, município de Ceará-Mirim). Só as posições seguem o IGARN; os valores das coletas continuam demonstrativos.

## Painel trimestral, série semanal e identidade visual

- **Data:** 08/12/2026
- **Status:** aceita

### Contexto

Ajustes finais de produto para o pitch: alinhar o período padrão à cadência de campanhas e à validade das coletas (90 dias), tornar a linguagem acessível a moradores e pescadores e aplicar a marca.

### Decisão

1. Período padrão "Último trimestre (90 dias)" no Painel e no Mapa (atende o CDU-011).
2. Séries do dashboard agrupadas por semana (segunda-feira, fuso do projeto) quando o período passa de 45 dias (`LIMIAR_DIAS_AGRUPAMENTO_SEMANAL`); a resposta informa `agrupamento_serie`.
3. Termo "Dashboard" substituído por "Painel da Bacia — Rio Ceará-Mirim" na interface (rota e endpoint inalterados).
4. Identidade visual do pacote "Águas Claras" (nome exibido "Águas Claras"): `#0284C7` para ícones e destaques, `#0369A1` para texto e botões (contraste ~5,9:1) e `#0F766E` como acento teal; o `#0D9488` e o `#0EA5E9` do pacote só em gradientes, por não atingirem 4,5:1 em texto. Cores de status do semáforo e verdes de sucesso inalterados.
5. Filtro do mapa por uso da água (`?uso=` em `/api/v1/painel/mapa/`), com "Irrigação" usando a regra `hortalica_crua` (Classe 1, mais protetiva).

### Justificativa

Mantém a avaliação CONAMA e o semáforo existentes como única fonte de verdade, mudando apenas agregação e apresentação.

### Consequências

- Clientes da API devem considerar `agrupamento_serie` ao rotular a série.

## Deploy no Render

- **Data:** 08/12/2026
- **Status:** aceita

### Contexto

A plataforma precisa de uma URL pública para o pitch. O padrão da disciplina (gist de deploy Django no Render) usa Blueprint `render.yaml`, `build.sh`, settings divididos, Gunicorn, WhiteNoise, PostgreSQL via `DATABASE_URL` e Cloudinary para mídia. O plano gratuito do Render não tem *background worker*, dorme após 15 minutos sem acesso e tem 512 MB de RAM.

### Decisão

1. Settings divididos em `config/settings/base.py`, `development.py` (padrão do `manage.py` e dos testes, SQLite) e `production.py` (`wsgi.py`/`asgi.py`). Em produção: `SECRET_KEY` obrigatória, `ALLOWED_HOSTS` a partir de `RENDER_EXTERNAL_HOSTNAME`, PostgreSQL via `dj-database-url`, HTTPS com HSTS e cookies seguros.
2. Um único serviço web serve a API e o React: o `build.sh` gera `frontend/dist`, o WhiteNoise serve esses arquivos (`WHITENOISE_ROOT`) e os estáticos do Django, e uma rota final devolve o `index.html` para as rotas da SPA. Assim sessão e CSRF continuam no mesmo domínio, sem CORS.
3. Mídia no Cloudinary via `STORAGES["default"]` (`django-cloudinary-storage`), pois o disco do Render é apagado a cada deploy. No Django 5.2 não existem mais `DEFAULT_FILE_STORAGE` e `STATICFILES_STORAGE`.
4. Bot do Telegram por webhook no próprio serviço (`POST /api/v1/bot/webhook/`, protegido pelo `secret_token`), registrado por `python manage.py bot_webhook` no start. Servidor ASGI (Gunicorn com `UvicornWorker`) e `WEB_CONCURRENCY=1`, porque o estado das conversas fica em memória e o cliente HTTP do bot fica preso ao event loop.
5. Dependências só do deploy em `requirements_render.txt`. `seed_demo` roda no build só se `SEED_DEMO_ADMIN_PASSWORD` e `SEED_DEMO_TECNICO_PASSWORD` estiverem definidas, para nunca imprimir senha gerada no log. Segredos (`TELEGRAM_BOT_TOKEN`, Cloudinary, senhas do seed) usam `sync: false` e são preenchidos no painel.

### Justificativa

Segue o padrão da disciplina e cabe no plano gratuito: sem worker pago, o webhook acorda o serviço quando chega mensagem. Um só serviço evita CORS e um segundo deploy para o frontend.

### Consequências

- Novos arquivos `render.yaml`, `build.sh` e `requirements_render.txt`; o `build.sh` baixa Node 22 se o ambiente não tiver Node 20+.
- Comandos locais não precisam mais de `DJANGO_DEBUG=true`.
- Rodar o bot por polling com o mesmo token apaga o webhook de produção; o desenvolvimento deve usar outro bot ou rodar `bot_webhook` depois.
- A primeira mensagem ao bot após o serviço dormir pode levar cerca de 1 minuto (o Telegram reenvia o update).
- O PostgreSQL gratuito do Render expira em 30 dias; o histórico do bot em memória se perde a cada reinício.
- Testes rodam em SQLite; a suíte também foi validada contra PostgreSQL 16.
- `SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"`: o padrão do Django (`same-origin`) não envia `Referer` e o OpenStreetMap bloqueia os tiles do mapa ("Access blocked"). Só a origem do site é enviada, sem caminho.

## Termo "relato" no lugar de "denúncia" na interface

- **Data:** 08/12/2026
- **Status:** aceita

### Contexto

"Denúncia" soa acusatório e pode afastar moradores e pescadores de enviar informações sobre o rio.

### Decisão

1. Todo texto visível (site, bot do Telegram, mensagens de erro da API, metadados da página) usa "relato"/"relatar", com a concordância no masculino ("relato registrado", status "Recebido", "Resolvido", "Arquivado").
2. O código interno não muda: app `apps/denuncias`, models, tabelas, rotas `/api/v1/denuncias/` e o prefixo de protocolo `DEN-` continuam iguais.
3. A rota do React passa a ser `/relatos`; `/denuncias` redireciona para ela. No bot, o comando principal é `/relatar`, e `/denunciar` continua aceito.
4. Os rótulos de status do bot ficam em `ROTULOS_STATUS_RELATO` (`apps/bot/services/denuncias.py`); os `choices` do model não mudam, para não gerar migração.

### Justificativa

Troca o tom para a comunidade sem risco perto do pitch: nenhuma migração, nenhum contrato de API alterado.

### Consequências

- Documentos técnicos (CDUs, api.md) continuam usando "denúncia" para o conceito de domínio.
- No BotFather, atualize a lista de comandos (`/setcommands`) para mostrar `/relatar`.


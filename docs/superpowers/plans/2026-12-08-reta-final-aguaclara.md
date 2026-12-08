# ÁguaClara CM — Reta Final (pitch) — Plano de Implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para executar tarefa por tarefa. Os passos usam checkbox (`- [ ]`).

**Objetivo:** fechar o escopo do pitch com as 7 demandas e os 3 extras da "Atualização do projeto — reta final", sem quebrar as regras de privacidade, CONAMA e arquitetura já aprovadas.

**Arquitetura:** a regra de negócio fica no backend Django (`View → Service → Model`). O agrupamento semanal, o semáforo por uso no mapa e o selo demonstrativo saem de `apps/painel`. O bot vira um app novo, `apps/bot`, que chama `registrar_denuncia` direto, sem HTTP. O frontend React só apresenta: nome, logo, paleta, layout do gráfico, traçado do rio, filtro por uso, destaque de pesca e boletim de WhatsApp.

**Stack:** Django 5.2 + DRF + SQLite, pytest/ruff; React 19 + TS + Vite + Tailwind v4 + Leaflet + Recharts. Dependência nova só uma: `python-telegram-bot` (Tarefa 4).

**Spec:** texto "ATUALIZAÇÃO DO PROJETO — ÁGUACLARA CM (RETA FINAL)" enviado pelo Pedro em 08/12/2026, mais `AGENTS.md`, `DECISIONS.md`, `doc/api.md` e `doc/cdu/cdu-011`, `cdu-014`.

---

## 0. Decisões que o Pedro precisa confirmar antes de executar

| # | Ponto | Recomendação deste plano | Alternativa |
|---|---|---|---|
| D1 | A demanda fala em `canal="BOT"`, mas `CanalDenuncia` já tem `TELEGRAM` | Usar `CanalDenuncia.TELEGRAM`: não precisa de migration e o canal fica mais preciso | Criar `BOT` (migration + ajuste nos filtros/estatísticas) |
| D2 | Origem do traçado do rio "SIGHMA-RN" | Pedro fornece o arquivo (shapefile/GeoJSON) exportado do SIGHMA-RN | Na falta dele, usar OpenStreetMap (`waterway=river`, "Rio Ceará-Mirim"), com atribuição ODbL, e não chamar de SIGHMA |
| D3 | Botão "Irrigação" no mapa | Reaproveitar a regra existente `hortalica_crua` (Classe 1, a mais protetiva) e rotular "Irrigação (hortaliças cruas)" | Criar a regra `irrigacao` Classe 3 (culturas arbóreas/forrageiras) na fixture |
| D4 | Como o Centro fica em "Atenção na pesca" | Turbidez ~85 UNT + OD 5,6: status geral ATENÇÃO (Classe 2) e pesca AMARELO, o que preserva o gradiente BOM → ATENÇÃO → CRÍTICO de Montante a Jusante | OD 4,5: pesca AMARELO, mas o status geral (Classe 2, OD < 5) vira CRÍTICO e Centro e Jusante ficam iguais |
| D5 | `doc/` não pode ser alterado sem pedido explícito (`.claude/CLAUDE.md`) | Pedro autoriza atualizar `doc/api.md` e o CDU-014 (Tarefa 10) | Deixar `doc/` como está e registrar só em `DECISIONS.md` |

## Restrições globais

- O nome de exibição da tela principal é **"Painel da Bacia — Rio Ceará-Mirim"**, e o item de menu é **"Painel"**. A rota `/` e o endpoint `/api/v1/painel/dashboard/` não mudam.
- Período padrão: **"Último trimestre (90 dias)"** (`"90d"`) no Painel e no Mapa. Isso também atende o CDU-011 passo 2.
- Agrupamento da série: **semana quando o período passa de 45 dias**. Até 45 dias, inclusive, a série continua por dia.
- Pesca: **CONAMA 357/2005 Classe 3, OD ≥ 4,0 mg/L**, usando a regra existente `RegraUsoAgua(codigo="pesca")` (obrigatórios `od`, `ph`, `turbidez`).
- Protocolo de denúncia: `DEN-AAAA-NNNN`, gerado só por `gerar_protocolo_denuncia`.
- Privacidade (regra permanente): o bot não guarda nem registra em log `chat_id`, `username`, nome ou telefone. O mapa público continua usando apenas o centroide da zona.
- Nenhum dado mockado no frontend. Todo dado demonstrativo vem do `seed_demo`, com `is_demonstrativo=True`.
- Avisos de semáforo e boletim sempre incluem o texto de `AVISO_INDICATIVO_SEMAFORO` ("Avaliação indicativa… Não substitui laudo oficial…").
- Cor da logo: `#00897A`. O contraste com o branco é de 4,3:1, então ela serve para ícones e texto grande. Texto pequeno e botões usam `#00695C`, com contraste ≥ 6:1. As cores de status do semáforo (verde/âmbar/vermelho) **não** mudam.
- Commits: **o Pedro faz commit, push e PR**. Cada tarefa termina com uma *sugestão* de mensagem no padrão `tipo: descrição`, sem rodar `git commit`.
- Verificação backend: `ruff check .`, `ruff format --check .`, `pytest`. Frontend (em `frontend/`): `npm run typecheck`, `npm run build`.

## Foco de revisão

1. **Fronteira de semana no fuso `America/Fortaleza`:** uma coleta às 23:30 de domingo (horário local) cai na semana anterior, mesmo já sendo segunda em UTC. Teste na Tarefa 1.
2. **Coleta com mais de 90 dias nunca aparece como "favorável" no mapa nem no boletim de pesca.** Precisa sair `SEM_DADOS`. Teste na Tarefa 2, e o boletim trata `SEM_DADOS` na Tarefa 8.
3. **Localização do Telegram fora da bacia:** o bot avisa e oferece "Pular", sem perder o que já foi digitado. Teste no service da Tarefa 4 (`ValidationError` em `coordenadas`) e no roteiro manual.
4. **Token do bot vazando em log:** o `httpx` do `python-telegram-bot` registra, em nível INFO, a URL com `bot<TOKEN>`. Tarefa 4, Passo 5.
5. **"Copiar boletim" no celular pelo IP da rede (HTTP, contexto não seguro):** lá `navigator.clipboard` não existe. É preciso um fallback que mostre o texto selecionável. Tarefa 8.

---

## Mapa de arquivos

| Arquivo | Tarefa | Responsabilidade |
|---|---|---|
| `DECISIONS.md`, `AGENTS.md` | 0, 10 | Registrar bot, GeoJSON, identidade visual, agrupamento semanal |
| `apps/core/constants.py` | 1, 4 | `LIMIAR_DIAS_AGRUPAMENTO_SEMANAL`, `MAX_DENUNCIAS_BOT_POR_HORA` |
| `apps/painel/services/dashboard.py` + `tests/test_services.py` | 1 | Série dia/semana, `possui_dados_demonstrativos` |
| `apps/painel/services/mapa.py`, `serializers.py`, `views/mapa.py` + testes | 2 | Parâmetro `uso` → `uso_agua` por zona |
| `apps/core/management/commands/seed_demo.py` + `apps/core/tests/test_soft_delete_e_seed.py` | 3 | Narrativa de 90 dias |
| `apps/bot/` (novo), `config/settings.py`, `requirements.txt` | 4 | Bot do Telegram |
| `frontend/src/lib/constants.ts`, `types/api.ts`, `lib/api.ts` | 5, 7 | Período, tipos, filtro `uso` |
| `frontend/src/pages/DashboardPage.tsx`, `components/layout/MonitorShell.tsx` | 5, 6, 8, 9 | Nome, gráfico, logo, pesca, selo |
| `frontend/index.html`, `public/logo.png`, `styles/index.css`, `pages/LoginPage.tsx` | 6 | Identidade visual |
| `frontend/public/geo/rio-ceara-mirim.geojson`, `components/mapa/RiverMap.tsx`, `pages/MapPage.tsx` | 7 | Traçado do rio, sentido do fluxo, filtro por uso |
| `frontend/src/components/painel/PescaEconomiaCard.tsx`, `lib/boletim.ts` (novos) | 8 | Pesca & Economia Ribeirinha |
| `frontend/src/components/common/SeloTransparencia.tsx` (novo) | 9 | Selo demonstrativo |

Ordem: 0 → 1 → 2 → 3 (backend) → 4 (bot, independente) → 5 → 6 → 7 → 8 → 9 (frontend, depende de 1 e 2) → 10 → 11.

---

### Tarefa 0: Registrar decisões

**Arquivos:** modificar `DECISIONS.md`.

- [ ] **Passo 1:** acrescentar 3 registros no modelo do arquivo, com data 08/12/2026 e status `aceita`:
  1. "Bot do Telegram (`apps/bot`) com `python-telegram-bot`": long polling por management command, chamada direta a `registrar_denuncia(canal=CanalDenuncia.TELEGRAM)`, sem persistir identificadores do Telegram, token em `TELEGRAM_BOT_TOKEN`.
  2. "Traçado do Rio Ceará-Mirim em GeoJSON estático": arquivo em `frontend/public/geo/`, carregado com `L.geoJSON` do próprio Leaflet (sem `shapely` e sem lib nova), com a fonte e a licença da decisão D2.
  3. "Painel trimestral, série semanal acima de 45 dias e identidade visual": padrão de 90 dias, `agrupamento_serie`, renomeação para "Painel", paleta da logo (`#00897A` / `#00695C`).
- [ ] **Passo 2:** sugerir o commit: `docs: registra decisões do bot, geojson e painel trimestral`.

---

### Tarefa 1: Série semanal acima de 45 dias e flag demonstrativa no dashboard

**Arquivos:**
- Modificar: `apps/core/constants.py`, `apps/painel/services/dashboard.py`
- Testar: `apps/painel/tests/test_services.py`, `apps/painel/tests/test_api.py`

**Interfaces:**
- Produz: `LIMIAR_DIAS_AGRUPAMENTO_SEMANAL = 45`. A resposta de `obter_dashboard(...)` ganha `"agrupamento_serie": "dia" | "semana"` e `"possui_dados_demonstrativos": bool`. Na semana, o campo `"data"` de cada item de `serie_evolucao` e de `serie_parametro` é a **segunda-feira** da semana (ISO, fuso do projeto).

- [ ] **Passo 1: escrever os testes que falham** (`agora` e datas fixas; coletas criadas como nos testes existentes)

```python
def test_serie_diaria_quando_periodo_ate_45_dias():
    # data_inicio=2026-09-01, data_fim=2026-10-16 (45 dias)
    assert dados["agrupamento_serie"] == "dia"

def test_serie_semanal_quando_periodo_acima_de_45_dias():
    # coletas em 2026-09-01 (ter), 2026-09-03 (qui), 2026-09-10 (qui); período 90 dias
    assert dados["agrupamento_serie"] == "semana"
    assert [p["data"] for p in dados["serie_evolucao"]] == ["2026-08-31", "2026-09-07"]
    assert dados["serie_evolucao"][0]["total"] == 2

def test_serie_semanal_sem_periodo_usa_amplitude_das_coletas():
    # sem data_inicio/data_fim; coletas a 60 dias de distância
    assert dados["agrupamento_serie"] == "semana"

def test_serie_parametro_semanal_usa_media_dos_valores_exatos_da_semana():
    # od 6.0 (ter) e 8.0 (qui) na mesma semana, e um od marcado <LQ
    assert dados["serie_parametro"][0] == {"data": "2026-08-31", "media": 7.0, "qtd_exatos": 2, "qtd_abaixo_lq": 1}

def test_fronteira_semana_no_fuso_do_projeto():
    # coleta em 2026-09-06 23:30 America/Fortaleza (= 2026-09-07 02:30 UTC)
    assert dados["serie_evolucao"][0]["data"] == "2026-08-31"

def test_possui_dados_demonstrativos():
    # uma coleta is_demonstrativo=True no período → True; nenhuma → False
```

No `test_api.py`: `GET /api/v1/painel/dashboard/?data_inicio=2026-06-01&data_fim=2026-09-01` devolve `200` com `agrupamento_serie == "semana"`.

- [ ] **Passo 2:** rodar `pytest apps/painel -k "serie or demonstrativos"`. Esperado: FAIL (`KeyError: 'agrupamento_serie'`).
- [ ] **Passo 3: implementar** em `dashboard.py`:
  - `_definir_agrupamento(inicio_dt: datetime | None, fim_dt: datetime | None, coletas: list[Coleta]) -> str`: amplitude = `fim - inicio` quando há as duas datas; senão, `max - min` de `data_hora` (0 se < 2 coletas). Devolve `"semana"` se `amplitude.days > LIMIAR_DIAS_AGRUPAMENTO_SEMANAL`.
  - `_chave_periodo(data_hora: datetime, agrupamento: str) -> str`: data local (`timezone.localtime`), e na semana subtrai `weekday()` dias.
  - `_construir_serie_evolucao(coletas, agrupamento)` e `_construir_serie_parametro(coletas, parametro, agrupamento)` passam a usar `_chave_periodo` no lugar do `dia_local` fixo. O resto do cálculo fica igual.
  - Incluir na resposta `agrupamento_serie` e `possui_dados_demonstrativos = any(c.is_demonstrativo for c in coletas)`. Atualizar a docstring de `obter_dashboard` e a de `DashboardView`.
- [ ] **Passo 4:** rodar `pytest apps/painel`. Esperado: PASS, inclusive os testes antigos.
- [ ] **Passo 5:** `ruff check . && ruff format --check .`. Sugerir o commit: `feat(painel): agrupa série por semana acima de 45 dias`.

---

### Tarefa 2: Semáforo por uso no mapa (`?uso=`)

**Arquivos:**
- Modificar: `apps/painel/services/mapa.py`, `apps/painel/serializers.py`, `apps/painel/views/mapa.py`
- Testar: `apps/painel/tests/test_services.py`, `apps/painel/tests/test_api.py`

**Interfaces:**
- Consome: `avaliar_semaforo_zona(zona, *, uso: str | None, agora)` de `apps.coletas.services`.
- Produz: `obter_dados_mapa(..., uso: str | None = None)`. A resposta ganha `"uso": str | None` e `"possui_dados_demonstrativos": bool` (`any(z.is_demonstrativo for z in zonas)`), e cada zona ganha `"uso_agua": dict | None` (o item `usos[0]` do semáforo: `uso`, `uso_nome`, `classe_minima`, `status`, `motivo`, `coleta_desatualizada`, `parametros_fora_do_limite`, `parametros_em_atencao`, `aviso`). `"uso_agua"` entra em `CHAVES_ZONA_MAPA`.

- [ ] **Passo 1: testes que falham**

```python
def test_mapa_uso_pesca_verde_para_coleta_recente_conforme():
    # coleta há 5 dias: od=7.0, ph=7.0, turbidez=10.0 (fixtures CONAMA carregadas)
    assert zona["uso_agua"]["status"] == "VERDE"
    assert zona["uso_agua"]["uso"] == "pesca"

def test_mapa_uso_zona_sem_coleta_retorna_sem_dados():
    assert zona["uso_agua"]["status"] == "SEM_DADOS"

def test_mapa_uso_coleta_com_mais_de_90_dias_nunca_verde():
    # mesma coleta conforme, porém data_hora = agora - 91 dias
    assert zona["uso_agua"]["status"] == "SEM_DADOS"

def test_mapa_possui_dados_demonstrativos():
    # zona is_demonstrativo=True → True; só zonas reais → False

def test_mapa_sem_uso_mantem_uso_agua_nulo():
    assert all(z["uso_agua"] is None for z in dados["zonas"])

def test_mapa_uso_invalido_levanta_validation_error():
    with pytest.raises(ValidationError): obter_dados_mapa(uso="mergulho")
```

API: `?uso=pesca` → `200`; `?uso=mergulho` → `400`; `?modo=denuncias&uso=pesca` → `200`, com `uso_agua` nulo (sem a camada de água).

- [ ] **Passo 2:** `pytest apps/painel -k uso`. Esperado: FAIL.
- [ ] **Passo 3: implementar.** No serializer, `uso = serializers.CharField(required=False, max_length=40)`. A validação de valor fica no service, que chama `_resolver_regra_uso` indiretamente via `avaliar_semaforo_zona`; valide uma vez antes do laço das zonas para o erro sair mesmo sem zonas. No service, quando `uso` está presente e `incluir_agua` é verdadeiro, preencher `uso_agua` com `avaliar_semaforo_zona(zona, uso=uso, agora=referencia_em)["usos"][0]`. A view repassa `uso`. Observação na docstring: o semáforo usa a coleta mais recente da zona e ignora `data_inicio`/`data_fim`, como o endpoint `/coletas/zonas/<id>/semaforo/`.
- [ ] **Passo 4:** `pytest apps/painel`. Esperado: PASS. O teste de chaves exatas da zona precisa incluir `uso_agua`.
- [ ] **Passo 5:** sugerir o commit: `feat(painel): adiciona filtro de uso da água no mapa`.

---

### Tarefa 3: Seed com narrativa nos últimos 90 dias

**Arquivos:**
- Modificar: `apps/core/management/commands/seed_demo.py`
- Testar: `apps/core/tests/test_soft_delete_e_seed.py`

**Interfaces:**
- Consome: `avaliar_semaforo_zona` (Tarefa 2 não é necessária) e `obter_estatisticas_publicas`.
- Produz: 3 zonas × 13 coletas semanais (`dias_atras = semana * 7 + indice_zona`, de 0 a 86 dias), protocolos `COL-0001`…`COL-0039`, e um caso RESOLVIDO com Antes/Depois no Centro.

**Valores da coleta mais recente por zona** (as anteriores podem variar ±5%, sem cruzar margens de 20%):

| Zona | pH | OD | Turbidez | Fósforo | Coliformes | Cianobactérias | Óleos | Resultado esperado |
|---|---|---|---|---|---|---|---|---|
| Montante | 7,2 | 7,4 | 14 | 0,02 | 120 | 5 000 | False | Geral BOM; pesca, banho, dessedentação e `hortalica_crua` VERDE |
| Centro | 7,0 | 5,6 | 85 | 0,06 | 600 | 10 000 | False | Geral ATENÇÃO; pesca AMARELO (turbidez); banho AMARELO; `hortalica_crua` VERMELHO |
| Jusante | 7,2 | 5,2 | 60 | 0,09 | 1 600 | 30 000 | False | Geral CRÍTICO; banho VERMELHO (coliformes ≥ 1000); dessedentação e pesca VERDE (Classe 3) |

- O Centro tem um episódio de esgoto nas semanas 6 a 8 (coliformes 3 800, OD 4,2 → CRÍTICO), que melhora a partir da semana 5. A denúncia RESOLVIDA (`ESGOTO_CLANDESTINO`, Centro) usa `coleta_referencia` = Centro semana 7 (CRÍTICO) e `coleta_verificacao` = Centro semana 2. **Toda** denúncia do seed com antes/depois aponta para esse par.
- Mantenha uma coleta sem parâmetros (`SEM_DADOS`) só na semana 12 do Montante.
- A seed continua idempotente (`get_or_create`). Para recalibrar um banco existente, apague `db.sqlite3` e rode `migrate` e `seed_demo`. Coloque isso no texto final do comando.

- [ ] **Passo 1: testes que falham**

```python
def test_seed_coletas_dentro_de_90_dias(): # max(agora - data_hora).days <= 90 para coletas demonstrativas
def test_seed_narrativa_semaforo():
    assert uso(montante, "pesca") == "VERDE"
    assert uso(centro, "pesca") == "AMARELO"
    assert uso(jusante, "banho") == "VERMELHO"
    assert uso(jusante, "dessedentacao") == "VERDE"
def test_seed_status_geral_gradiente():  # última coleta: BOM, ATENCAO, CRITICO
def test_seed_caso_resolvido_antes_depois():
    caso = obter_estatisticas_publicas()["casos_resolvidos_antes_depois"][0]
    assert caso["coleta_referencia"]["status_qualidade"] == "CRITICO"
    assert caso["coleta_verificacao"]["status_qualidade"] != "CRITICO"
```

(Antes de escrever o último teste, confira os nomes exatos das chaves em `CHAVES_CASO_ANTES_DEPOIS`.)

- [ ] **Passo 2:** `pytest apps/core`. Esperado: FAIL.
- [ ] **Passo 3:** reescrever `_criar_coletas` com a tabela acima e ajustar `_criar_denuncias`. Se a Tarefa 7 já tiver o GeoJSON, posicione os centroides das 3 zonas sobre vértices do traçado, de oeste para leste.
- [ ] **Passo 4:** `pytest`. Esperado: PASS no conjunto inteiro (o teste de idempotência existente continua válido).
- [ ] **Passo 5:** sugerir o commit: `feat(core): calibra seed demonstrativa nos últimos 90 dias`.

---

### Tarefa 4: Bot do Telegram

**Arquivos:**
- Criar: `apps/bot/__init__.py`, `apps/bot/apps.py`, `apps/bot/services/__init__.py`, `apps/bot/services/denuncias.py`, `apps/bot/services/limitador.py`, `apps/bot/handlers.py`, `apps/bot/management/commands/bot_telegram.py`, `apps/bot/tests/test_services.py`
- Modificar: `config/settings.py` (`INSTALLED_APPS += ["apps.bot"]`), `requirements.txt` (`python-telegram-bot`, versão instalada fixada), `apps/core/constants.py` (`MAX_DENUNCIAS_BOT_POR_HORA = 5`)

**Interfaces:**
- Consome: `registrar_denuncia(dados, foto, canal)`, `consultar_denuncia_por_protocolo(protocolo)`, `validar_coordenadas_bacia(lat, lng)`.
- Produz (sync, testável):
  - `registrar_denuncia_bot(*, categoria: str, descricao: str, local_descritivo: str, latitude: float | None, longitude: float | None, foto_bytes: bytes | None) -> str`, que devolve o protocolo. Usa `canal=CanalDenuncia.TELEGRAM`. A foto vai como `SimpleUploadedFile("telegram.jpg", foto_bytes)`. Deixa passar a `ValidationError`.
  - `formatar_status(protocolo: str) -> str`: texto com protocolo, categoria (rótulo), status (rótulo) e data de atualização, ou "Protocolo não encontrado." quando o service devolve `None`.
  - `LOCAL_PADRAO_COM_GPS = "Localização enviada pelo Telegram"`.
  - `class LimitadorPorChat` com `permitir(chave: int, agora: datetime) -> bool` (janela de 1 h, só em memória).

**Fluxo da conversa** (`ConversationHandler`, estados `CATEGORIA → DESCRICAO → LOCALIZACAO → [LOCAL_TEXTO] → FOTO`):
1. `/start` ou `/denunciar` → teclado inline com as 6 categorias (`CategoriaDenuncia.choices`).
2. Descrição em texto (até `MAX_LEN_DESCRICAO_DENUNCIA`).
3. Botão "📍 Enviar localização" (`KeyboardButton(request_location=True)`) ou "Pular". Uma localização fora da bacia gera aviso e repete o passo. Se o usuário pular, o bot pede o "local aproximado/trecho" em texto, porque é obrigatório na regra de negócio. Se vier localização, usa `LOCAL_PADRAO_COM_GPS`.
4. Foto (a maior de `message.photo`) ou "Pular".
5. O bot registra via `sync_to_async(registrar_denuncia_bot)` e responde: "Denúncia registrada! Protocolo: DEN-2026-XXXX. Acompanhe com /status DEN-2026-XXXX".
- `/status <protocolo>` → `formatar_status`. `/cancelar` encerra. Mensagem de privacidade no `/start`: "Não guardamos seu nome, telefone nem usuário."

- [ ] **Passo 1: testes que falham** (`apps/bot/tests/test_services.py`, `@pytest.mark.django_db`, fixtures CONAMA não são necessárias)

```python
def test_registrar_denuncia_bot_gera_protocolo_e_canal_telegram():
    protocolo = registrar_denuncia_bot(categoria="ESGOTO_CLANDESTINO", descricao="Cano despejando", local_descritivo="Ponte do centro", latitude=None, longitude=None, foto_bytes=None)
    assert re.fullmatch(r"DEN-\d{4}-\d{4}", protocolo)
    assert Denuncia.objects.get(protocolo=protocolo).canal == CanalDenuncia.TELEGRAM

def test_registrar_denuncia_bot_com_foto_png_salva_foto():  # bytes PNG 10x10 gerados com Pillow
def test_registrar_denuncia_bot_fora_da_bacia_levanta_erro_coordenadas():
    with pytest.raises(ValidationError) as exc: ... latitude=-3.7, longitude=-38.5
    assert "coordenadas" in exc.value.message_dict
def test_registrar_denuncia_bot_categoria_invalida_levanta_erro():
def test_formatar_status_protocolo_existente_contem_status_legivel():  # "Recebida" in texto
def test_formatar_status_protocolo_inexistente():  # == "Protocolo não encontrado."
def test_limitador_bloqueia_sexta_denuncia_na_mesma_hora_e_libera_depois():
```

- [ ] **Passo 2:** `pytest apps/bot`. Esperado: FAIL (`ModuleNotFoundError`).
- [ ] **Passo 3:** implementar `services/denuncias.py` e `services/limitador.py`. `pytest apps/bot`. Esperado: PASS.
- [ ] **Passo 4:** implementar `handlers.py` (só conversa: monta os argumentos e chama os services; nada de regra de negócio) e o comando `bot_telegram`. O comando lê `TELEGRAM_BOT_TOKEN` e, sem ele, levanta `CommandError("Defina TELEGRAM_BOT_TOKEN")`. Depois roda `application.run_polling()`.
- [ ] **Passo 5: segurança.** No comando, chamar `logging.getLogger("httpx").setLevel(logging.WARNING)` para o token não sair em log, e não registrar texto das mensagens. Nenhum `chat_id` sai do processo; o limitador só o guarda em memória.
- [ ] **Passo 6: roteiro manual** (bot de teste criado pelo Pedro no @BotFather):

```bash
TELEGRAM_BOT_TOKEN=... python manage.py bot_telegram
```
Esperado: `/start` → categorias; o fluxo completo com GPS e foto gera o protocolo; a denúncia aparece no painel técnico com canal "Telegram"; `/status <protocolo>` mostra "Recebida"; uma localização em Natal/Fortaleza fora da bacia gera aviso.

- [ ] **Passo 7:** sugerir o commit: `feat(bot): adiciona bot do telegram integrado ao registro de denúncias`.

---

### Tarefa 5: Painel trimestral, novo nome e card do gráfico

**Arquivos:** `frontend/src/lib/constants.ts`, `frontend/src/types/api.ts`, `frontend/src/pages/DashboardPage.tsx`, `frontend/src/pages/MapPage.tsx`, `frontend/src/components/layout/MonitorShell.tsx`, `frontend/index.html`

**Interfaces:** consome `agrupamento_serie` e `possui_dados_demonstrativos` (Tarefa 1). Os dois entram em `DashboardResponse`.

- [ ] **Passo 1: período.** `PERIOD_OPTIONS` `"90d"` → rótulo `"Último trimestre (90 dias)"`. `useState<PeriodPreset>("90d")` em `DashboardPage` e `MapPage`.
- [ ] **Passo 2: nome.** No `MonitorShell`, a rota `/` → `titulo: "Painel da Bacia — Rio Ceará-Mirim"` e o item de menu "Painel". `h1` do `DashboardPage` = "Painel da Bacia — Rio Ceará-Mirim". No `MapPage`, o link vira "Ver coletas desta zona no Painel →". `<title>`: "ÁguaClara CM — Painel da Bacia do Rio Ceará-Mirim". Verificação: `grep -rn "Dashboard" src --include=*.tsx` só pode achar identificadores (`DashboardPage`, `DashboardResponse`), nunca texto visível.
- [ ] **Passo 3: rótulos semanais.** Quando `agrupamento_serie === "semana"`, o eixo X mostra "Sem. 31/08" e o tooltip "Semana de 31/08 a 06/09 · …". O subtítulo do card informa "Média semanal".
- [ ] **Passo 4: layout do card.** A grade passa de `xl:grid-cols-12` (7/5) para `lg:grid-cols-3`. "Evolução da qualidade da água" ganha `lg:col-span-2 min-w-0`, e "Nosso rio, por zona" ganha `lg:col-span-1 min-w-0`. O container do gráfico usa altura fixa `h-[300px]` e `<ResponsiveContainer width="100%" height={300}>`, em vez de `height="100%"`. O `min-w-0` impede que o filho do grid empurre a largura e evita o corte e o loop de resize.
- [ ] **Passo 5:** `npm run typecheck && npm run build`. Esperado: sem erros. No navegador, com o seed da Tarefa 3, conferir em 1440, 1024 e 375 px: o padrão é trimestre, a linha semanal não tem buracos, o gráfico ocupa 2/3 ao lado do painel por zona e encolhe e cresce ao redimensionar a janela sem cortar.
- [ ] **Passo 6:** sugerir o commit: `feat(frontend): painel trimestral, renomeia dashboard e corrige gráfico`.

---

### Tarefa 6: Logo e identidade visual

**Arquivos:** copiar `logo.png` → `frontend/public/logo.png`; modificar `frontend/index.html`, `frontend/src/styles/index.css`, `MonitorShell.tsx`, `LoginPage.tsx` e as ocorrências de cor de marca listadas abaixo.

- [ ] **Passo 1:** `index.html`: `<link rel="icon" type="image/png" href="/logo.png">`, `<link rel="apple-touch-icon" href="/logo.png">`, `<meta name="theme-color" content="#00897A">`.
- [ ] **Passo 2:** `@theme`: `--color-brand: #00897a`, `--color-brand-dark: #00695c`, `--color-brand-accent: #00796b`, `--color-brand-soft: #e0f2f1`, `--color-rio: #1565c0`.
- [ ] **Passo 3:** no `MonitorShell` (menu lateral e cabeçalho mobile) e no `LoginPage`, trocar o quadrado com `Droplets` por `<img src="/logo.png" alt="ÁguaClara CM" />`: `size-9` no menu, `size-16` no login.
- [ ] **Passo 4:** substituir os hex de marca `#047857`, `#0f766e`, `#065f46` (88 ocorrências em 15 arquivos) pelas variáveis/classes `brand*`, **só onde forem cor de marca** (botões, navegação ativa, linha do gráfico, foco). Onde forem cor de status (BOM/VERDE, por exemplo em `SemaforoCard` e nos badges), mantenha. As classes `emerald-*` são de status e não mudam.
- [ ] **Passo 5:** `npm run typecheck && npm run build`. No navegador: o favicon aparece na aba, a logo aparece no menu e no login, e o botão primário tem texto branco sobre `#00695C`.
- [ ] **Passo 6:** sugerir o commit: `feat(frontend): integra logo e harmoniza paleta com a marca`.

---

### Tarefa 7: Traçado do Rio Ceará-Mirim e filtro por uso no mapa

**Arquivos:**
- Criar: `frontend/public/geo/rio-ceara-mirim.geojson`
- Modificar: `frontend/src/components/mapa/RiverMap.tsx`, `frontend/src/pages/MapPage.tsx`, `frontend/src/lib/api.ts` (`uso?: string` no filtro de `mapa`), `frontend/src/types/api.ts` (`MapaZonaItem.uso_agua`, `MapaResponse.uso`)

**Interfaces:** consome `?uso=` e `zonas[].uso_agua` (Tarefa 2).

- [ ] **Passo 1: dados.** Converter o arquivo da decisão D2 para GeoJSON em WGS84 (EPSG:4326), só com o curso principal, simplificado para menos de 300 KB (por exemplo, `npx mapshaper in.shp -simplify 10% -o format=geojson precision=0.00001`; ferramenta usada uma vez, não vira dependência). A ordem dos vértices vai da nascente à foz: assert manual de que o primeiro ponto tem longitude menor (mais a oeste) que o último; se não tiver, inverta. Grave a fonte e a licença na propriedade `fonte` da feature.
- [ ] **Passo 2: camada do rio.** No `RiverMap`, `fetch("/geo/rio-ceara-mirim.geojson")` uma vez, depois `L.geoJSON(dado, { style: { color: "#1565c0", weight: 4, opacity: 0.85 }, interactive: false })` abaixo dos marcadores das zonas. Atribuição do Leaflet: "Traçado: SIGHMA-RN" (ou "© OpenStreetMap", conforme a D2). Se o fetch falhar, o mapa continua sem a camada e mostra um `console.warn`, sem toast.
- [ ] **Passo 3: sentido do fluxo.** Em 25%, 50% e 75% do comprimento da linha, um `L.marker` com `divIcon` "➤" rotacionado pelo azimute do segmento local, calculado com `Math.atan2` entre dois vértices, sem lib nova. Rótulos permanentes "Montante" e "Jusante" nas extremidades. Legenda: "Sentido do rio: Montante → Centro → Jusante — o que acontece rio acima chega aos trechos abaixo."
- [ ] **Passo 4: filtro por uso.** No `MapPage`, um grupo de botões: "Todos" (sem `uso`), "Onde posso pescar?" (`pesca`), "Onde posso tomar banho?" (`banho`), "Irrigação" (`hortalica_crua`, conforme a D3). Com uso ativo, o `RiverMap` pinta o marcador de cada zona pela cor do semáforo (`uso_agua.status`: VERDE/AMARELO/VERMELHO/SEM_DADOS, mesmas cores do `SemaforoCard`). O popup mostra `uso_agua.motivo` e `uso_agua.aviso`, passando pela sanitização que o `RiverMap` já usa. O filtro força `modo="agua"` ou `"combinado"`; com `modo="denuncias"` o grupo fica desabilitado.
- [ ] **Passo 5:** `npm run typecheck && npm run build`. No navegador: rio azul visível, setas apontando para o leste (litoral), "Onde posso pescar?" → Montante e Jusante verdes e Centro amarelo; "Onde posso tomar banho?" → Jusante vermelho.
- [ ] **Passo 6:** sugerir o commit: `feat(frontend): traçado do rio e filtro por uso no mapa`.

---

### Tarefa 8: Pesca & Economia Ribeirinha

**Arquivos:**
- Criar: `frontend/src/components/painel/PescaEconomiaCard.tsx`, `frontend/src/lib/boletim.ts`
- Modificar: `frontend/src/pages/DashboardPage.tsx`

**Interfaces:**
- Consome: `apiPainel.mapa({ modo: "agua", uso: "pesca", parametro: "od" })`. Por zona: `uso_agua.status`, `uso_agua.motivo`, `coletas.parametro_selecionado.valor` (OD), `coletas.ultima_coleta_em`.
- Produz: `montarBoletimPesca(zona: MapaZonaItem, aviso: string): string` em `lib/boletim.ts`.

- [ ] **Passo 1: card.** Título "Pesca & Economia Ribeirinha", subtítulo "Indicativo CONAMA 357/2005 — Classe 3 (OD ≥ 4,0 mg/L)". Uma linha por zona, na ordem `ordem`, com nome, OD formatado em pt-BR com "mg/L" e uma barra com marca em 4,0, além do selo: VERDE "Favorável", AMARELO "Atenção", VERMELHO "Desfavorável", SEM_DADOS "Sem dado recente". Fica logo abaixo da grade do gráfico.
- [ ] **Passo 2: boletim.** Botão "Copiar boletim para WhatsApp" por zona. Texto exato:

```
🐟 Boletim de pesca — Rio Ceará-Mirim
Trecho: {nome da zona}
Condição: {Favorável|Atenção|Desfavorável|Sem dado recente}
Oxigênio dissolvido: {7,4 mg/L | não medido} (mínimo 4,0 para pesca)
Coleta de {dd/mm/aaaa}
{uso_agua.motivo}
⚠️ {aviso}
Fonte: ÁguaClara CM — CBH Ceará-Mirim
```
Com SEM_DADOS, a condição é "Sem dado recente" e a linha de coleta sai, ou seja, uma coleta antiga nunca vira "Favorável".
- [ ] **Passo 3: copiar.** Tente `navigator.clipboard.writeText` quando `window.isSecureContext` e mostre `toast.success("Boletim copiado")`. Sem contexto seguro ou em caso de erro, abra um `Dialog` com `<textarea readOnly>` já selecionado e a dica "Toque e segure para copiar". Inclua também o link `https://wa.me/?text=${encodeURIComponent(texto)}` ("Abrir no WhatsApp").
- [ ] **Passo 4:** `npm run typecheck && npm run build`. No navegador (localhost e IP da rede pelo celular): copiar funciona; o texto colado bate com o modelo; o Centro sai "Atenção".
- [ ] **Passo 5:** sugerir o commit: `feat(frontend): destaque pesca e economia ribeirinha com boletim`.

---

### Tarefa 9: Selo de transparência

**Arquivos:** criar `frontend/src/components/common/SeloTransparencia.tsx`; modificar `DashboardPage.tsx` e `MapPage.tsx`.

- [ ] **Passo 1:** um badge discreto (ícone `Info`, `text-xs`, borda `slate-200`), mostrado só quando `possui_dados_demonstrativos` é verdadeiro: no Painel vem de `dashboard` (Tarefa 1) e no Mapa vem de `dadosMapa` (Tarefa 2). Texto: "Dados demonstrativos · recorte calibrado na CONAMA 357/2005 · pronto para importar planilhas oficiais do IGARN/CBH-CM". Tooltip/`title` com o link para a importação de planilhas (visível só para técnico logado).
- [ ] **Passo 2:** `npm run typecheck && npm run build`. Com o seed, o selo aparece. Num banco sem dados demonstrativos, não aparece.
- [ ] **Passo 3:** sugerir o commit: `feat(frontend): adiciona selo de transparência dos dados demonstrativos`.

---

### Tarefa 10: Documentação e instruções de agente

**Arquivos:** `AGENTS.md`; e, **só com a autorização D5**, `doc/api.md` e `doc/cdu/cdu-014/detalhamento-014.md`.

- [ ] **Passo 1:** `AGENTS.md`: app `apps/bot` na seção de apps (depende de `denuncias` e `territorio`), comando `python manage.py bot_telegram` e variável `TELEGRAM_BOT_TOKEN`, tela "Painel" no lugar de "Dashboard" na lista de páginas, GeoJSON em `frontend/public/geo/`. Na seção 2, o bot e o GeoJSON deixam de ser "fora de escopo".
- [ ] **Passo 2 (D5):** `doc/api.md`: `agrupamento_serie`, `possui_dados_demonstrativos` e a série semanal no dashboard; `uso` e `uso_agua` no mapa. CDU-014: canal Telegram, passos reais do bot e `/status`.
- [ ] **Passo 3:** sugerir o commit: `docs: atualiza agents e api para painel, mapa por uso e bot`.

---

### Tarefa 11: Verificação final e ensaio do pitch

- [ ] Backend: `ruff check .`, `ruff format --check .`, `pytest`. Tudo verde.
- [ ] Frontend: `npm run typecheck`, `npm run build`. Sem erros.
- [ ] Banco limpo: apagar `db.sqlite3`, `python manage.py migrate`, `python manage.py seed_demo`.
- [ ] Roteiro do pitch no navegador: Painel (trimestre, série semanal, selo, Pesca & Economia, boletim copiado) → Mapa (rio azul, setas, os três filtros por uso) → Denúncias (caso resolvido com Antes/Depois) → Telegram ao vivo (denúncia + `/status`) → a denúncia nova aparece no painel técnico.
- [ ] Informar ao Pedro o que foi rodado e o que não deu para verificar.

---

## Autorrevisão

- **Cobertura:** demanda 1 → T1 e T5; 2 → T5; 3 → T4; 4 → T7; 5 → T6; 6 → T5; 7 → T2 e T8; seed com narrativa → T3; selo → T1 e T9; filtro por uso → T2 e T7. Nenhuma demanda ficou sem tarefa.
- **Fora do escopo, de propósito:** um botão "Denunciar pelo Telegram" na tela de Denúncias. A demanda não pede; se o Pedro quiser para o pitch, é uma alteração pequena no `ComplaintsPage` com `VITE_TELEGRAM_BOT_URL`.
- **Sem testes automatizados no frontend:** o projeto não tem test runner no frontend, e adicionar um (vitest) seria dependência nova sem decisão. Por isso as tarefas de frontend se verificam com typecheck, build e checagem no navegador.

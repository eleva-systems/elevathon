# API REST — ÁguaClara CM (`/api/v1/`)

Documentação de referência dos endpoints do backend Django/DRF da plataforma **ÁguaClara CM**, preparada para consumo pelo frontend React.

## Convenções Gerais

- **Prefixo base:** `/api/v1/`
- **Autenticação:** sessão nativa do Django (`SessionAuthentication`) + proteção CSRF. Não há JWT nem CORS configurado em desenvolvimento (o React deve usar proxy local e enviar `credentials: "include"`).
- **Fluxo CSRF no React:** chame `GET /api/v1/auth/csrf/` na inicialização da SPA e envie o valor do cookie `csrftoken` no cabeçalho `X-CSRFToken` em toda requisição `POST`, `PUT`, `PATCH` ou `DELETE`.
- **Política de permissões (default deny):** `IsAuthenticated` por padrão. Apenas endpoints marcados explicitamente como **`AllowAny`** aceitam acesso sem login.
  - **`IsTecnico`**: usuários dos grupos `Técnico` ou `Administrador`.
  - **`IsAdministrador`**: usuários do grupo `Administrador` (herda todas as permissões de `Técnico`).
- **Fuso horário:** `America/Fortaleza` (`UTC-03:00`). Datas ISO 8601 com offset ou `YYYY-MM-DD` em query params.
- **Paginação padrão:** `page` (base 1) e `page_size` (padrão `20`, máximo `100`). Resposta:
  ```json
  {
    "count": 42,
    "next": "http://localhost:8000/api/v1/coletas/?page=2",
    "previous": null,
    "results": []
  }
  ```
- **Formato padronizado de erros (`apps/core/exceptions.py`):**
  ```json
  {
    "erro": "Dados inválidos.",
    "detalhes": {
      "campo": ["Mensagem de validação."]
    }
  }
  ```
  Códigos comuns: `400` (validação/transição inválida), `401` (credenciais inválidas), `403` (sem autenticação ou permissão / conta inativa), `404` (não encontrado), `409` (conflito), `429` (limite de taxa excedido).
- **Limites de taxa (`ScopedRateThrottle`):**
  - `login`: padrão `10/minute` (configurável via `THROTTLE_LOGIN`).
  - `denuncia_publica`: padrão `10/hour` (configurável via `THROTTLE_DENUNCIA_PUBLICA`).
- **Arquivos de mídia:** `MEDIA_URL = /media/` é servido pelo Django apenas em desenvolvimento (`DEBUG`). Em produção, as fotos ficam no Cloudinary.
- **Frontend em produção:** rotas fora de `api/`, `admin/`, `static/` e `media/` devolvem o `index.html` do React (`Cache-Control: no-cache`); arquivos do build são servidos pelo WhiteNoise.

---

## Mapa Resumido de Endpoints

| Área | Método | Rota | Permissão | Throttle |
|---|---|---|---|---|
| Auth | `GET` | `/api/v1/auth/csrf/` | `AllowAny` | - |
| Auth | `POST` | `/api/v1/auth/login/` | `AllowAny` | `login` |
| Auth | `POST` | `/api/v1/auth/logout/` | `IsAuthenticated` | - |
| Auth | `GET` | `/api/v1/auth/me/` | `IsAuthenticated` | - |
| Operadores | `GET`, `POST` | `/api/v1/operadores/` | `IsAdministrador` | - |
| Operadores | `DELETE` | `/api/v1/operadores/<id>/` | `IsAdministrador` | - |
| Território | `GET` | `/api/v1/territorio/municipios/` | `AllowAny` | - |
| Território | `GET` | `/api/v1/territorio/zonas/` | `AllowAny` | - |
| Coletas | `GET` | `/api/v1/coletas/` | `AllowAny` | - |
| Coletas | `POST` | `/api/v1/coletas/` | `IsTecnico` | - |
| Coletas | `GET` | `/api/v1/coletas/<protocolo>/` | `AllowAny` | - |
| Coletas | `PUT`, `PATCH`, `DELETE` | `/api/v1/coletas/<protocolo>/` | `IsTecnico` | - |
| Semáforo | `GET` | `/api/v1/coletas/<protocolo>/semaforo/` | `AllowAny` | - |
| Semáforo | `GET` | `/api/v1/coletas/zonas/<zona_id>/semaforo/` | `AllowAny` | - |
| Planilhas | `POST` | `/api/v1/planilhas/importar/previa/` | `IsTecnico` | - |
| Planilhas | `POST` | `/api/v1/planilhas/importar/confirmar/` | `IsTecnico` | - |
| Planilhas | `GET` | `/api/v1/planilhas/modelo/` | `IsTecnico` | - |
| Planilhas | `GET` | `/api/v1/planilhas/exportar/` | `IsTecnico` | - |
| Denúncias | `POST` | `/api/v1/denuncias/` | `AllowAny` | `denuncia_publica` |
| Denúncias | `GET` | `/api/v1/denuncias/feed/` | `AllowAny` | - |
| Denúncias | `GET` | `/api/v1/denuncias/protocolo/<protocolo>/` | `AllowAny` | - |
| Denúncias | `GET` | `/api/v1/denuncias/estatisticas/` | `AllowAny` | - |
| Denúncias (Técnico) | `GET` | `/api/v1/denuncias/tecnico/` | `IsTecnico` | - |
| Denúncias (Técnico) | `GET`, `DELETE` | `/api/v1/denuncias/tecnico/<protocolo>/` | `IsTecnico` | - |
| Denúncias (Técnico) | `POST` | `/api/v1/denuncias/tecnico/<protocolo>/status/` | `IsTecnico` | - |
| Denúncias (Técnico) | `PATCH` | `/api/v1/denuncias/tecnico/<protocolo>/zona/` | `IsTecnico` | - |
| Denúncias (Técnico) | `PATCH` | `/api/v1/denuncias/tecnico/<protocolo>/coletas/` | `IsTecnico` | - |
| Painel | `GET` | `/api/v1/painel/dashboard/` | `AllowAny` | - |
| Painel | `GET` | `/api/v1/painel/mapa/` | `AllowAny` | - |

---

## 1. Autenticação e Operadores (`apps/usuarios`)

### `GET /api/v1/auth/csrf/`
- **Permissão:** `AllowAny`
- **Resposta `200`:** `{"detail": "Cookie CSRF definido."}` + cookie `csrftoken`.

### `POST /api/v1/auth/login/`
- **Permissão:** `AllowAny` • **Throttle:** `login`
- **Body (JSON):** `{"email": "tecnico@exemplo.com", "senha": "..."}`
- **Resposta `200`:**
  ```json
  {
    "id": 2,
    "nome": "Técnico Demonstrativo",
    "email": "tecnico@exemplo.com",
    "cpf": "52998224725",
    "perfil": "Técnico",
    "grupos": ["Técnico"],
    "is_active": true,
    "is_root": false,
    "criado_em": "2026-12-08T09:00:00-03:00"
  }
  ```
- **Erros:** `401` credenciais inválidas (mensagem genérica), `403` conta inativa/excluída, `429` limite excedido.

### `POST /api/v1/auth/logout/`
- **Permissão:** `IsAuthenticated`
- **Resposta `204`:** sessão encerrada.

### `GET /api/v1/auth/me/`
- **Permissão:** `IsAuthenticated`
- **Resposta `200`:** mesmo payload de operador retornado no login.

### `GET /api/v1/operadores/`
- **Permissão:** `IsAdministrador`
- **Paginação:** sim (`page`, `page_size`)
- **Resposta `200`:** lista paginada de operadores ativos.

### `POST /api/v1/operadores/`
- **Permissão:** `IsAdministrador`
- **Body (JSON):**
  ```json
  {
    "nome": "Maria Técnica",
    "email": "maria@cbhcm.rn.gov.br",
    "cpf": "529.982.247-25",
    "senha": "SenhaForte@2026!",
    "perfil": "Técnico"
  }
  ```
  `perfil` aceita `"Técnico"` (padrão) ou `"Administrador"`. Senha validada via `AUTH_PASSWORD_VALIDATORS`; e-mail e CPF únicos inclusive entre contas excluídas.
- **Resposta `201`:** dados do operador criado (sem senha).

### `DELETE /api/v1/operadores/<id>/`
- **Permissão:** `IsAdministrador`
- **Comportamento:** exclusão lógica (`is_excluido=True` e `is_active=False`), preservando coletas e pareceres históricos. Bloqueia autoexclusão e exclusão de conta `is_root=True` (`400`).
- **Resposta `204`:** sem conteúdo.

---

## 2. Território (`apps/territorio`)

### `GET /api/v1/territorio/municipios/`
- **Permissão:** `AllowAny`
- **Resposta `200`:** lista de `{id, nome, uf, codigo_ibge, is_demonstrativo}`.

### `GET /api/v1/territorio/zonas/`
- **Permissão:** `AllowAny`
- **Query params:** `municipio_id` (opcional)
- **Resposta `200`:** lista ordenada de `{id, nome, ordem, descricao, municipio_id, municipio_nome, uf, latitude, longitude, is_demonstrativo}`.

---

## 3. Coletas (`apps/coletas`)

> **Privacidade pública:** `GET /api/v1/coletas/` e `GET /api/v1/coletas/<protocolo>/` expõem do responsável/editor apenas `responsavel_nome` / `editada_por_nome` — nunca CPF nem e-mail.

### `GET /api/v1/coletas/`
- **Permissão:** `AllowAny` • **Paginação:** sim
- **Query params:**
  - `zona_id`, `municipio_id` (int)
  - `status_qualidade`: `BOM` | `ATENCAO` | `CRITICO` | `SEM_DADOS`
  - `data_inicio`, `data_fim`: `YYYY-MM-DD`
  - `busca`: busca por protocolo, nome da zona ou município
  - `ordenar`: `data_hora`, `-data_hora` (padrão), `protocolo`, `-protocolo`, `status_qualidade`, `-status_qualidade`
- **Resposta `200`:** lista paginada com resumo da coleta e parâmetros principais.

### `POST /api/v1/coletas/`
- **Permissão:** `IsTecnico`
- **Body (JSON):**
  - Obrigatórios: `zona_coleta_id`, `data_hora` (ISO 8601), `latitude`, `longitude` (dentro da bbox da bacia).
  - Opcionais (todos anuláveis): `temperatura_amostra`, `ph`, `od`, `dbo`, `salinidade`, `turbidez`, `solidos_totais`, `clorofila`, `cot`, `teor_oleos_graxas` (bool), `nitrogenio_total`, `fosforo_total`, `nitrogenio_amoniacal`, `coliformes_termotolerantes` (int), `cianobacterias` (int), `cobre_dissolvido`, `chumbo_total`, `zinco_total`, `niquel_total`, `mercurio_total`, `cadmio_total`, `cromo_total`, `parametros_abaixo_lq` (`{"campo": "<0,01" | "<LD"}`).
- **Resposta `201`:** detalhe completo com `protocolo` (`COL-0001`), `status_qualidade` calculado e `avaliacao_qualidade`.

### `GET /api/v1/coletas/<protocolo>/`
- **Permissão:** `AllowAny`
- **Resposta `200`:** todos os parâmetros, `parametros_abaixo_lq`, `responsavel_nome`, `editada_por_nome` e `avaliacao_qualidade` (status, `parametros_avaliados`, `parametros_nao_conclusivos`, `parametros_fora_do_limite`, `parametros_em_atencao`, `salinidade_fora_escopo`, `motivo` e `detalhes` por parâmetro com `valor`, `limite`, `razao` e `motivo`).

### `PUT` / `PATCH /api/v1/coletas/<protocolo>/`
- **Permissão:** `IsTecnico`
- **Comportamento:** atualiza campos (suporta limpeza explícita de parâmetro com `null`), recalcula `status_qualidade` e registra `editada_por`.
- **Resposta `200`:** detalhe completo atualizado.

### `DELETE /api/v1/coletas/<protocolo>/`
- **Permissão:** `IsTecnico`
- **Comportamento:** exclusão lógica (`is_excluido=True`).
- **Resposta `204`:** sem conteúdo.

### `GET /api/v1/coletas/<protocolo>/semaforo/`
- **Permissão:** `AllowAny`
- **Query params:** `uso` (opcional: `banho` | `hortalica_crua` | `pesca` | `dessedentacao`).
- **Comportamento:** avalia a coleta contra a classe mínima CONAMA 357/2005 de cada uso (`hortalica_crua` = Classe 1; `banho` = Classe 2; `pesca` e `dessedentacao` = Classe 3). Retorna `SEM_DADOS` (nunca `VERDE`) se faltar parâmetro obrigatório do uso, se algum obrigatório for não conclusivo (`<LD`/`<LQ` acima do limite), se `salinidade > 0,5‰` ou se a coleta tiver mais de `90` dias.
- **Resposta `200` (todos os usos):**
  ```json
  {
    "coleta_protocolo": "COL-0001",
    "coleta_data_hora": "2026-12-03T09:30:00-03:00",
    "zona_id": 1,
    "zona": "Centro",
    "idade_coleta_dias": 5,
    "coleta_desatualizada": false,
    "dias_max_coleta_recente": 90,
    "aviso": "Avaliação indicativa baseada na CONAMA 357/2005. Não substitui laudo oficial de potabilidade ou balneabilidade.",
    "usos": [
      {
        "uso": "banho",
        "uso_nome": "Banho e recreação de contato primário",
        "classe_minima": 2,
        "status": "VERDE",
        "motivo": "Dentro dos limites da Classe 2 para banho e recreação de contato primário.",
        "idade_coleta_dias": 5,
        "coleta_desatualizada": false,
        "parametros_obrigatorios_faltantes": [],
        "parametros_fora_do_limite": [],
        "parametros_em_atencao": [],
        "aviso": "Avaliação indicativa baseada na CONAMA 357/2005. Não substitui laudo oficial de potabilidade ou balneabilidade."
      }
    ]
  }
  ```
  Quando `?uso=<codigo>` é informado, devolve diretamente o objeto daquele uso.

### `GET /api/v1/coletas/zonas/<zona_id>/semaforo/`
- **Permissão:** `AllowAny`
- **Query params:** `uso` (opcional: `banho` | `hortalica_crua` | `pesca` | `dessedentacao`).
- **Comportamento:** avalia o semáforo usando a coleta ativa mais recente da zona (retornando `SEM_DADOS` se a zona ainda não possuir coleta ativa).
- **Resposta `200`:** mesma estrutura consolidada com `usos` (lista de 4 usos, ou de 1 uso quando filtrado por `?uso=`).

---

## 4. Planilhas (`apps/planilhas`)

Todos os endpoints de planilhas exigem **`IsTecnico`**.

### `POST /api/v1/planilhas/importar/previa/`
- **Content-Type:** `multipart/form-data` • **Campo:** `arquivo` (`.csv` ou `.xlsx`)
- **Comportamento:** validação sem estado (dry-run, nada é gravado).
- **Resposta `200`:**
  ```json
  {
    "totais": {"lidas": 10, "validas": 9, "com_erro": 1, "com_aviso": 1},
    "colunas_ignoradas": ["Observacao"],
    "erros": [{"linha": 4, "coluna": "protocolo", "mensagem": "..."}],
    "avisos": [{"linha": 2, "coluna": "turbidez", "mensagem": "..."}]
  }
  ```

### `POST /api/v1/planilhas/importar/confirmar/`
- **Content-Type:** `multipart/form-data` • **Campo:** `arquivo` (`.csv` ou `.xlsx`)
- **Comportamento:** revalida tudo e importa as linhas válidas em uma única transação atômica, atribuindo `responsavel` ao usuário logado.
- **Resposta `201`:** `{"importadas", "ignoradas", "protocolos", "totais", "colunas_ignoradas", "erros", "avisos"}`.

### `GET /api/v1/planilhas/modelo/`
- **Resposta `200`:** download de `modelo_coletas.xlsx` com abas `Coletas`, `Instruções` e `Zonas`.

### `GET /api/v1/planilhas/exportar/`
- **Query params:** `formato` (`xlsx` padrão ou `csv`), `data_inicio`, `data_fim`, `zona_id`, `municipio_id`, `status_qualidade`.
- **Resposta `200`:** download de `coletas.xlsx` ou `coletas.csv` (separador `;`, UTF-8 com BOM), excluindo coletas removidas e exibindo `<LQ`/`<LD` a partir de `parametros_abaixo_lq`.

---

## 5. Denúncias (`apps/denuncias`)

### Categorias e Status
- **Categorias:** `DESCARTE_IRREGULAR_LIXO`, `ESGOTO_CLANDESTINO`, `DEJETOS_INDUSTRIAIS_RURAIS`, `MAU_CHEIRO_ESPUMA`, `MORTANDADE_PEIXES`, `OUTRO`.
- **Status:** `RECEBIDA`, `EM_ANALISE`, `ENCAMINHADA`, `RESOLVIDA` *(terminal)*, `ARQUIVADA` *(terminal)*, `SEM_MELHORA` *(terminal)*.
- **Transições permitidas:**
  - `RECEBIDA` → `EM_ANALISE`, `ARQUIVADA`
  - `EM_ANALISE` → `ENCAMINHADA`, `RESOLVIDA`, `ARQUIVADA`, `SEM_MELHORA`
  - `ENCAMINHADA` → `RESOLVIDA`, `ARQUIVADA`, `SEM_MELHORA`
  - Desfechos finais (`RESOLVIDA`, `ARQUIVADA`, `SEM_MELHORA`) exigem `parecer` não vazio.

### Endpoints Públicos (`AllowAny`)

#### `POST /api/v1/denuncias/`
- **Throttle:** `denuncia_publica` • **Content-Type:** `multipart/form-data`, `application/x-www-form-urlencoded` ou `application/json`
- **Campos:** `categoria`, `descricao`, `local_descritivo`, `endereco` (opc.), `referencia` (opc.), `latitude` (opc.), `longitude` (opc.), `data_ocorrencia` (opc., não futura), `foto` (opc., JPEG/PNG/WEBP até 5 MB; reencodada sem EXIF e gravada com nome UUID).
- **Anonimato:** nenhum dado pessoal, IP ou user-agent é armazenado. A `zona_coleta` é inferida automaticamente pelo centroide mais próximo (Haversine).
- **Resposta `201`:** `{"protocolo": "DEN-2026-0001", "status": "RECEBIDA", "criado_em": "..."}`.

#### `GET /api/v1/denuncias/feed/`
- **Paginação:** sim • **Query params:** `categoria`, `status`
- **Privacidade:** retorna apenas denúncias ativas em `EM_ANALISE`, `ENCAMINHADA`, `RESOLVIDA` e `SEM_MELHORA` (nunca `RECEBIDA` nem `ARQUIVADA`). Whitelist estrita por item: `protocolo`, `categoria`, `descricao`, `foto` (URL), `local_descritivo`, `status`, `data_ocorrencia`, `criado_em`, `atualizado_em`, `zona`. Nunca devolve `endereco`, `referencia`, coordenadas exatas nem `parecer`.

#### `GET /api/v1/denuncias/protocolo/<protocolo>/`
- **Privacidade:**
  - Em `RECEBIDA` ou `ARQUIVADA`: retorna apenas `protocolo`, `categoria`, `status`, `criado_em`, `atualizado_em`, `datas_transicoes` (`[{status, data}]`, sem parecer/autor).
  - Após triagem (`EM_ANALISE`, `ENCAMINHADA`, `RESOLVIDA`, `SEM_MELHORA`): adiciona `descricao`, `foto`, `local_descritivo`, `data_ocorrencia`, `zona`.
  - Protocolo inexistente ou excluído retornam `404` idêntico.

#### `GET /api/v1/denuncias/estatisticas/`
- **Resposta `200`:** `totais_por_status` (apenas os 4 status públicos), `total_publico`, `tempo_medio_primeiro_retorno_horas` (ou `null`), `casos_resolvidos_antes_depois` (apenas `RESOLVIDA` com ambas coletas ativas e `comparacao_parametros`) e `referencia_em`.

### Endpoints Técnicos (`IsTecnico`)

- **`GET /api/v1/denuncias/tecnico/`**: fila paginada com filtros `status`, `categoria`, `zona_id`, `data_inicio`, `data_fim`, `protocolo`.
- **`GET /api/v1/denuncias/tecnico/<protocolo>/`**: detalhe completo (inclui `endereco`, `referencia`, `latitude`, `longitude`, `coleta_referencia_protocolo`, `coleta_verificacao_protocolo` ativas e `historico_status` com `parecer` e `autor_nome`).
- **`POST /api/v1/denuncias/tecnico/<protocolo>/status/`**: body `{"status", "parecer"?, "zona_coleta_id"?}` → atualiza status e grava `HistoricoStatus` atomicamente (`200`).
- **`PATCH /api/v1/denuncias/tecnico/<protocolo>/zona/`**: body `{"zona_coleta_id": int | null}` → corrige zona da denúncia (`200`).
- **`PATCH /api/v1/denuncias/tecnico/<protocolo>/coletas/`**: body `{"coleta_referencia"?: protocolo|null, "coleta_verificacao"?: protocolo|null}` → associa antes/depois validando atividade, zona e `verificacao.data_hora > referencia.data_hora` (`200`).
- **`DELETE /api/v1/denuncias/tecnico/<protocolo>/`**: soft delete (`204`).

---

## 6. Painel da Bacia e Mapa (`apps/painel`)

### `GET /api/v1/painel/dashboard/`
- **Permissão:** `AllowAny`
- **Query params:** `data_inicio`, `data_fim` (`YYYY-MM-DD`), `municipio_id`, `zona_id`, `parametro` (opcional, qualquer parâmetro numérico para a série). O frontend usa por padrão o último trimestre (90 dias).
- **Resposta `200`:**
  - `qualidade_geral`: `total_coletas`, `total_avaliadas`, `total_bom`, `total_atencao`, `total_critico`, `total_sem_dados`, `taxa_conformidade` (`(BOM + ATENCAO) / total_avaliadas`, `null` se 0 avaliadas), `taxa_apenas_bom`, `ultima_coleta_em`, `coletas_com_abaixo_lq`, `coletas_salinidade_fora_escopo`.
  - `comparacao_periodo_anterior`: janela imediatamente anterior de mesma duração quando `data_inicio` e `data_fim` são informados (`variacao_taxa_conformidade`, `variacao_taxa_apenas_bom` e `medias_parametros` do período anterior; vazio/`null` se indisponível).
  - `medias_parametros`: por parâmetro numérico, média/mínimo/máximo apenas de valores exatos + `qtd_exatos`, `qtd_abaixo_lq`, `tem_valores_abaixo_lq`.
  - `agrupamento_serie`: `"dia"` ou `"semana"`. As séries são semanais quando o período (ou, sem período, a amplitude das coletas) passa de 45 dias; nesse caso `data` é a segunda-feira da semana.
  - `serie_evolucao`: agregação diária ou semanal de status e conformidade ordenada no fuso `America/Fortaleza`.
  - `parametro_serie` e `serie_parametro`: quando `?parametro=` é informado, série diária ou semanal (`data`, `media`, `qtd_exatos`, `qtd_abaixo_lq`) excluindo valores `<LQ` da média; caso contrário `null`.
  - `possui_dados_demonstrativos`: `true` se alguma coleta do período veio do `seed_demo` (usado no selo de transparência).
  - `top_parametros_criticos`: ranking de parâmetros com mais ocorrências fora do limite.

### `GET /api/v1/painel/mapa/`
- **Permissão:** `AllowAny`
- **Query params:** `municipio_id`, `modo` (`agua` | `denuncias` | `combinado`, padrão `combinado`), `data_inicio`, `data_fim`, `categoria_denuncia`, `status_denuncia`, `status_qualidade`, `parametro`, `uso` (código de `RegraUsoAgua`: `pesca`, `banho`, `dessedentacao`, `hortalica_crua`; inválido → `400`).
- **Privacidade:** utiliza exclusivamente o **centroide da zona** (nunca coordenadas exatas de denúncias) e contabiliza apenas denúncias públicas triadas (`EM_ANALISE`, `ENCAMINHADA`, `RESOLVIDA`, `SEM_MELHORA`).
- **Uso da água:** com `?uso=`, cada zona traz `uso_agua` com o semáforo daquele uso (`status` `VERDE`/`AMARELO`/`VERMELHO`/`SEM_DADOS`, `motivo`, `aviso`…), calculado sobre a coleta mais recente da zona e independente do período. Coleta com mais de 90 dias nunca é `VERDE`. Sem `?uso=` ou com `modo=denuncias`, `uso_agua` é `null`.
- **Resposta `200`:** `referencia_em`, `modo`, `uso`, `possui_dados_demonstrativos`, `dias_max_coleta_recente` (`90`), `total_coletas`, `total_denuncias_publicas`, `denuncias_sem_zona`, `zonas_sem_centroide` e lista `zonas` com `centroide`, `tem_centroide`, resumo da última coleta (`coleta_desatualizada`, `parametros_fora_do_limite`) e contagem agregada de denúncias.

## 7. Bot do Telegram (`apps/bot`)

Token em `TELEGRAM_BOT_TOKEN`. Os handlers chamam diretamente os services de denúncia.

- **Desenvolvimento:** long polling, `python manage.py bot_telegram` (processo separado).
- **Produção:** webhook no próprio serviço web. `python manage.py bot_webhook` (roda no start do Render) aponta o bot para `<RENDER_EXTERNAL_URL>/api/v1/bot/webhook/`.

### `POST /api/v1/bot/webhook/`

Uso exclusivo do Telegram; não é chamado pelo frontend.

- **Autenticação:** cabeçalho `X-Telegram-Bot-Api-Secret-Token`, igual ao segredo derivado de `TELEGRAM_WEBHOOK_SECRET` (SHA-256 em hexadecimal). Sem CSRF.
- **Respostas:** `200` (update aceito; erros internos também respondem `200` para o Telegram não reenviar), `400` (corpo não é um objeto JSON), `403` (segredo ausente ou errado), `404` (bot sem `TELEGRAM_BOT_TOKEN` ou sem `TELEGRAM_WEBHOOK_SECRET`), `405` (método diferente de `POST`).
- Nada do update é registrado em log.

- `/start`, `/relatar` ou `/denunciar` (mantido por compatibilidade): categoria (botões) → descrição → localização nativa do Telegram (opcional; fora da bacia é recusada) ou local aproximado em texto → foto (opcional) → protocolo `DEN-AAAA-NNNN`. Registro com `canal=TELEGRAM` pelo mesmo `registrar_denuncia` do site.
- `/status <protocolo>`: mesma whitelist pública de `GET /api/v1/denuncias/protocolo/<protocolo>/`.
- `/cancelar`: encerra sem registrar.
- **Anonimato:** nenhum identificador do Telegram é persistido nem registrado em log; limite de 5 denúncias por conversa por hora, mantido só em memória.


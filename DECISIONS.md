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

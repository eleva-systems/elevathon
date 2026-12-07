# ÁguaClara CM — Monitoramento Integrado da Bacia do Rio Ceará-Mirim (RN)

MVP funcional completo de plataforma cívica e geoespacial para apoiar o **Comitê da Bacia Hidrográfica do Rio Ceará-Mirim (CBH-CM)**, unificando qualidade da água, saneamento municipal (Censo IBGE 2022 e SINISA 2024), importação/exportação de planilhas e canal público de denúncias ambientais com incentivo simulado na conta de água.

> **Nome configurável:** altere `NEXT_PUBLIC_APP_NAME` no arquivo `.env` ou edite `src/config/app.ts` (`APP_CONFIG.name`).

---

## Arquitetura de Pastas

```text
prisma/
  schema.prisma                    # Modelagem SQLite (pronta para migração PostgreSQL/Supabase)
  seed.ts                          # Script CLI opcional de seed (há seed automático na inicialização)
src/
  config/app.ts                    # Constantes globais (nome do app, limites da bacia, programa de desconto)
  data/basinGeo.ts                 # Contorno da bacia, traçado do Rio Ceará-Mirim e polígonos dos 16 municípios
  lib/
    prisma.ts                      # Singleton PrismaClient
    auth.ts                        # JWT (jose) + cookie HttpOnly + hash bcryptjs + RBAC
    apiGuard.ts                    # Guards de autorização para API Routes (requireOperator / requireAdminUser)
    utils.ts                       # Motor dinâmico de criticidade de parâmetros, máscaras e validação real de CPF
  services/dataRepository/
    types.ts                       # Contratos DTO públicos e restritos (separando PII do portal público)
    seedData.ts                    # Dados simulados realistas (16 municípios, 5 parâmetros, 16 pontos, 8 denúncias)
    ensureSeeded.ts                # Seed automático idempotente na primeira execução
    index.ts                       # Repositório desacoplado (ponto único para futura troca por IGARN/IDEMA/Postgres)
  app/
    page.tsx                       # Painel público + Mapa interativo travado na bacia
    denunciar/page.tsx             # Canal público de denúncias (sem login, mobile-first, GPS/minimapa + foto)
    acompanhar/page.tsx            # Consulta pública de protocolo + linha do tempo + cupom de desconto
    login/page.tsx                 # Login técnico com botões rápidos de demonstração (TI e Operador)
    admin/page.tsx                 # Área autenticada (CRUD, Saneamento, Planilhas, Moderação, Parâmetros, Usuários)
    api/
      public/                      # Rotas públicas (sem vazamento de PII nem lista de denúncias)
      auth/                        # Login, logout e sessão atual
      points/, analyses/, municipalities/, complaints/, spreadsheets/  # Rotas autenticadas (OPERADOR_CRUD + TI_ADMIN)
      admin/                       # Rotas exclusivas de Equipe de TI (TI_ADMIN)
```

---

## Execução Local

```bash
npm install
npx prisma generate
npx prisma db push
npm run dev
```

Acesse `http://localhost:3000`. O banco SQLite (`prisma/dev.db`) é populado automaticamente na primeira requisição com:
- **16 municípios** da Bacia do Rio Ceará-Mirim (incluindo **Lajes** com nota provisória *"Inclusão provisória — validar com CBH-CM/IGARN"*);
- **5 parâmetros laboratoriais dinâmicos** iniciais (Coliformes Termotolerantes, pH, Turbidez, Oxigênio Dissolvido e IQA);
- **16 pontos de monitoramento** com **4 coletas históricas** cada (64 análises);
- **8 denúncias simuladas** em diferentes status (`RECEBIDA`, `EM_ANALISE`, `VALIDADA`, `DESCONTO_LIBERADO`, `INDEFERIDA`).

---

## Credenciais de Demonstração (MVP)

| Perfil | E-mail | Senha | Permissões |
| --- | --- | --- | --- |
| **Equipe de TI (`TI_ADMIN`)** | `admin@aguaclara.rn.gov.br` | `Admin@2026` | Macro: usuários/papéis, catálogo dinâmico de parâmetros, auditoria, mapa de denúncias e todo CRUD |
| **Operador (`OPERADOR_CRUD`)** | `operador@aguaclara.rn.gov.br` | `Operador@2026` | CRUD de pontos/análises/saneamento, planilhas (`.xlsx`/`.csv`) e moderação de denúncias |

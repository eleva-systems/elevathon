# Contexto para a apresentação: Águas Claras

> Cole este texto no Claude e anexe `frontend/public/brand/emblema.svg` (ou `frontend/public/android-chrome-512x512.png`), `frontend/public/brand/og-banner.png` e prints do site. Peça: "Gere uma apresentação em PowerPoint para o pitch do hackathon, seguindo a identidade visual descrita abaixo."

## 1. O que é

**Águas Claras** é uma plataforma web de monitoramento participativo da qualidade da água da **Bacia do Rio Ceará-Mirim (RN)**, criada no hackathon **Elevathon** (IFRN, org. eleva-systems). Ela junta duas fontes:

1. **Dados técnicos:** coletas de qualidade da água lançadas por técnicos (individualmente ou por planilha) e avaliadas automaticamente pela **Resolução CONAMA 357/2005, Classe 2**.
2. **Participação da população:** relatos anônimos de poluição feitas pelo **site** ou por um **bot do Telegram**, triadas pela equipe técnica.

O resultado aparece num **painel público** e num **mapa do rio** com linguagem acessível para moradores, pescadores e agricultores: "Onde posso pescar?", "Onde posso tomar banho?", "Irrigação (hortaliças cruas)".

- Site no ar: https://aguas-claras.onrender.com
- Frase do site: "Uma bacia. Nosso cuidado." Monitoramento do Rio Ceará-Mirim no RN, em apoio ao CBH-CM (Comitê da Bacia Hidrográfica).

> **Vocabulário:** a plataforma usa **"relato"** (e "relatar") no lugar de "denúncia", um termo mais leve e acolhedor para a comunidade. Use "relato" em todos os slides.

## 2. Problema e público

- **Problema:** os dados de qualidade da água existem (IGARN, SEMARH), mas ficam espalhados, em linguagem técnica e sem retorno para a comunidade. Quem vê poluição no rio não tem um canal simples e anônimo para avisar.
- **Público:**
  - **População** (moradores ribeirinhos, pescadores, banhistas, agricultores): consulta o painel e o mapa e faz denúncias anônimas, sem cadastro.
  - **Técnicos:** cadastram e editam coletas, importam/exportam planilhas, analisam denúncias e dão parecer.
  - **Administrador:** gerencia operadores (técnicos).

## 3. Funcionalidades (14 casos de uso, CDU-001 a CDU-014)

**Área pública (sem login)**
- **Painel da Bacia:** indicadores do último trimestre (90 dias, validade de uma coleta), série semanal, semáforo por trecho do rio, resumo das denúncias.
- **Mapa de monitoramento:** traçado real do rio, com os três trechos de coleta em ordem rio abaixo (Montante → Centro → Jusante) e o recado "o que acontece rio acima chega aos trechos abaixo". Filtros por município, parâmetro, período, zona, categoria e status da denúncia.
- **"Onde posso...?":** semáforo por uso da água (pesca, banho, irrigação de hortaliças cruas). Uma coleta com mais de 90 dias nunca é mostrada como "boa".
- **Feed de denúncias** públicas triadas e **consulta por protocolo** (`DEN-AAAA-NNNN`).
- **Denúncia anônima pelo site:** categoria, descrição, local no mapa (validado dentro da bacia) e foto opcional.

**Bot do Telegram**
- `/relatar`: categoria por botões, descrição, localização nativa do Telegram (ou local em texto) e foto. Devolve o protocolo.
- `/status <protocolo>`: acompanha a denúncia. `/cancelar`: encerra a conversa.
- A denúncia do bot cai no mesmo fluxo de triagem do site.

**Área da equipe (login)**
- Coletas: cadastrar, editar e excluir (exclusão lógica), com avaliação automática CONAMA.
- Planilhas: modelo para download, importação com prévia e confirmação, e exportação.
- Denúncias: triagem com fluxo de status (Recebida → Em análise → Encaminhada → Resolvida / Arquivada / Sem melhora). Desfecho final exige parecer.
- Administração de operadores.

**Categorias de denúncia:** descarte irregular de lixo, esgoto clandestino, dejetos industriais/rurais, mau cheiro/espuma, mortandade de peixes, outro.

**22 parâmetros monitorados**, entre eles: pH, oxigênio dissolvido, DBO, turbidez, coliformes termotolerantes, cianobactérias, fósforo e nitrogênio, óleos e graxas, e metais (cobre, chumbo, zinco, níquel, mercúrio, cádmio, cromo).

## 4. Diferenciais para destacar

- **Linguagem acessível:** o semáforo responde a perguntas do dia a dia, não só a limites técnicos.
- **Dados reais de geografia:**
  - traçado do rio a partir do **SIGHMA-RN/SEMARH** (base ANA 2023) no alto curso e do **OpenStreetMap** no baixo curso, a até ~10 m do leito real;
  - trechos de coleta alinhados a pontos de monitoramento do **IGARN**: **Poço Branco** (Montante), **Taipu** (Centro) e **Ceará-Mirim** (Jusante, foz).
- **Privacidade por padrão:**
  - denúncia 100% anônima: o bot não guarda nome, telefone nem usuário do Telegram;
  - o mapa público **nunca mostra a coordenada exata** de uma denúncia, só agregados por trecho.
- **Dois canais de denúncia:** site e Telegram, com o mesmo protocolo e a mesma triagem.
- **Transparência:** dados de demonstração são sempre sinalizados como tal.

## 5. Tecnologia

- **Backend:** Python 3.12, Django 5.2 LTS, Django REST Framework, pandas/openpyxl (planilhas), python-telegram-bot.
- **Frontend:** React + TypeScript, Vite, Tailwind CSS, Leaflet (mapa).
- **Deploy:** Render.com. Um único serviço serve a API e o site, com PostgreSQL, fotos no Cloudinary e o bot via webhook. Plano gratuito.
- **Qualidade:** 127 testes automatizados, também validados em PostgreSQL. Lint (ruff) e checagem de tipos.
- **Segurança:** HTTPS com HSTS, sessão e CSRF, limite de requisições, segredos só em variáveis de ambiente.

## 6. Identidade visual (seguir nos slides)

**Nome:** Águas Claras. **Subtítulo:** Bacia do Rio Ceará-Mirim. **Tom:** claro, limpo, acolhedor e cívico, com azul de água e céu.

**Paleta**

| Uso | Cor |
|---|---|
| Marca (principal) | `#0284c7` |
| Marca escura (títulos, botões em foco) | `#0369a1` |
| Marca mais escura (texto sobre fundo claro) | `#075985` |
| Azul profundo (fundos de destaque) | `#0c4a6e` |
| Céu (gradientes, ícones) | `#0ea5e9` |
| Rio (linha do rio no mapa) | `#1565c0` |
| Verde-água (acento) | `#0f766e` / `#0d9488` |
| Fundo suave azul | `#e0f2fe` |
| Fundo gelo | `#f0f9ff` |
| Superfície/fundo da página | `#f8fafc` |
| Alerta | `#f59e0b` |

- **Gradiente da marca:** do céu `#0ea5e9` ao azul `#0284c7` / `#0369a1`, usado em banners.
- **Semáforo da qualidade da água**, usado só para status e nunca como cor decorativa: **Boa** = verde, **Atenção** = laranja, **Crítica** = vermelho, **Sem dados** = cinza.
- **Tipografia:** **Inter** (sans-serif), com números tabulares nos indicadores.
- **Logo:** emblema de gota d'água com ondas, em azul, num quadrado arredondado. Arquivos em `frontend/public/brand/emblema.svg`, `frontend/public/favicon.svg` e `frontend/public/android-chrome-512x512.png`. O banner de compartilhamento está em `frontend/public/brand/og-banner.png`.
- **Estilo da interface:** cards brancos com cantos bem arredondados, bordas finas cinza-azuladas, muito respiro, ilustração de rio com ondas nos banners, chips/pílulas para filtros, menu lateral claro com o item ativo em azul suave.
- **Acessibilidade:** contraste de texto mínimo de 4,5:1 (WCAG AA). Manter o mesmo cuidado nos slides.

## 7. Roteiro sugerido de slides (8 a 10)

1. **Capa:** logo, "Águas Claras", "Monitoramento participativo da Bacia do Rio Ceará-Mirim", nome da equipe e do hackathon.
2. **O problema:** dados espalhados e técnicos, e população sem canal para avisar sobre poluição.
3. **A solução:** painel e mapa públicos, denúncia anônima por site e Telegram, e área técnica.
4. **Como funciona:** fluxo coleta → avaliação CONAMA → semáforo, e denúncia → triagem → status público.
5. **"Onde posso pescar? Tomar banho? Irrigar?":** o semáforo por uso da água (print do mapa).
6. **O rio de verdade:** traçado SIGHMA + OpenStreetMap e trechos alinhados aos pontos do IGARN (Poço Branco, Taipu, Ceará-Mirim).
7. **Denúncia pelo Telegram:** prints da conversa do bot e do protocolo.
8. **Privacidade e confiança:** anonimato, sem coordenada exata no mapa, dados de demonstração sinalizados.
9. **Tecnologia e qualidade:** stack, deploy no Render, 127 testes.
10. **Próximos passos e chamada:** integração com os dados abertos do IGARN/SEMARH, parceria com o CBH-CM, mais pontos de coleta. Termine com a URL do site e o QR code.

## 8. Roteiro da demonstração ao vivo

1. Abrir https://aguas-claras.onrender.com **uns minutos antes**: o plano gratuito dorme, e a primeira visita leva ~50 s.
2. Painel → Mapa → "Onde posso pescar?".
3. Fazer uma denúncia pelo bot do Telegram, com localização e foto, e mostrar o protocolo.
4. Entrar como técnico (`tecnico.demo@aguaclara.local`) e mostrar a denúncia chegando para triagem.

## 9. A preencher antes de gerar

- Nome da equipe e integrantes.
- @ do bot do Telegram.
- Prints: painel, mapa, conversa do bot, tela de triagem.

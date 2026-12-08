---
name: llm-council
description: Submete uma decisão complexa a um conselho de cinco subagentes com estilos de raciocínio opostos (cético, primeiros princípios, expansionista, forasteiro e executor), seguido de revisão anônima por pares e veredito de um presidente. Use quando o usuário pedir conselho, council, segunda opinião, análise de trade-offs ou decisão de arquitetura, produto ou risco; não use para perguntas factuais, tarefas mecânicas ou quando faltar contexto essencial.
---

# Conselho de LLMs

Adaptação da metodologia **LLM Council**, proposta por Andrej Karpathy e popularizada por Ole Lehmann. A ideia é trocar a resposta única por atrito construtivo: cinco perspectivas independentes respondem à mesma pergunta, revisam umas às outras às cegas e um presidente sintetiza o que sobreviveu à crítica.

Use esta skill quando a pergunta for complexa e houver trade-offs reais. Não use para perguntas factuais, tarefas mecânicas ou quando a resposta depende de informação que só o usuário tem — nesse caso, peça o dado antes de gastar subagentes.

## Custo esperado

- **Modo completo (padrão):** 5 conselheiros + 5 revisores + 1 presidente = 11 subagentes.
- **Modo econômico:** 5 conselheiros + 1 revisor + 1 presidente = 7 subagentes. Use apenas se o usuário pedir explicitamente ou se a pergunta for moderada.
- Avise o usuário qual modo será usado e por quê.

## 1. Coletar contexto e neutralizar a pergunta

1. Leia o `AGENTS.md` e, se existirem, `CLAUDE.md`/`GEMINI.md` e os documentos relevantes em `doc/`.
2. Leia apenas o código, issue ou diff necessário para entender a decisão. Não despeje o repositório inteiro no prompt.
3. Remova do contexto: segredos, tokens, dados pessoais, `.env` e informações que não sejam necessárias para decidir. Se a pergunta depender de dados sensíveis, anonimize-os.
4. Reescreva a dúvida como um **prompt neutro**, sem revelar a conclusão desejada nem a sua opinião:

   ```text
   Pergunta: <a decisão a ser tomada>
   Contexto: <fatos relevantes, restrições e o que já foi tentado>
   Critérios de decisão: <prazo, custo, manutenção, segurança, escopo>
   Desconhecido: <o que ainda não se sabe>
   ```

5. Se a pergunta estiver ambígua ou faltar um dado que muda a decisão, faça no máximo duas perguntas objetivas ao usuário e pare. Não execute o conselho com premissas inventadas.

## 2. Rodada 1 — os cinco conselheiros em paralelo

Dispare os cinco subagentes **simultaneamente**, cada um recebendo o prompt neutro e o template do seu papel, conforme [references/papeis.md](references/papeis.md).

- OpenCode: uma chamada de `subagent` com `agent: general` por conselheiro, no mesmo bloco.
- Claude Code: uma chamada da ferramenta `Task` (`general-purpose`) por conselheiro, na mesma mensagem.
- Antigravity ou outra ferramenta: use o mecanismo equivalente de agentes paralelos.

Os conselheiros não podem ver as respostas uns dos outros. O **Forasteiro** é a exceção deliberada: recebe só a pergunta neutra, sem o contexto do projeto, para apontar pontos cegos e jargão.

Se um subagente falhar, registre a falha e siga com os demais. Não invente a resposta faltante.

## 3. Rodada 2 — anonimização e revisão por pares

1. Rotule as respostas como **A, B, C, D, E** em ordem aleatória — nunca na ordem dos papéis.
2. Remova nomes de papel, marcas de autoria e qualquer referência que permita identificar o autor.
3. Se o modo for completo, dispare cinco revisores em paralelo. Cada um recebe todas as respostas anônimas, o prompt de revisão de [references/papeis.md](references/papeis.md) e a lente do seu papel da rodada 1; a lente muda o que ele prioriza, mas não revela a autoria. No modo econômico, dispare um único revisor sem lente de papel.
4. Cada revisor entrega: concordâncias, discordâncias com justificativa, erro factual ou lógico por resposta, pontos cegos, nota de 1 a 5 e qual resposta deveria ancorar a decisão.
5. Guarde o mapa A–E → papel apenas para a transcrição final; não o envie aos revisores.

## 4. Rodada 3 — veredito do presidente

Dispare um subagente sintetizador (`general`) com o prompt neutro, as respostas anônimas e as revisões. O presidente **não** recebe o mapa de autoria.

Ele deve entregar, conforme o template em [references/papeis.md](references/papeis.md):

- veredito direto;
- pontos de consenso;
- divergências reais e qual evidência decidiria cada uma;
- pontos cegos encontrados;
- recomendação final fundamentada;
- próximo passo prático, com no máximo três ações;
- confiança e condições para reverter a decisão;
- o que não foi possível avaliar.

Não faça média das opiniões. Pese evidências, critérios declarados e o que resistiu à revisão.

## 5. Entregar relatório e transcrição

Crie a pasta `doc/conselhos/AAAA-MM-DD-<slug>/`, com slug em minúsculas, sem acentos e com hífens.

- `transcricao.md`: pergunta neutra, contexto usado, respostas completas de cada papel (com autoria revelada), mapa A–E, revisões anônimas e veredito do presidente.
- `relatorio.html`: relatório visual autocontido, gerado a partir de [assets/relatorio.html](assets/relatorio.html), com CSS embutido e sem dependências externas.

Regras dos entregáveis:

- Escape todo conteúdo dinâmico no HTML para evitar injeção.
- Não inclua segredos nem dados sensíveis em nenhum dos arquivos.
- No relatório visual, aplique as orientações da skill `unslop`: sem gradientes chamativos, brilhos, emojis em rótulos ou aparência genérica de IA.
- Mantenha o HTML legível, responsivo e com contraste adequado.

Ao final, responda no chat apenas com o veredito resumido, o nível de confiança e os caminhos dos dois arquivos. Não cole o relatório inteiro na conversa.

## Limitações

- Se a ferramenta não oferecer subagentes, avise o usuário, execute os papéis em sequência com separação explícita e registre a limitação na transcrição.
- O conselho não substitui validação humana, testes ou revisão de segurança em decisões críticas.
- Não use a skill para justificar uma decisão já tomada: se o prompt neutro não puder ser escrito sem induzir a resposta, pare e reformule.

# Agendador externo (cron-job.org)

**Por quê:** o agendamento do GitHub Actions (`schedule`) atrasa horas e pula disparos em repositórios com pouca atividade (medido em 07-09/12/2026: digest das 7h rodou às ~19h; Projuris, previsto a cada 2 h, rodou ~2 vezes por dia). O cron-job.org (gratuito) dispara no horário certo, com fuso de Brasília.

**Como funciona:** o cron-job.org só faz chamadas HTTP (plano gratuito: timeout máximo de **30 s** por chamada).
- Rotinas curtas (orçamento, PTAX, catálogo de modelos): chama direto a Vercel (`/api/cron/<rotina>`), que responde em poucos segundos.
- Projuris e DJEN: chama a API do GitHub para disparar o workflow "Rotinas agendadas" (`workflow_dispatch`). O Projuris roda direto no Actions (sem o limite de 300 s da Vercel); o DJEN o Actions repassa à Vercel e espera até 330 s (a API do CNJ bloqueia os IPs do GitHub, mas não os da Vercel).
- Digest de prazos: **não agendado** enquanto o e-mail (SMTP) não for usado; quando for, cadastrar as variáveis `SMTP_*` na Vercel e criar o job (`0 7 * * 1-5`, GET `/api/cron/digest`).
- DataJud e Domicílio: fora (não estão sendo usados); seguem disponíveis para disparo manual no workflow.

## 1. Conta
Criar conta gratuita em https://cron-job.org e, em *Settings*, definir o fuso **America/Sao_Paulo**.

## 2. Token do GitHub (só para o Projuris)
GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate:
- Repository access: **Only select repositories** → `paulosds2318/FocoJur`
- Permissions → Repository permissions → **Actions: Read and write** (nada mais)
- Validade: 1 ano (anotar a data de renovação; quando vencer, o Projuris deixa de ser disparado).

O token só vai no cabeçalho do cron-job.org. Nunca no repositório nem no chat.

## 3. Jobs cadastrados (fuso America/Sao_Paulo)

| Job | Destino | Expressão | Resposta esperada |
|---|---|---|---|
| Projuris | POST GitHub, corpo `{"ref":"main","inputs":{"job":"projuris"}}` | `15 6,8,10,12,14,16,18,20 * * 1-5` | 204 |
| djen | POST GitHub, corpo `{"ref":"main","inputs":{"job":"djen"}}` | `0 * * * *` | 204 |
| orçamento | GET `https://focojur.vercel.app/api/cron/budget-check` | `*/15 * * * *` | 200 |
| ptax | GET `https://focojur.vercel.app/api/cron/ptax` | `30 13 * * 1-5` | 200 |
| catálogo de modelos | GET `https://focojur.vercel.app/api/cron/model-catalog` | `0 6 * * *` | 200 |

- **Jobs do GitHub:** URL `https://api.github.com/repos/paulosds2318/FocoJur/actions/workflows/cron.yml/dispatches`, método POST, cabeçalhos `Authorization: Bearer <TOKEN_DO_GITHUB>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, `Content-Type: application/json`. Token fine-grained só deste repositório, permissão Actions: Read and write; validade 1 ano (criado em 09/12/2026, **vence em 09/12/2027**: renovar, senão Projuris e DJEN deixam de ser disparados).
- **Jobs da Vercel:** cabeçalho `Authorization: Bearer <CRON_SECRET>` (o mesmo segredo `CRON_SECRET` da Vercel e do GitHub; foi trocado em 09/12/2026, o valor só existe no cron-job.org, na Vercel e no GitHub). Timeout 30 s, "Requires HTTP authentication" desligado.
- O DJEN é chamado de hora em hora, mas só executa de fato conforme o intervalo da tela de Monitoramento (1, 6, 12 ou 24 h). A rodada tem orçamento de 180 s (`DJEN_TIME_BUDGET_MS`): passado isso, para de consultar processos por número, para nunca estourar os 300 s da Vercel.

## 4. Histórico
Os horários `schedule` do próprio GitHub foram **removidos** de `.github/workflows/cron.yml` em 09/12/2026 (atrasavam horas e pulavam disparos; medido em 07-09/12). Não recolocá-los: cada rotina rodaria duas vezes.

## 5. Verificação
- cron-job.org → *History*: cada execução com status 200 (Vercel) ou 204 (GitHub).
- Tela de Monitoramento do FocoJur: horários das últimas execuções de Projuris e DJEN.
- Actions → "Rotinas agendadas": execuções com evento `workflow_dispatch` para o Projuris.

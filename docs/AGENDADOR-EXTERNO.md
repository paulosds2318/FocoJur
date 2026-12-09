# Agendador externo (cron-job.org)

**Por quê:** o agendamento do GitHub Actions (`schedule`) atrasa horas e pula disparos em repositórios com pouca atividade (medido em 07-09/12/2026: digest das 7h rodou às ~19h; Projuris, previsto a cada 2 h, rodou ~2 vezes por dia). O cron-job.org (gratuito) dispara no horário certo, com fuso de Brasília.

**Como funciona:** o cron-job.org só faz chamadas HTTP.
- Rotinas curtas e o DJEN: chama direto a Vercel (`/api/cron/<rotina>`), sem depender do GitHub.
- Projuris: chama a API do GitHub para disparar o workflow "Rotinas agendadas" (`workflow_dispatch`), que roda o conector direto no Actions (sem o limite de 300 s da Vercel).
- DataJud e Domicílio ficam fora (não estão sendo usados).

## 1. Conta
Criar conta gratuita em https://cron-job.org e, em *Settings*, definir o fuso **America/Sao_Paulo**.

## 2. Token do GitHub (só para o Projuris)
GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate:
- Repository access: **Only select repositories** → `paulosds2318/FocoJur`
- Permissions → Repository permissions → **Actions: Read and write** (nada mais)
- Validade: 1 ano (anotar a data de renovação; quando vencer, o Projuris deixa de ser disparado).

O token só vai no cabeçalho do cron-job.org. Nunca no repositório nem no chat.

## 3. Jobs a cadastrar no cron-job.org

### 3a. Rotinas na Vercel (método GET)
URL base: `https://focojur.vercel.app/api/cron/<rotina>` · Cabeçalho: `Authorization: Bearer <CRON_SECRET>` (o mesmo valor do segredo `CRON_SECRET` da Vercel/GitHub).
Em *Advanced*: timeout 300 s; marcar "Treat redirects as success" desligado.

| Rotina | Horário (Brasília) | Observação |
|---|---|---|
| `digest` | seg-sex 07:00 | e-mail de prazos; exige SMTP configurado na Vercel |
| `ptax` | seg-sex 13:30 | |
| `model-catalog` | diário 06:00 | |
| `budget-check` | a cada 15 min | |
| `djen` | de hora em hora (minuto 00) | a rota respeita o intervalo escolhido na tela de Monitoramento (1, 6, 12 ou 24 h) |

### 3b. Projuris (método POST, via GitHub)
- URL: `https://api.github.com/repos/paulosds2318/FocoJur/actions/workflows/cron.yml/dispatches`
- Método: **POST**
- Cabeçalhos:
  - `Authorization: Bearer <TOKEN_DO_GITHUB>`
  - `Accept: application/vnd.github+json`
  - `X-GitHub-Api-Version: 2022-11-28`
  - `Content-Type: application/json`
- Corpo: `{"ref":"main","inputs":{"job":"projuris"}}`
- Horário: seg-sex, a cada 2 horas, minuto 15 (06:15 às 20:15 Brasília). Resposta de sucesso: **204**.

## 4. Depois que estiver funcionando
O bloco `schedule:` de `.github/workflows/cron.yml` deve ser **removido**, senão cada rotina roda duas vezes (inclusive o digest enviaria e-mail em dobro). Fazer só depois de confirmar que os disparos do cron-job.org aparecem no Actions/no Monitoramento.

## 5. Verificação
- cron-job.org → *History*: cada execução com status 200 (Vercel) ou 204 (GitHub).
- Tela de Monitoramento do FocoJur: horários das últimas execuções de Projuris e DJEN.
- Actions → "Rotinas agendadas": execuções com evento `workflow_dispatch` para o Projuris.

# E-mail do sistema (SMTP)

O FocoJur manda e-mail só para **avisos**: alarme de conector (falhas e DJEN parado), limite de IA, resumo diário de prazos e senha temporária. O acesso ao sistema não depende de e-mail. Qualquer serviço SMTP serve (o envio usa Nodemailer, `src/lib/mail.ts`).

## Variáveis (Vercel, em Settings > Environment Variables; na AWS, no Secrets Manager)

| Variável | Exemplo | Observação |
|---|---|---|
| `SMTP_HOST` | `smtp-relay.brevo.com` | |
| `SMTP_PORT` | `587` | 587 usa STARTTLS; 465 usa TLS direto |
| `SMTP_USER` | (login do serviço) | |
| `SMTP_PASS` | (chave SMTP do serviço) | **nunca** pelo chat nem no repositório |
| `SMTP_FROM` | `FocoJur <alertas@dominio.com.br>` | tem de ser um remetente verificado no serviço |

Sem `SMTP_HOST` o sistema tenta `localhost:1025` (Mailpit, só em desenvolvimento); em produção o envio falha e o erro vai para o log. Os avisos de conector tratam essa falha sem derrubar a rotina e tentam de novo na verificação seguinte (a cada 15 min).

## Opções (limites grátis de memória: confirmar no site de cada serviço)

| Opção | Grátis (aprox.) | Quando usar |
|---|---|---|
| **Brevo** | ~300 e-mails/dia | ambiente de testes; aceita remetente verificado por e-mail, sem domínio próprio |
| **Resend** | ~100/dia | exige domínio verificado |
| **Microsoft 365 da Foco** | já incluso | produção, se o TI liberar SMTP autenticado; sai de um endereço da empresa |
| **Amazon SES** | quase gratuito | produção na AWS (plano atual); exige domínio e DKIM, com o TI |
| Gmail (senha de app) | ~500/dia | não recomendado: conta pessoal, pode ser bloqueada |

O volume do sistema é de algumas dezenas de e-mails por dia. Sem domínio verificado, os avisos tendem a cair em spam.

## Passo a passo no Brevo (ambiente de testes)

1. Criar conta em brevo.com, abrir **SMTP e API > SMTP** e gerar a **chave SMTP**.
2. Em **Remetentes**, cadastrar o e-mail da Foco que vai enviar e confirmar pelo link recebido.
3. Na Vercel, cadastrar as 5 variáveis acima (host `smtp-relay.brevo.com`, porta `587`, usuário = o **Login** que a página SMTP do Brevo mostra (costuma ser diferente do e-mail da conta, algo como `xxxx@smtp-brevo.com`), senha = chave SMTP, `SMTP_FROM` = remetente confirmado) e fazer um novo deploy.
4. Conferir: em Minha conta, ligar o resumo diário e rodar `pnpm digest`, ou provocar o aviso de limite de IA em Custos de IA.

## Alarmes de conector (o que chega por e-mail)

- **Falhas seguidas:** as 3 últimas execuções de um conector terminaram com **erro ou parciais**. Parcial = parte das consultas foi recusada (por exemplo 403/429 do CNJ nas consultas por número).
- **DJEN parado:** nenhuma execução do DJEN há mais de `2 × intervalo + 1 h` (mínimo 3 h). Pega o caso em que o agendador (cron-job.org, GitHub ou Vercel) parou, em que nenhuma falha chega a ser registrada. A verificação roda a cada 15 min junto do `budget-check`, chamado direto pelo cron-job.org.
- Cada aviso (por conector e tipo) sai **no máximo uma vez a cada 24 h**; se o e-mail falhar, não é marcado como enviado e tenta de novo.

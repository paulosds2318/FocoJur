# FocoJur: entrega para o TI (subir na AWS)

Resumo de uma página. O passo a passo completo está em `docs/DEPLOY-AWS.md`; a infraestrutura está em `infra/terraform`.

## O que é
Aplicação web (Next.js) + worker de rotinas (pg-boss) + banco PostgreSQL 16. Em produção: ECS Fargate (app e worker), RDS, S3, Secrets Manager, ALB com HTTPS, SES para e-mail. Região **sa-east-1** (São Paulo): obrigatório para o DJEN, porque a API do CNJ recusa endereços de fora do Brasil.

## Onde está o código
Repositório **CodeCommit `focoJur`** (us-east-1), branch **`main`**: `ssh://git-codecommit.us-east-1.amazonaws.com/v1/repos/focoJur`. Essa cópia já vem **sem** o workflow de rotinas agendadas (`cron.yml`) e **sem dados**: o banco não vai no Git, a produção começa vazia. (A branch `aws-main` é uma cópia da `main` e pode ser apagada.)

**Atenção, a publicação ainda precisa de uma decisão.** O fluxo pronto (`.github/workflows/deploy.yml`) é do **GitHub Actions**, com login na AWS por OIDC (`github_repo` e `terraform output github_variables`). O CodeCommit **não executa** workflows do GitHub e **não existe** `buildspec` nem pipeline no Terraform. Duas saídas:
1. **Publicar a partir de um repositório GitHub** da empresa (o código do CodeCommit é espelhado ou copiado para lá): usa o fluxo pronto, sem esforço novo.
2. **Montar o pipeline na AWS** (CodeBuild/CodePipeline lendo a `main` do CodeCommit): é trabalho novo do TI, que repete os passos de `deploy.yml` (testes, imagens no ECR, tarefa de migração, atualização dos serviços ECS) e troca o papel OIDC do GitHub por um papel do CodeBuild.

## Estado atual (honesto)
- O código, as imagens Docker e os testes passam no CI do GitHub.
- O Terraform passa em `terraform init` e `terraform validate` (v1.9.8, em 09/12/2026) e no `fmt`; o `plan` ainda não foi rodado (precisa de credencial AWS).
- O Terraform **nunca foi aplicado** numa conta real: é normal aparecerem ajustes no primeiro `plan`/`apply`.
- A produção **começa vazia**: nada vem do ambiente de testes (Vercel + Neon). Os dados entram pela importação da planilha.
- Pendentes de validar na conta real: restauração de um snapshot do RDS, driver S3 contra o bucket real, saída do SES do modo de teste, custo (NAT, RDS Multi-AZ e 2 cópias do app são o grosso).

## O que o TI decide e preenche (`infra/terraform/terraform.tfvars`, modelo em `terraform.tfvars.example`)
| Variável | O que é |
|---|---|
| `domain_name` | endereço do sistema: **`focojur.aluguefoco.com.br`** (definido em 29/12/2026) |
| `allowed_cidrs` | **obrigatória.** Lista de IPs que podem abrir o sistema (rede da Foco e VPN), no padrão de IPs da Nlayer para os projetos; o balanceador recusa o resto. Fora da rede da Foco, só por VPN. `0.0.0.0/0` é recusado pelo Terraform |
| `github_repo` | `dono/repositorio` que pode publicar na AWS (o repositório da empresa) |
| `route53_zone_id` **ou** `certificate_arn` | zona do Route 53 (cria certificado e DNS sozinho) ou certificado ACM já emitido em sa-east-1 |
| `ses_domain`, `ses_from` | domínio (`aluguefoco.com.br`) e remetente (`FocoJur <nao-responda@aluguefoco.com.br>`). O servidor, o usuário e a senha de SMTP **não** são fornecidos: o Terraform usa o SES (`email-smtp.sa-east-1.amazonaws.com:587`) e gera as credenciais no Secrets Manager. Falta verificar o domínio no SES e pedir a saída do modo de teste |
| `alert_emails` | quem recebe os alarmes (app fora do ar, worker parado, 5xx, banco) |
| `single_nat`, `db_multi_az`, `app_desired_count` | custo: para homologação `true`/`false`/`1`; produção usa os padrões |

## Segredos (Secrets Manager, `focojur/app`)
O Terraform gera sozinho: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `CRON_SECRET`, credenciais SMTP do SES. **O Jurídico/TI preenche no console** (nascem vazios e o Terraform nunca os sobrescreve):
- `SEED_ADMIN_EMAIL` e `SEED_ADMIN_PASSWORD`: administrador inicial (o seed **recusa** a senha padrão em produção; a senha é temporária, 72 h, troca no primeiro acesso)
- `OPENROUTER_API_KEY` (e `OPENROUTER_MANAGEMENT_KEY`, se usada): IA
- `PROJURIS_WEB_USER` e `PROJURIS_WEB_PASSWORD`: captura das distribuições e publicações (a URL `PROJURIS_WEB_URL` vai como variável do contêiner)
- `DATAJUD_API_KEY`: chave pública do CNJ (opcional; o DataJud não está em uso)

## Ordem de execução
1. Código: já está na `main` do CodeCommit `focoJur` (ver "Onde está o código"); decidir a saída de publicação (GitHub ou CodeBuild).
2. `terraform init/plan/apply` (ver `docs/DEPLOY-AWS.md`, seção "Primeira vez").
3. Preencher os segredos acima; pedir a saída do SES do modo de teste.
4. Cadastrar no GitHub as variáveis do `terraform output github_variables` e criar o ambiente `production`.
5. Ligar `AWS_DEPLOY_ENABLED=true` e rodar **Actions > Publicar na AWS** com **seed** marcado (só na primeira vez).
6. Conferir `https://<domínio>/login` (200) e entrar com o administrador do passo 3.

## Rotinas agendadas
Na AWS quem agenda é o **worker** (pg-boss), dentro do cluster: DJEN, Projuris, resumo diário de prazos (e-mail pelo SES), PTAX, catálogo de modelos e orçamento. Sem limite de tempo por chamada.
- O worker também agenda **DataJud** (6h30) e **Domicílio** (a cada 2 h, dias úteis), que hoje não estão em uso: o Domicílio responde `not_configured` (sem credencial do CNJ) e o DataJud só roda se `DATAJUD_API_KEY` estiver preenchida. Deixar `DATAJUD_API_KEY` vazia mantém o DataJud desligado.
- O agendador externo (cron-job.org) e o `cron.yml` são **só da nuvem de testes** (Vercel). O `cron.yml` já foi removido da `main` do CodeCommit. **Não** cadastrar o cron-job.org para a produção, e pausar os jobs dele no dia da virada, senão as rotinas rodam duas vezes (e o DJEN/Projuris são consultados em dobro).

## Pontos de atenção
- Variáveis em produção: `NODE_ENV=production`, `BETTER_AUTH_URL` = URL pública com HTTPS, `STORAGE_DRIVER=s3`, `DJEN_ENABLED=true`. Já definidas em `ecs.tf`.
- Migrações do banco rodam como tarefa única antes de cada versão nova (automático no fluxo de publicação).
- Voltar versão: ver "Voltar para uma versão anterior" em `docs/DEPLOY-AWS.md` (as migrações não voltam sozinhas).
- O robô de portais (Playwright) ainda **não** tem contêiner; não faz parte desta entrega.

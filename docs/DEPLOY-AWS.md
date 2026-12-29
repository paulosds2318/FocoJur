# Deploy na AWS (marco M5)

Tudo o que a AWS precisa está descrito em código: `infra/terraform` (infraestrutura) e `.github/workflows` (testes e publicação). A Infraestrutura só precisa fornecer a conta/permissão e rodar o Terraform; depois o GitHub publica sozinho.

**Região:** `sa-east-1` (São Paulo). **Produção começa vazia:** não há migração de banco da nuvem de testes (Vercel + Neon); os dados entram pela importação da planilha (RF-122).

## O que o Terraform cria

| Recurso | Para quê | Arquivo |
|---|---|---|
| VPC com 2 zonas, sub-redes públicas e privadas, NAT, endpoint do S3 | Rede; app, worker e banco ficam em sub-rede privada | `network.tf` |
| RDS PostgreSQL 16 (criptografado, backup diário de 30 dias, Multi-AZ, proteção contra exclusão) | Banco; acesso só de dentro da VPC | `data.tf` |
| S3 versionado, criptografado, sem acesso público, só HTTPS | Páginas salvas pelo robô e anexos (`STORAGE_DRIVER=s3`) | `data.tf` |
| Secrets Manager (`focojur/app`) | `DATABASE_URL`, `BETTER_AUTH_SECRET`, SMTP, chaves da IA e do Projuris | `secrets.tf` |
| ECR (2 repositórios) | Imagens do app e do worker, com varredura de vulnerabilidades | `ecr.tf` |
| ECS Fargate: serviço `app` (2 cópias), serviço `worker` (1 cópia) e tarefas únicas `migrate` e `seed` | Aplicação, rotinas agendadas e migrações | `ecs.tf` |
| ALB com HTTPS, redirecionamento 80→443, health check em `/login`, WAF (regras comuns + limite por IP) | Acesso público | `alb.tf` |
| SES (domínio, DKIM) e credencial SMTP | E-mail de prazos, limite de IA e falha de conector | `ses.tf` |
| Alarmes no CloudWatch + SNS por e-mail | App fora do ar, worker parado, erros 5xx, banco com CPU alta ou pouco espaço | `monitoring.tf` |
| Papel do GitHub por OIDC | O GitHub publica sem guardar chave de acesso | `iam.tf` |

Decisões: um único worker (o pg-boss já garante execução única, mas assim o robô não duplica); na troca de versão do worker, o antigo para antes do novo subir; o app volta sozinho à versão anterior se a nova não ficar saudável (circuit breaker).

## Primeira vez (Infraestrutura)

Pré-requisitos: conta AWS, Terraform ≥ 1.6, credencial com permissão administrativa **só para esta etapa**, e o domínio definido.

> **Atenção (29/12/2026):** o código está no CodeCommit `focoJur` (branch `main`), onde o GitHub Actions deste guia **não roda**. Antes do passo 7 e da seção de publicação, escolha: espelhar o código para um repositório GitHub da empresa (usa o fluxo pronto) ou montar um pipeline CodeBuild equivalente ao `deploy.yml`. Veja `docs/ENTREGA-TI.md`, seção "Onde está o código".
>
> **Acesso:** o sistema só abre a partir da rede da Foco (variável obrigatória `allowed_cidrs`, preenchida pela Nlayer com a lista de IPs padrão dos projetos: escritório e VPN); de fora, só por VPN. Região **sa-east-1** (o DJEN recusa endereços de fora do Brasil).

1. `cd infra/terraform` · copie `terraform.tfvars.example` para `terraform.tfvars` e preencha (`domain_name` = `focojur.aluguefoco.com.br`, `allowed_cidrs`, `github_repo`, `ses_domain`, `alert_emails`, e a zona do Route 53 **ou** um `certificate_arn`).
2. (Recomendado) crie um bucket S3 versionado para o estado e descomente o `backend "s3"` em `versions.tf`.
3. `terraform init` · `terraform plan` · `terraform apply`. Se não houver zona no Route 53, o primeiro `apply` pode parar esperando o certificado: peça à Infraestrutura para criar os registros de validação do ACM.
4. Se não usa Route 53: aponte o domínio para `alb_dns_name` e publique no DNS os registros de `ses_dns` (verificação e DKIM do e-mail).
5. **Segredos no console (Secrets Manager, `focojur/app`):** preencha `SEED_ADMIN_EMAIL` e `SEED_ADMIN_PASSWORD` (o seed **recusa** a senha padrão em produção), `OPENROUTER_API_KEY`, `PROJURIS_WEB_USER` e `PROJURIS_WEB_PASSWORD`; `DATAJUD_API_KEY` e `OPENROUTER_MANAGEMENT_KEY` se forem usados. As demais chaves já nascem preenchidas.
6. **SES:** peça a saída do modo de teste (sandbox) no console do SES; até lá o e-mail só vai para endereços verificados.
7. **GitHub:** em *Settings > Secrets and variables > Actions > Variables*, cadastre os valores do output `github_variables` (`terraform output github_variables`). Em *Settings > Environments*, crie `production` e, se quiser um "ok" antes de cada publicação, exija aprovação.
8. Rode **Actions > Publicar na AWS > Run workflow** marcando **seed** (primeira vez): constrói e envia as imagens, migra o banco, faz a carga inicial e sobe app e worker.
9. Confira: `https://<domínio>/login` responde 200; entre com o administrador do passo 5 **em até 72 horas** (a senha do seed é temporária; vencida, gere outra pelo seed com outro e-mail ou direto no banco) e troque a senha no primeiro acesso. O seed não imprime a senha no log; veja `/admin/monitoramento`; crie as contas das advogadas em *Administração > Usuários*.

Depois disso o Terraform só roda quando a infraestrutura mudar.

## Publicações seguintes (automático)

Cada envio para `main` roda `.github/workflows/deploy.yml`: testes → imagens no ECR → migração (tarefa única) → nova versão do app e do worker, esperando ficarem estáveis. Cada versão fica no ECR com a tag do commit.

**Voltar para uma versão anterior:** reenvie a tag antiga como `latest` (`docker tag` + `push`) e rode `aws ecs update-service --force-new-deployment` nos dois serviços; ou rode o fluxo a partir de um commit anterior. Migrações de banco não voltam sozinhas: toda migração deve ser compatível com a versão anterior do app (só adicionar, nunca remover no mesmo passo).

## Variáveis de ambiente em produção

Definidas em `ecs.tf` (`container_env`) e no segredo. Ver `.env.example`. Importante: `NODE_ENV=production`, `BETTER_AUTH_URL` = URL pública com HTTPS, `STORAGE_DRIVER=s3`, `DJEN_ENABLED=true`. Conectores ativos: **DJEN e Projuris**; os demais portais virão pelo robô. Domicílio e DataJud não têm agenda de produção prevista (decisão de 03/12/2026).

## Robô de portais

Ainda **não** tem contêiner. Quando o piloto estiver liberado, entra uma imagem com Chromium (Playwright) e um serviço próprio no `ecs.tf`. Os logins dos portais ficarão no Secrets Manager (cofre de credenciais, ver tarefa do Gantt).

## Pendências para a produção

- [ ] `terraform apply` na conta real (precisa da Infraestrutura) e conferência do custo (NAT, RDS Multi-AZ e 2 cópias do app são o grosso; `terraform.tfvars.example` indica como reduzir em homologação).
- [ ] Testar a restauração de um snapshot do RDS antes da virada.
- [ ] Testar o driver S3 contra o bucket real (`s3:PutObject`/`GetObject` pelo papel da tarefa).
- [ ] Sair do modo de teste do SES e validar o envio do resumo de prazos (7h) com um e-mail real.
- [ ] Ensaio da importação da planilha em ambiente de teste (`pnpm migrar:planilha -- <arquivo> --dry-run`) e validação do relatório de exceções pelo Jurídico.
- [ ] Operação em paralelo (1 semana) e então planilha e Planner em modo somente leitura.
- [ ] Rotação dos segredos e revisão do WAF depois de uma semana de uso real.

## Backup e restauração

RDS com backup automático diário e retenção de 30 dias; proteção contra exclusão e snapshot final ao destruir. Para restaurar: console do RDS > *Restore to point in time* (ou snapshot) cria uma instância nova; depois atualize `DATABASE_URL` no segredo e force nova implantação. Os arquivos do S3 têm versionamento (versões antigas expiram em 90 dias).

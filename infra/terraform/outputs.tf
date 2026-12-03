output "alb_dns_name" {
  description = "Aponte o domínio (CNAME ou alias) para este endereço, se não houver zona no Route 53."
  value       = aws_lb.main.dns_name
}

output "ecr_app" { value = aws_ecr_repository.app.repository_url }
output "ecr_worker" { value = aws_ecr_repository.worker.repository_url }
output "s3_bucket" { value = aws_s3_bucket.files.bucket }
output "db_endpoint" { value = aws_db_instance.main.address }
output "secret_name" {
  description = "Segredo onde a equipe preenche as chaves (IA, Projuris, administrador inicial)."
  value       = aws_secretsmanager_secret.app.name
}

output "github_variables" {
  description = "Cadastre estes valores em Settings > Secrets and variables > Actions > Variables do repositório."
  value = {
    AWS_DEPLOY_ENABLED  = "true"
    AWS_DEPLOY_ROLE_ARN = aws_iam_role.github_deploy.arn
    AWS_REGION          = var.region
    ECR_APP             = aws_ecr_repository.app.repository_url
    ECR_WORKER          = aws_ecr_repository.worker.repository_url
    ECS_CLUSTER         = aws_ecs_cluster.main.name
    ECS_APP_SERVICE     = aws_ecs_service.app.name
    ECS_WORKER_SERVICE  = aws_ecs_service.worker.name
    MIGRATE_TASK_DEF    = aws_ecs_task_definition.migrate.family
    SEED_TASK_DEF       = aws_ecs_task_definition.seed.family
    PRIVATE_SUBNETS     = join(",", aws_subnet.private[*].id)
    TASK_SECURITY_GROUP = aws_security_group.worker.id
  }
}

output "ses_dns" {
  description = "Se não usar o Route 53: registros para a Infraestrutura publicar no DNS (verificação e DKIM do e-mail)."
  value = var.ses_domain == "" ? null : {
    verificacao_TXT = { nome = "_amazonses.${var.ses_domain}", valor = aws_ses_domain_identity.main[0].verification_token }
    dkim_CNAME      = [for t in aws_ses_domain_dkim.main[0].dkim_tokens : { nome = "${t}._domainkey.${var.ses_domain}", valor = "${t}.dkim.amazonses.com" }]
  }
}

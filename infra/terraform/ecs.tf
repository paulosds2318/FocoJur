resource "aws_ecs_cluster" "main" {
  name = var.name
  setting {
    name  = "containerInsights"
    value = "enabled" # alimenta os alarmes de "worker parado" e "app fora do ar"
  }
}

resource "aws_cloudwatch_log_group" "app" {
  name              = "/focojur/app"
  retention_in_days = var.log_retention_days
}

resource "aws_cloudwatch_log_group" "worker" {
  name              = "/focojur/worker"
  retention_in_days = var.log_retention_days
}

resource "aws_cloudwatch_log_group" "migrate" {
  name              = "/focojur/migrate"
  retention_in_days = var.log_retention_days
}

locals {
  # Variáveis não secretas, iguais para app, worker e tarefas únicas.
  container_env = [
    { name = "NODE_ENV", value = "production" },
    { name = "BETTER_AUTH_URL", value = "https://${var.domain_name}" },
    { name = "SMTP_HOST", value = "email-smtp.${var.region}.amazonaws.com" },
    { name = "SMTP_PORT", value = "587" },
    { name = "SMTP_FROM", value = var.ses_from },
    { name = "STORAGE_DRIVER", value = "s3" },
    { name = "S3_BUCKET", value = aws_s3_bucket.files.bucket },
    { name = "AWS_REGION", value = var.region },
    { name = "TZ_APP", value = "America/Sao_Paulo" },
    { name = "OPENROUTER_APP_NAME", value = "FocoJur" },
    { name = "DJEN_AUTO_REGISTER", value = "true" },
    { name = "DJEN_ENABLED", value = "true" },
    { name = "PROJURIS_WEB_URL", value = "https://foco.projuris.com.br/" },
  ]

  container_secrets = [
    for k in local.secret_keys : { name = k, valueFrom = "${aws_secretsmanager_secret.app.arn}:${k}::" }
  ]

  log_options = { for g in ["app", "worker", "migrate"] : g => {
    "awslogs-group"         = "/focojur/${g}"
    "awslogs-region"        = var.region
    "awslogs-stream-prefix" = g
  } }
}

# ---------- App (Next.js, porta 3100) ----------
resource "aws_ecs_task_definition" "app" {
  family                   = "${var.name}-app"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = var.app_cpu
  memory                   = var.app_memory
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }

  container_definitions = jsonencode([{
    name             = "app"
    image            = "${aws_ecr_repository.app.repository_url}:latest"
    essential        = true
    portMappings     = [{ containerPort = 3100, protocol = "tcp" }]
    environment      = concat(local.container_env, [{ name = "PORT", value = "3100" }, { name = "HOSTNAME", value = "0.0.0.0" }])
    secrets          = local.container_secrets
    logConfiguration = { logDriver = "awslogs", options = local.log_options["app"] }
  }])
}

resource "aws_ecs_service" "app" {
  name            = "app"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.app.arn
  desired_count   = var.app_desired_count
  launch_type     = "FARGATE"

  health_check_grace_period_seconds = 90
  deployment_circuit_breaker {
    enable   = true
    rollback = true # se a versão nova não ficar saudável, volta sozinha para a anterior
  }

  network_configuration {
    subnets          = aws_subnet.private[*].id
    security_groups  = [aws_security_group.app.id]
    assign_public_ip = false
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.app.arn
    container_name   = "app"
    container_port   = 3100
  }

  depends_on = [aws_lb_listener.https]

  # As versões novas entram pelo fluxo de publicação (imagem "latest" + nova implantação), não pelo Terraform.
  lifecycle { ignore_changes = [task_definition] }
}

# ---------- Worker (rotinas agendadas, conectores; robô no futuro) ----------
resource "aws_ecs_task_definition" "worker" {
  family                   = "${var.name}-worker"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = var.worker_cpu
  memory                   = var.worker_memory
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }

  container_definitions = jsonencode([{
    name             = "worker"
    image            = "${aws_ecr_repository.worker.repository_url}:latest"
    essential        = true
    environment      = local.container_env
    secrets          = local.container_secrets
    logConfiguration = { logDriver = "awslogs", options = local.log_options["worker"] }
  }])
}

resource "aws_ecs_service" "worker" {
  name            = "worker"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.worker.arn
  desired_count   = 1 # uma única instância: evita rodar o mesmo job (e o robô) em duplicidade
  launch_type     = "FARGATE"

  # Na troca de versão, para a antiga antes de subir a nova (nunca dois workers ao mesmo tempo).
  deployment_minimum_healthy_percent = 0
  deployment_maximum_percent         = 100
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  network_configuration {
    subnets          = aws_subnet.private[*].id
    security_groups  = [aws_security_group.worker.id]
    assign_public_ip = false
  }

  lifecycle { ignore_changes = [task_definition] }
}

# ---------- Tarefas únicas: migração do banco e carga inicial (rodadas pelo fluxo de publicação) ----------
resource "aws_ecs_task_definition" "migrate" {
  family                   = "${var.name}-migrate"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }

  container_definitions = jsonencode([{
    name             = "migrate"
    image            = "${aws_ecr_repository.worker.repository_url}:latest" # a imagem do worker traz o código e as migrações
    essential        = true
    command          = ["pnpm", "db:migrate"]
    environment      = local.container_env
    secrets          = local.container_secrets
    logConfiguration = { logDriver = "awslogs", options = local.log_options["migrate"] }
  }])
}

resource "aws_ecs_task_definition" "seed" {
  family                   = "${var.name}-seed"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }

  container_definitions = jsonencode([{
    name             = "seed"
    image            = "${aws_ecr_repository.worker.repository_url}:latest"
    essential        = true
    command          = ["pnpm", "db:seed"]
    environment      = local.container_env
    secrets          = local.container_secrets
    logConfiguration = { logDriver = "awslogs", options = local.log_options["migrate"] }
  }])
}

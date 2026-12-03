resource "random_password" "auth_secret" {
  length  = 64
  special = false
}

resource "random_password" "cron_secret" {
  length  = 48
  special = false
}

locals {
  # Chaves que a equipe preenche depois, no console (Secrets Manager). Nascem vazias e o Terraform nunca as sobrescreve.
  manual_secret_keys = [
    "OPENROUTER_API_KEY", "OPENROUTER_MANAGEMENT_KEY", "DATAJUD_API_KEY",
    "PROJURIS_WEB_USER", "PROJURIS_WEB_PASSWORD",
    "SEED_ADMIN_EMAIL", "SEED_ADMIN_PASSWORD",
  ]
  # Todas as chaves do segredo, na ordem em que viram variáveis dos contêineres.
  secret_keys = concat(
    ["DATABASE_URL", "BETTER_AUTH_SECRET", "CRON_SECRET", "SMTP_USER", "SMTP_PASS"],
    local.manual_secret_keys,
  )
}

resource "aws_secretsmanager_secret" "app" {
  name                    = "${var.name}/app"
  description             = "Variaveis secretas do FocoJur (app, worker e tarefas)"
  recovery_window_in_days = 30
}

resource "aws_secretsmanager_secret_version" "app" {
  secret_id = aws_secretsmanager_secret.app.id
  secret_string = jsonencode(merge(
    { for k in local.manual_secret_keys : k => "" },
    {
      # no-verify: a conexao continua criptografada, dentro da VPC; o pg 8.23 trata sslmode=require como verify-full e
      # recusaria a cadeia de certificados do RDS sem o pacote de CAs.
      DATABASE_URL       = "postgres://${aws_db_instance.main.username}:${random_password.db.result}@${aws_db_instance.main.address}:5432/${aws_db_instance.main.db_name}?sslmode=no-verify"
      BETTER_AUTH_SECRET = random_password.auth_secret.result
      CRON_SECRET        = random_password.cron_secret.result
      SMTP_USER          = aws_iam_access_key.ses.id
      SMTP_PASS          = aws_iam_access_key.ses.ses_smtp_password_v4
    },
  ))

  # O que a equipe digitar no console (chave da IA, senha do Projuris, admin inicial) permanece.
  lifecycle { ignore_changes = [secret_string] }
}

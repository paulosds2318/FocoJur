variable "region" {
  description = "Região da AWS. São Paulo mantém os dados no Brasil (LGPD) e a latência baixa."
  type        = string
  default     = "sa-east-1"
}

variable "name" {
  description = "Prefixo dos recursos."
  type        = string
  default     = "focojur"
}

variable "domain_name" {
  description = "Endereço público da aplicação (ex.: focojur.aluguefoco.com.br). Os cookies são 'secure', então precisa de HTTPS."
  type        = string
}

variable "route53_zone_id" {
  description = "Zona do Route 53 do domínio. Se informada, o certificado, o DNS do app e a verificação do e-mail são criados sozinhos. Vazio: a Infraestrutura cria esses registros no DNS da empresa."
  type        = string
  default     = ""
}

variable "certificate_arn" {
  description = "Certificado ACM já emitido (região do ALB). Use quando não houver zona no Route 53. Com zona informada, o certificado é criado aqui."
  type        = string
  default     = ""
}

variable "github_repo" {
  description = "Repositório que pode publicar na AWS, no formato dono/repositório."
  type        = string
}

variable "allowed_cidrs" {
  description = "Endereços (CIDR) que podem abrir o sistema: os IPs públicos de saída da rede da Foco (e da VPN). Sem padrão de propósito: nunca fica aberto à internet por esquecimento."
  type        = list(string)

  validation {
    condition     = length(var.allowed_cidrs) > 0 && !contains(var.allowed_cidrs, "0.0.0.0/0")
    error_message = "Informe ao menos um CIDR da rede da Foco; 0.0.0.0/0 (internet inteira) não é permitido."
  }
}

variable "alert_emails" {
  description = "E-mails que recebem os alarmes (app fora do ar, worker parado, banco cheio)."
  type        = list(string)
  default     = []
}

variable "ses_from" {
  description = "Remetente dos e-mails do sistema. O domínio dele é verificado no SES."
  type        = string
  default     = "FocoJur <nao-responda@aluguefoco.com.br>"
}

variable "ses_domain" {
  description = "Domínio verificado no SES para enviar os e-mails (ex.: aluguefoco.com.br). Vazio: não cria a identidade."
  type        = string
  default     = ""
}

variable "vpc_cidr" {
  type    = string
  default = "10.20.0.0/16"
}

variable "single_nat" {
  description = "true = um NAT só (mais barato). false = um por zona (mais resistente)."
  type        = bool
  default     = true
}

variable "app_cpu" {
  type    = number
  default = 512
}

variable "app_memory" {
  type    = number
  default = 1024
}

variable "app_desired_count" {
  description = "Quantidade de cópias do app. Com 2 ou mais, uma queda de zona não derruba a aplicação."
  type        = number
  default     = 2
}

variable "worker_cpu" {
  type    = number
  default = 512
}

variable "worker_memory" {
  type    = number
  default = 1024
}

variable "db_instance_class" {
  type    = string
  default = "db.t4g.small"
}

variable "db_allocated_storage" {
  type    = number
  default = 50
}

variable "db_multi_az" {
  description = "true = réplica em outra zona, com troca automática. Dobra o custo do banco."
  type        = bool
  default     = true
}

variable "enable_waf" {
  description = "Regras gerenciadas da AWS e limite de requisições por IP no balanceador."
  type        = bool
  default     = true
}

variable "log_retention_days" {
  type    = number
  default = 90
}

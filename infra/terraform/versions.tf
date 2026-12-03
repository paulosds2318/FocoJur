terraform {
  required_version = ">= 1.6"

  required_providers {
    aws    = { source = "hashicorp/aws", version = "~> 5.80" }
    random = { source = "hashicorp/random", version = "~> 3.6" }
  }

  # Estado remoto (recomendado): crie antes um bucket S3 versionado e descomente.
  # backend "s3" {
  #   bucket       = "focojur-tfstate-<conta>"
  #   key          = "producao/terraform.tfstate"
  #   region       = "sa-east-1"
  #   use_lockfile = true
  # }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = { Projeto = "FocoJur", Ambiente = "producao", GerenciadoPor = "terraform" }
  }
}

# O certificado do ALB precisa estar na mesma região do ALB, então usamos o mesmo provedor.
data "aws_caller_identity" "current" {}
data "aws_availability_zones" "available" { state = "available" }

# Revisão de segurança (03/12/2026)

Escopo: aplicação, dependências, entrega (Docker/CI) e infraestrutura descrita em código. Não houve teste de invasão externo.

## O que foi feito nesta revisão

| Item | Situação |
|---|---|
| Cabeçalhos de segurança em todas as rotas (`next.config.ts`): proibição de abrir o sistema dentro de outro site (clickjacking), `nosniff`, política de referência, permissões de câmera/microfone/localização desligadas, HSTS, `base-uri`/`form-action`/`object-src` restritos | Feito |
| `X-Powered-By` removido | Feito |
| Exportações (Excel) com `Cache-Control: private, no-store` | Feito |
| Exportações exigem login (`exportAllowed`) | Já existia, conferido |
| Dependência indireta com falha crítica (`cross-spawn`) e a de `zod` (alta) corrigidas por `overrides` em `pnpm-workspace.yaml` | Feito |
| `pnpm install --frozen-lockfile --ignore-scripts` falhava no pnpm 12 (esbuild sem aprovação de build); o Dockerfile e o CI dependiam dele | Corrigido (`ignoredBuiltDependencies`) |
| Validação de datas na importação e na Agenda (datas impossíveis eram aceitas pelo JavaScript e quebravam o banco) | Feito |
| `unzipper` (alta, via `exceljs`) corrigida por `overrides`; o CI passa a rodar `pnpm audit --prod --audit-level=high` | Feito (10/12/2026) |
| Alarmes novos no Terraform: memória do banco e taxa de rejeição/reclamação do SES (não aplicados: Terraform nunca rodou) | Escrito (10/12/2026) |
| Seed recusa senha padrão em produção; senha temporária vence em 72 h | Já existia, conferido |

## Pendências conhecidas

1. **`uuid` (moderada)**: vem do `exceljs`, que só gera arquivos; a falha exige passar um buffer próprio a `uuid` v3/v5/v6, o que o código não faz. Risco aceito até o `exceljs` publicar correção. Reavaliar a cada `pnpm audit --prod`.
2. **CSP completa (com `script-src`)** não foi ligada: o Next injeta scripts próprios e exige nonce por requisição. Entra como melhoria futura, com teste em homologação. O que já está ligado cobre o essencial (frame, base, form, object).
3. **Terraform nunca foi aplicado e os fluxos do GitHub nunca rodaram**: a revisão da infraestrutura é só de leitura do código (RDS criptografado e privado, S3 sem acesso público e só HTTPS, segredos no Secrets Manager, WAF com limite por IP, OIDC sem chave fixa). Repetir a revisão sobre o ambiente real após o `apply`.
4. **Robô de portais**: ainda sem contêiner. Quando existir, os logins dos portais devem ficar só no Secrets Manager, com usuário de menor privilégio em cada portal e sem gravar senha em log ou captura de tela.
5. **Credenciais do Projuris** (login HTTP de rota interna, não API oficial): guardar só no Secrets Manager; qualquer mudança no portal do Projuris pode quebrar o conector (o alarme de falha de conector avisa por e-mail).
6. Testar a **restauração do snapshot do RDS** antes da virada (ver `PLANO-VIRADA.md`).

7. **LGPD**: registro de tratamento, retenção, direitos do titular e política de dados da IA estão em `docs/LGPD.md`, com os pontos que dependem de decisão do Jurídico marcados **[decidir]**.

## Regras para manter

- Toda ação de escrita checa o papel do usuário no servidor (`canWrite`); o botão escondido na tela não é proteção.
- Toda alteração relevante grava na Auditoria.
- Nenhum segredo em código ou em `.env` versionado; produção só lê do Secrets Manager.
- Rodar `pnpm audit --prod` no CI e tratar crítica/alta antes de publicar.

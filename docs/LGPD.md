# LGPD: registro de tratamento, retenção, direitos do titular e dados na IA (10/12/2026)

Rascunho técnico para revisão do Jurídico e do encarregado (DPO) da Foco. Itens marcados **[decidir]** dependem de decisão da Foco; o texto não os assume.

## 1. Registro de tratamento

| Dado | Quem é o titular | Finalidade | Base legal (a confirmar pelo Jurídico) | Onde fica | Quem acessa |
|---|---|---|---|---|---|
| Partes dos processos (nome, CPF/CNPJ, endereço quando informado) | Autores e réus, clientes, ex-colaboradores | Gestão do contencioso e defesa em juízo | Exercício regular de direitos em processo (art. 7º, VI) | Banco (RDS na AWS; Neon só em testes) | Advogados e admin; leitura para o perfil leitura |
| Dados trabalhistas (cargo, loja, tipo de desligamento, valores de pedidos) | Ex-colaboradores | Defesa em reclamação trabalhista | Art. 7º, VI | Banco | Idem |
| Publicações e movimentações (DJEN, Projuris) | Partes citadas no texto | Prazos e acompanhamento | Art. 7º, VI | Banco | Idem |
| Contratos de locação vinculados (contrato, placa, loja) | Clientes | Instruir a defesa | Art. 7º, V e VI | Banco | Idem |
| Anexos de processos | Variados | Documentação do caso | Art. 7º, VI | S3 privado | Idem |
| Usuários do sistema (nome, e-mail, perfil, sessões) | Equipe do Jurídico | Acesso e auditoria | Art. 7º, V (execução de contrato de trabalho) e legítimo interesse | Banco | Admin |
| Auditoria (quem fez o quê) | Usuários | Segurança e rastreabilidade | Legítimo interesse (art. 10) | Banco | Admin |

Dados sensíveis (art. 5º, II): processos trabalhistas e de consumo podem trazer saúde ou dados bancários em anexos e textos. Tratamento restrito a quem precisa e sem envio à IA sem mascaramento (seção 4).

## 2. Retenção

| Dado | Regra proposta | Situação |
|---|---|---|
| Processos, tarefas e financeiro | Exclusão **lógica** (só admin); mantidos enquanto o processo existir e pelo prazo de guarda definido pelo Jurídico | **[decidir]** prazo após o encerramento |
| Anexos (S3) | Segue o processo | **[decidir]** |
| Auditoria | Mantida; sem dado sensível no texto | **[decidir]** prazo (sugestão: 5 anos) |
| Sessões | Expiram; o usuário encerra as suas em Minha conta | Pronto |
| Senha temporária | Vence em 72 h | Pronto |
| Registro de uso da IA | Guarda tarefa, modelo, tokens e custo, não o texto enviado | Conferir antes da virada |
| Backups do RDS | Retenção configurada no Terraform; o backup mantém dados excluídos até vencer | Informar o prazo ao titular quando houver pedido |

## 3. Direitos do titular (art. 18)

O titular é, na prática, parte de processo: parte dos direitos é limitada pelo exercício regular de direito em juízo e pelo dever de guarda. Procedimento sugerido:

1. O pedido chega ao encarregado (canal a definir **[decidir]**: e-mail do DPO).
2. O Jurídico localiza o titular pela busca de processos (nome, CPF/CNPJ ou número).
3. Resposta em até 15 dias. Confirmação e acesso: exportação em Excel da ficha e do histórico (exportações exigem login e são auditadas).
4. Correção: edição da ficha, que fica no histórico de alterações.
5. Exclusão/anonimização: só pelo admin, por exclusão lógica; a eliminação definitiva depende de decisão do Jurídico, porque há dever de guarda e processo em curso **[decidir]**. Não existe hoje rotina de eliminação definitiva; deve ser feita por script avaliado caso a caso.
6. Todo atendimento é registrado (Auditoria ou registro do DPO).

## 4. Política de dados na IA

- Toda chamada ao OpenRouter envia `provider: { data_collection: "deny", zdr: true }` (`src/lib/ai/client.ts`), exigindo provedores que não guardam nem treinam com os dados. Conferir o nome exato do parâmetro na documentação do OpenRouter antes da virada (melhoria 6).
- CPF, RG e dados bancários são mascarados antes do envio (`src/lib/ai/mask.ts`).
- A IA só **sugere**; nada vira dado sem ação de uma advogada, e o texto original fica ao lado.
- A geração automática da IA pelos robôs está **desligada** (`AI_AUTO_ENRICH=false`); a IA roda quando a advogada pede.
- Nomes de partes e texto de publicações ainda vão no prompt (necessários à classificação). Se o Jurídico quiser mascarar nomes também, é mudança em `mask.ts` com perda de qualidade **[decidir]**.
- O modelo usado e o custo ficam em Custos de IA (só admin).

## 5. Segurança e incidentes

Medidas técnicas em `docs/SEGURANCA.md`. Em caso de incidente com dados pessoais: conter (desativar usuário, trocar segredos), registrar, avisar o encarregado imediatamente, que avalia a comunicação à ANPD e aos titulares em prazo razoável (a ANPD indica 3 dias úteis para o caso de risco relevante).

## 6. Ambiente de testes

A nuvem de testes (Vercel + Neon) usa dados reais captados do DJEN e do Projuris. Enquanto a produção na AWS não existir, restringir o acesso aos usuários necessários e **limpar o banco de testes na virada** (ver "Limpar o banco na virada"). **[decidir]** se o Neon pode manter dados reais até lá (região e contrato do provedor).

## 7. Operadores e transferência internacional

| Operador | Dado | Observação |
|---|---|---|
| AWS | Banco, arquivos, e-mail | Região a definir pelo TI **[decidir]** (São Paulo evita transferência internacional) |
| OpenRouter e provedor do modelo | Texto mascarado das tarefas de IA | Dados fora do Brasil; sem retenção (seção 4) |
| Vercel e Neon | Só testes | Seção 6 |
| Projuris | Origem dos dados | Contrato existente |

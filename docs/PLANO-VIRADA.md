# Plano de virada e de volta atrás (rollback)

Produção na AWS começa **vazia**; os dados entram pela importação da planilha do Contencioso. A nuvem de testes (Vercel + Neon) não é migrada. O Projuris continua como sistema oficial até o Jurídico aprovar a virada.

## 1. Antes da virada (checklist de "pode ir")

- [ ] `terraform apply` feito na conta real; `https://<domínio>/login` responde 200
- [ ] Publicação "seed" executada; administrador troca a senha no primeiro acesso (dentro de 72 h)
- [ ] SES fora do modo de teste; e-mail de prazos (7h) recebido de verdade
- [ ] Bucket S3 testado (gravar e ler pelo papel da tarefa)
- [ ] **Restauração de snapshot do RDS testada** em instância separada (e o tempo medido)
- [ ] Ensaio da importação: `pnpm migrar:planilha -- <arquivo> --dry-run`; relatório de exceções (graves e avisos) revisado pelo Jurídico; datas de recebimento e encerramento conferidas
- [ ] Contas das advogadas criadas e papéis conferidos (quem só lê, quem escreve)
- [ ] Conectores: DJEN e Projuris ligados e com a primeira captura feita; DataJud só na janela das 6h30
- [ ] Alarmes do CloudWatch chegando aos e-mails certos
- [ ] LGPD (`LGPD.md`): prazos de retenção, canal do encarregado e região da AWS decididos; banco de testes (Neon) com dados reais limpo ou justificado
- [ ] Treinamento feito (`CAPACITACAO.md`)
- [ ] Aprovação escrita do responsável do Jurídico

## 2. Sequência da virada

1. **Dia −7:** congelar mudanças de código; só correções.
2. **Dia −3:** importação completa da planilha em produção (ainda sem uso); Jurídico confere por amostra (30 processos de cada carteira) e os totais dos painéis contra a planilha.
3. **Dia −1:** novo snapshot manual do RDS (`pre-virada`); anotar a tag da imagem no ECR em uso.
4. **Dia 0 (manhã):** nova importação só do que mudou na planilha (reimportar é seguro: o número do processo nunca duplica); liberar o acesso às advogadas.
5. **Dias 0 a 15 — operação paralela:** o Projuris segue sendo conferido; o Jurídico compara os Alertas do FocoJur com o Projuris todo dia e registra diferenças.
6. **Dia 15:** reunião de go/no-go. Critérios: nenhum prazo perdido por falha do sistema; diferenças explicadas; conectores estáveis; sem erro 5xx recorrente.
7. Só após o "go" o Projuris deixa de ser a referência de prazos.

## 3. Quando voltar atrás (gatilhos)

Voltar se acontecer qualquer um: prazo perdido por falha do sistema; dados errados em quantidade relevante; app fora do ar por mais de 2 horas úteis; vazamento ou acesso indevido.

## 4. Como voltar atrás

Há três níveis; use o menor que resolve.

**A. Versão do aplicativo com problema (dados bons)**
1. Reenviar a tag anterior do ECR como `latest` (`docker tag` + `push`) para app e worker.
2. `aws ecs update-service --force-new-deployment` nos serviços `app` e `worker`.
3. O circuit breaker já devolve sozinho à versão anterior se a nova não ficar saudável.
4. Regra de migração: toda migração é compatível com a versão anterior (só adicionar; remover coluna só em publicação posterior). Por isso o passo 1 não exige desfazer o banco.

**B. Dados corrompidos (importação errada ou erro de operação)**
1. Pausar o worker (`desired-count 0`) para não capturar em cima.
2. Restaurar o snapshot do RDS para uma instância nova, conferir e apontar `DATABASE_URL` no Secrets Manager para ela; forçar nova implantação.
3. Reexecutar as capturas dos conectores (a deduplicação por identificador evita repetir alertas já existentes) e reimportar a planilha corrigida.
4. Perda máxima aceita: o que foi digitado depois do snapshot; refazer a partir da Auditoria.

**C. Voltar ao Projuris como referência**
1. Comunicar ao Jurídico (mensagem pronta no item 6).
2. O Projuris nunca foi desligado nos dias 0 a 15, então nenhum dado precisa voltar para ele; prazos e audiências cadastrados só no FocoJur nesse intervalo são exportados (Excel pelos Painéis e pela Agenda) e lançados no Projuris.
3. Manter o FocoJur no ar, só leitura, para análise da falha.

## 5. Responsáveis

| Papel | Quem | Decide |
|---|---|---|
| Responsável do Jurídico | a definir | go/no-go e retorno ao Projuris |
| Infraestrutura | a definir | restauração, rede, contas AWS |
| Desenvolvimento | a definir | publicação, correção, reimportação |

## 6. Comunicação

- **Início:** "O FocoJur passa a ser usado a partir de DD/MM. O Projuris continua valendo até o dia DD/MM; confiram os dois."
- **Retorno:** "Voltamos a usar o Projuris como referência a partir de agora. O que foi lançado no FocoJur desde DD/MM será repassado por [responsável]. Não lancem nada novo no FocoJur até novo aviso."

## 7. Riscos e respostas

| Risco | Resposta |
|---|---|
| Planilha com datas inválidas | O importador rejeita e lista; corrigir na planilha e reimportar |
| Projuris muda o portal e o conector quebra | Alarme por e-mail; DJEN continua cobrindo as publicações; conferir manualmente até corrigir |
| Alertas em excesso no primeiro dia | A primeira captura entra como histórico lido; a deduplicação entre fontes junta DJEN, Projuris e portal |
| Senha do administrador vencida | Gerar outra pelo seed com outro e-mail ou direto no banco |

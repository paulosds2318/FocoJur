# FocoJur: Estimativa e Cronograma da Fase 1

16/11/2026 · Lailson de Lima Sobral (DUO Technology) · Revisão 3: captura pelo Projuris + monitoramento no FocoJur

A Fase 1 completa leva cerca de **133 dias úteis (aproximadamente 6,5 meses)**, de **23/11/2026 a 07/06/2027**, com 1 desenvolvedor usando Claude Code. A planilha Contencioso e o Planner são aposentados na **virada da etapa 1a, prevista para a semana de 22/02/2027**.

---

## Premissas

- **Equipe:** 1 desenvolvedor dedicado, usando Claude Code. Lailson coordena, valida com o jurídico e destrava as dependências.
- **Esforço:** as estimativas já consideram o ganho do Claude Code em código repetitivo (telas de cadastro, schema, testes). Integrações externas, robô de portais e migração de dados dependem de terceiros e ganham menos.
- **Contingência:** 15% em cada etapa (1a, 1b e 1c).
- **Calendário:** dias úteis, sem 24/12, 25/12, 31/12, 01/01, Carnaval (08 e 09/02/2027), Sexta-feira Santa (26/03/2027) e Tiradentes (21/04/2027).
- **Ambiente:** desenvolvimento local até o deploy na AWS, previsto para o fim da etapa 1a.
- **Robô nos portais (opção C):** a Fase 1 inclui o robô e um piloto em 2 portais (eProc e PJe de 1 tribunal). A expansão para os demais portais é estimada depois do piloto, com base nos resultados.

---

## Resumo por etapa

| Etapa | Entrega | Esforço (dias úteis) | Com contingência | Início | Fim |
|---|---|---|---|---|---|
| **0. Setup** | Projeto, banco local, login com usuário criado pelo admin, layout base | 5 | 5 | 23/11/2026 | 27/11/2026 |
| **1a. Base** | Cadastro, tarefas, financeiro, migração, deploy AWS, virada | 46 | 53 | 30/11/2026 | 18/02/2027 |
| **1b. Captura e monitoramento** | Caixa de entrada, entrada do Projuris, monitoramento (DJEN por termos, DataJud, Domicílio), triagem, camada de IA, robô de portais (piloto), sistema de locação | 45 | 52 | 19/02/2027 | 05/05/2027 |
| **1c. Inteligência** | IA nas telas, painel de custos, painéis de negócio | 20 | 23 | 06/05/2027 | 07/06/2027 |
| **Total** | | **116** | **133** | | |

**O que mudou na revisão 2:** entram o robô de enriquecimento e o piloto (8 dias); a camada OpenRouter passa da etapa 1c para a 1b.

**O que mudou na revisão 3:** a captura antecipada continua no Projuris. O FocoJur recebe os processos pela API do Projuris (se existir) ou por importação em lote, e assume o monitoramento: DJEN por termos (CNPJ, nome, OAB) com criação automática na caixa de entrada, tela de triagem, chave de monitoramento por processo e alerta de carteira parada (+5 dias líquidos). O fim da Fase 1 vai para 07/06/2027; a virada da 1a não muda.

### Marcos

| Data | Marco |
|---|---|
| 27/11/2026 | Ambiente local pronto, com criação de usuário e primeiro acesso funcionando |
| 18/12/2026 | Ficha do processo e lista de processos prontas para a primeira demonstração ao jurídico |
| 04/01/2027 | Tarefas e prazos prontos (substituto do Planner) |
| 21/01/2027 | Histórico da planilha migrado, com relatório de exceções para o jurídico |
| 29/01/2027 | FocoJur rodando na AWS |
| 05/02/2027 | Fim da operação em paralelo |
| **Semana de 22/02/2027** | **Virada: planilha e Planner passam a ser só leitura** |
| 24/03/2027 | Monitoramento por termos e tela de triagem prontos |
| 31/03/2027 | Camada de IA (OpenRouter) pronta, com registro de custo por chamada |
| **12/04/2027** | **Resultado do piloto do robô: decisão de expandir para outros portais** |
| 05/05/2027 | Entrada do Projuris, monitoramento, triagem e robô (piloto) em produção |
| 07/06/2027 | IA nas telas, painel de custos de IA e painéis de negócio em produção (fim da Fase 1) |

---

## Detalhamento por tarefa

| Etapa | Tarefa | Dias | Início | Fim |
|---|---|---|---|---|
| 0 | Repositório, Docker (Postgres + Mailpit), Next.js, Drizzle, padrões de código | 2 | 23/11 | 24/11 |
| 0 | Better Auth: usuário criado pelo admin com senha temporária, primeiro acesso, perfis e layout base | 3 | 25/11 | 27/11 |
| 1a | Modelo de dados, listas oficiais e tela de administração das listas | 4 | 30/11 | 03/12 |
| 1a | Ficha do processo (Cível, Trabalhista, Procon) com histórico de alterações | 8 | 04/12 | 15/12 |
| 1a | Lista de processos, busca e filtros | 3 | 16/12 | 18/12 |
| 1a | Tarefas e prazos: quadro, fila do dia, alertas | 7 | 21/12 | 04/01 |
| 1a | Financeiro do processo | 3 | 05/01 | 07/01 |
| 1a | Usuários, perfis e auditoria | 2 | 08/01 | 11/01 |
| 1a | Migração da planilha: scripts, normalização, relatório de exceções | 8 | 12/01 | 21/01 |
| 1a | Migração do Planner | 3 | 22/01 | 26/01 |
| 1a | Deploy na AWS (com a infraestrutura) | 3 | 27/01 | 29/01 |
| 1a | Homologação com o jurídico e operação em paralelo | 5 | 01/02 | 05/02 |
| 1a | Contingência (15%) | 7 | 10/02 | 18/02 |
| 1b | Arquitetura de conectores, caixa de entrada e eliminação de duplicados | 5 | 19/02 | 25/02 |
| 1b | Conector Domicílio Judicial Eletrônico | 4 | 26/02 | 03/03 |
| 1b | Movimentações diárias (DJEN e DataJud) | 5 | 04/03 | 10/03 |
| 1b | Entrada do Projuris: conector da API ou importação em lote (Excel/CSV) | 4 | 11/03 | 16/03 |
| 1b | Monitoramento por termos no DJEN (CNPJ, nome, OAB) com criação automática na caixa de entrada | 2 | 17/03 | 18/03 |
| 1b | Tela de triagem de publicações e movimentações | 3 | 19/03 | 23/03 |
| 1b | Chave de monitoramento por processo e alerta de carteira parada | 1 | 24/03 | 24/03 |
| 1b | Camada OpenRouter: modelo por tarefa, reserva, política de dados, registro de uso | 4 | 25/03 | 31/03 |
| 1b | Robô de enriquecimento nos portais (opção C): worker Playwright, extração por IA | 4 | 01/04 | 06/04 |
| 1b | Piloto do robô: eProc + PJe de 1 tribunal, 50 processos e medição | 4 | 07/04 | 12/04 |
| 1b | Integração com o sistema de locação | 4 | 13/04 | 16/04 |
| 1b | Rotinas agendadas e monitoramento | 2 | 19/04 | 20/04 |
| 1b | Homologação | 3 | 22/04 | 26/04 |
| 1b | Contingência (15%) | 7 | 27/04 | 05/05 |
| 1c | IA: resumo, sugestão de prazo, classificação, extração de contrato + tela de aceite | 7 | 06/05 | 14/05 |
| 1c | Painel de custos de IA, PTAX e limite mensal | 4 | 17/05 | 20/05 |
| 1c | Painéis: contingência, causa raiz, Procon | 6 | 21/05 | 28/05 |
| 1c | Homologação | 3 | 31/05 | 02/06 |
| 1c | Contingência (15%) | 3 | 03/06 | 07/06 |

---

## Dependências externas (o que precisa chegar e quando)

| Dependência | Responsável | Precisa até | Impacto se atrasar |
|---|---|---|---|
| Listas oficiais aprovadas (objeto, motivo de encerramento, status) | Jurídico | 03/12/2026 | Ficha do processo nasce com listas provisórias e retrabalho na migração |
| Significado da coluna ATIVO e regras de status | Jurídico | 03/12/2026 | Regra de status errada no cadastro e na migração |
| Planilha Contencioso atualizada para a migração | Jurídico | 12/01/2027 | Migração com dados defasados |
| Exportação do Planner (acesso ao Microsoft Graph ou arquivo exportado) | TI / Jurídico | 22/01/2027 | Tarefas abertas digitadas à mão |
| Ambiente AWS pronto (aplicação, banco, arquivos e um serviço para o robô de portais) | Infraestrutura | 27/01/2027 | **Virada da 1a adiada** |
| Resposta sobre o Projuris: tem API? Se não, permite exportar em Excel/CSV? | Jurídico | 19/02/2027 | Sem resposta, a entrada fica só por cadastro manual do número |
| Credencial da Foco no Domicílio Judicial Eletrônico | Jurídico | 26/02/2027 | Conector do Domicílio adiado |
| Conta no OpenRouter com créditos | DUO / Financeiro | 25/03/2027 | Camada de IA e robô adiados |
| Lista de termos monitorados (CNPJs, nomes, OAB das advogadas) | Jurídico | 17/03/2027 | Monitoramento por termos adiado |
| Avaliação dos termos de uso dos portais do piloto (eProc e PJe escolhido) | Jurídico | 31/03/2027 | Piloto adiado |
| Lista de 50 processos para o piloto, com dados conferidos | Jurídico | 07/04/2027 | Sem base para medir acerto |
| Acesso ao sistema de locação (consulta por contrato) | Time do sistema de locação | 13/04/2027 | Vínculo com contrato fica manual |

O caminho crítico da virada continua sendo o **ambiente AWS**. Vale abrir a solicitação à infraestrutura já em novembro.

---

## Opções para encurtar

| Opção | Ganho estimado | Custo / risco |
|---|---|---|
| **A) Segundo desenvolvedor nas etapas 1b e 1c** (ex.: um nos conectores e no robô, outro na IA e nos painéis) | Fim da Fase 1 cerca de 4 semanas antes (meados de maio/2027) | Precisa liberar mais uma pessoa a partir de fevereiro |
| **B) Migrar o histórico encerrado depois da virada** (antes da virada, só os processos ativos) | Virada cerca de 1 semana antes (meados de fevereiro/2027) | Painéis históricos ficam incompletos por algumas semanas |
| **C) Antecipar o resumo de movimentação por IA para a etapa 1b** (a camada de IA já estará pronta lá) | Advogadas usam IA cerca de 1 mês antes | A etapa 1b cresce 2 a 3 dias |
| **D) Manter o plano atual** | Nenhum | Prazo final em 07/06/2027 |

---

## Andamento e ajustes (30/11/2026)

A estimativa e o detalhamento acima são o plano original (revisão 3) e ficam como estão. Esta seção é a lista de trabalho do Planner, atualizada em 30/11/2026, com o progresso real. Legenda: ▲ progresso alterado · ✎ nome alterado · ➕ tarefa nova. As datas das tarefas novas são sugestões.

**Decisão de 30/11/2026:** o ambiente na Vercel (com Neon) serve **só para testes e validações com o Jurídico**; a **produção vai para a AWS**. Limites da Vercel (agendador irregular, limite de 5 minutos por execução, sem e-mail) não são bloqueio: resolvem-se no deploy da AWS com o worker contínuo, SES, S3 e backup do RDS.

| Tarefa | Início | Fim | Progresso |
|---|---|---|---|
| [0] Repositório, Docker (Postgres + Mailpit), Next.js, Drizzle e padrões de código | 23/11/2026 | 23/11/2026 | 100% |
| [1a] Financeiro do processo (custas, honorários, correspondentes, escritório externo) | 23/11/2026 | 23/11/2026 | 100% |
| [1a] ✎ Usuários, perfis (admin master, advogado) e auditoria detalhada | 23/11/2026 | 23/11/2026 | 100% |
| [1a] Ficha do processo (Cível, Trabalhista, Procon) com histórico de alterações | 23/11/2026 | 23/11/2026 | 100% |
| [0] Better Auth: usuário criado pelo admin (senha temporária), primeiro acesso, perfis e layout base | 23/11/2026 | 23/11/2026 | 100% |
| [1a] Lista de processos, busca e filtros | 23/11/2026 | 23/11/2026 | 100% |
| [1a] Modelo de dados, listas oficiais e tela de administração das listas | 23/11/2026 | 23/11/2026 | 100% |
| [1a] ✎ Tarefas e prazos: quadro, calendário, vários responsáveis e alertas | 23/11/2026 | 23/11/2026 | 100% |
| [1b] Monitoramento por termos no DJEN (CNPJ, nome, OAB) com criação automática na caixa de entrada | 23/11/2026 | 23/11/2026 | 100% |
| [0] Contingência (15%) — reserva de esforço da etapa 0 | 23/11/2026 | 23/11/2026 | 100% |
| [1b] ➕ Tela de Alertas: detalhes do que chegou, atualizar tarefa existente e sem alerta repetido | 24/11/2026 | 30/11/2026 | 100% |
| [1a] ➕ Ambiente de testes na nuvem (Vercel + Neon + arquivos privados + agendador no GitHub) | 27/11/2026 | 30/11/2026 | 100% |
| [1b] ➕ Confirmar com a Projuris a API oficial e o módulo "Novos processos 1ª instância" | 01/12/2026 | 11/12/2026 | 0% |
| [1b] ➕ Mapear com o Jurídico o processo dos portais (login por portal, pelo menos 4 vezes ao dia) | 07/12/2026 | 11/12/2026 | 0% |
| [1a] Migração da planilha: scripts, normalização e relatório de exceções | 22/12/2026 | 04/01/2027 | 70% |
| [1a] Migração do Planner (tarefas abertas e histórico) | 05/01/2027 | 06/01/2027 | 70% |
| [1a] ➕ Linha do tempo do Planner na tela de Tarefas (opcional) | 12/01/2027 | 13/01/2027 | 100% |
| [1b] ▲ Arquitetura de conectores, caixa de entrada e eliminação de duplicados | 19/01/2027 | 22/01/2027 | 95% |
| [1a] ➕ Revisão de segurança e LGPD (repositório privado, dados na nuvem de testes) | 25/01/2027 | 26/01/2027 | 0% |
| [1b] Conector Domicílio Judicial Eletrônico | 25/01/2027 | 27/01/2027 | 10% |
| [1a] Deploy na AWS (aplicação, banco, arquivos, serviço do robô) | 27/01/2027 | 29/01/2027 | 20% |
| [1a] ➕ Worker agendado na AWS (jobs de captura em horário exato) | 27/01/2027 | 29/01/2027 | 0% |
| [1a] ➕ E-mail do sistema na AWS (SES, domínio e remetente) | 27/01/2027 | 29/01/2027 | 0% |
| [1a] ➕ Backup e restauração do banco (RDS) | 27/01/2027 | 29/01/2027 | 0% |
| [1b] ▲ Movimentações diárias (DJEN e DataJud) | 28/01/2027 | 02/02/2027 | 70% |
| [1a] ➕ Zerar e recarregar o banco antes da homologação | 29/01/2027 | 29/01/2027 | 0% |
| [1a] ▲ Homologação com o Jurídico e operação em paralelo | 01/02/2027 | 05/02/2027 | 10% |
| [1a] ➕ Capacitação do Jurídico (manual curto e treinamento) | 01/02/2027 | 05/02/2027 | 0% |
| [1b] ▲ Entrada do Projuris: conector de API ou importação em lote (Excel/CSV) | 03/02/2027 | 05/02/2027 | 85% |
| [1a] Contingência (15%) — reserva de esforço da etapa 1a | 10/02/2027 | 18/02/2027 | 70% |
| [1b] Tela de triagem de publicações e movimentações | 12/02/2027 | 15/02/2027 | 95% |
| [1b] Chave de monitoramento por processo e alerta de carteira parada (+5 dias líquidos) | 16/02/2027 | 16/02/2027 | 90% |
| [1b] Camada OpenRouter: modelo por tarefa, modelo reserva, política de dados e registro de uso | 17/02/2027 | 19/02/2027 | 85% |
| [1b] Robô de enriquecimento nos portais (opção C): worker Playwright e extração por IA | 22/02/2027 | 24/02/2027 | 50% |
| [1b] Piloto do robô: eProc + PJe de 1 tribunal, 50 processos e medição de acerto | 25/02/2027 | 01/03/2027 | 0% |
| [1b] Integração com o sistema de locação (contrato, loja, placa, modelo) | 02/03/2027 | 04/03/2027 | 0% |
| [1b] Rotinas agendadas e monitoramento (jobs de captura, movimentações e câmbio) | 05/03/2027 | 05/03/2027 | 85% |
| [1b] Homologação da etapa 1b | 08/03/2027 | 10/03/2027 | 0% |
| [1b] Contingência (15%) — reserva de esforço da etapa 1b | 11/03/2027 | 17/03/2027 | 40% |
| [1c] IA nas telas: resumo, sugestão de prazo, classificação, extração de contrato + tela de aceite | 18/03/2027 | 24/03/2027 | 80% |
| [1c] Painel de custos de IA, PTAX diária e limite mensal com alerta | 25/03/2027 | 30/03/2027 | 90% |
| [1c] Painéis de negócio: contingência, causa raiz e Procon | 31/03/2027 | 05/04/2027 | 90% |
| [1c] Homologação da etapa 1c | 06/04/2027 | 08/04/2027 | 0% |
| [1c] Contingência (15%) — reserva de esforço da etapa 1c | 09/04/2027 | 12/04/2027 | 0% |

**Pendências externas que seguram itens:** credencial do Domicílio Judicial; chave do OpenRouter (itens de IA); planilha e export do Planner reais (migrações); resposta da Projuris sobre a API oficial; termos de uso dos portais e a conversa com o Jurídico (robô); domínio e DNS com o TI (e-mail); ambiente AWS.


---

## Revisão 4: decisões e andamento (03/12/2026)

As seções acima ficam como histórico. Esta revisão registra o que mudou desde 30/11/2026. **As datas não foram alteradas**: o Gantt da plataforma e este documento têm datas diferentes e falta o Jurídico/Lailson dizer qual vale; até lá, valem as datas do Gantt da plataforma para o acompanhamento e as deste documento para o plano contratado.

**Decisões**

- Conectores em produção: **só DJEN e Projuris**. **Domicílio e DataJud saem** (o item "Conector Domicílio" deixa de existir e a credencial do Domicílio sai das dependências). Tudo mais vem por **robô com login por portal, pelo menos 4 vezes ao dia**; isso exige atualizar a regra do PRD (seção 9.4, feita na versão 1.4) e liberar o piloto.
- Produção na **AWS, vazia**: a tarefa "Zerar e recarregar o banco" vira **"Carga inicial da AWS"** (importação da planilha com relatório de exceções e conferência pelo Jurídico). A Vercel segue só para validação.
- **Painel de Contencioso**, exportação (Excel e PDF) e **Agenda editável** entram no escopo (RF-128 a RF-131).

**Entregue desde a revisão anterior**

| Item | Situação |
|---|---|
| Painel de Contencioso (metas, comparativos, causas, pedidos, lojas, consolidado, pagamentos por tipo; diárias e metas configuráveis) | Pronto, em teste na Vercel |
| Gráficos com números, cores da marca e exportação Excel/PDF nos dois painéis | Pronto, em teste na Vercel |
| Agenda editável (remarcar audiência, prazos e acompanhamento) | Pronto |
| Hora das publicações igual à do portal (data sem hora quando a fonte não traz; hora do evento do texto) | Pronto |
| Infraestrutura da AWS em código (rede, banco, arquivos, segredos, app, worker, e-mail, alarmes, acesso do GitHub), fluxos de teste e publicação e roteiro | Escrito e validado localmente; **nunca aplicado** na conta AWS |

**Dependências que continuam abertas:** conta e permissão AWS (Infraestrutura), domínio e DNS, planilha histórica para ensaiar a importação, números mensais de diárias, lista de portais/credenciais/janela do robô e resposta do Projuris sobre a API oficial.


---

## Revisão 5: lista de trabalho atualizada (10/12/2026)

Legenda: ▲ progresso alterado · ✎ nome alterado · ➕ tarefa nova · ⛔ travada por decisão externa. **As datas não foram alteradas** (mesma situação da revisão 4).

| Tarefa | Progresso | Observação |
|---|---|---|
| [0] Repositório, Docker, Next.js, Drizzle e padrões | 100% | |
| [0] Better Auth, primeiro acesso, perfis e layout base | 100% | |
| [0] Contingência da etapa 0 | 100% | |
| [1a] Modelo de dados, listas oficiais e administração | 100% | ▲ listas de RH (30 tipos de desligamento, 395 cargos, 21 lojas) e descrição em todos os itens |
| [1a] Ficha do processo com histórico | 100% | ▲ Loja como escolha da lista oficial, flexível na importação |
| [1a] Lista de processos, busca e filtros | 100% | |
| [1a] Financeiro do processo | 100% | |
| [1a] ✎ Usuários, perfis e auditoria detalhada | 100% | |
| [1a] ✎ Tarefas e prazos (quadro, calendário, Agenda editável) | 100% | |
| [1b] Monitoramento por termos no DJEN | 100% | |
| [1b] ➕ Tela de Publicações (antes Alertas) | 100% | ▲ resumo e prazo com a IA, individual e em massa |
| [1a] ➕ Ambiente de testes na nuvem (Vercel + Neon) | 100% | |
| [1a] ➕ Painel de Contencioso, exportação Excel/PDF | 100% | RF-128 a RF-131 |
| [1a] ➕ Central de ajuda e tour guiado | 100% | ▲ textos atualizados em 10/12 |
| [1b] ▲ Triagem de distribuições | 97% | ▲ análise da IA reforçada (valor, datas, DJEN automático, confiança, pedidos trabalhistas) e análise em massa |
| [1b] ▲ Arquitetura de conectores, caixa de entrada e duplicados | 95% | |
| [1b] ✎ Movimentações diárias (DJEN e Projuris) | 80% | ▲ DataJud saiu do escopo de produção |
| [1b] ▲ Entrada do Projuris | 90% | falta resposta sobre API oficial |
| [1b] ⛔ Conector Domicílio | — | removido do escopo (revisão 4) |
| [1b] Chave de monitoramento e carteira parada (30 dias) | 100% | |
| [1b] ▲ Camada OpenRouter | 100% | `data_collection`/`zdr` conferidos na documentação; sem modelo reserva por ora (decisão de 10/12/2026) |
| [1c] ▲ IA nas telas | 95% | exclusão de sugestão recusada, pedir nova, análise em massa; automático desligado (`AI_AUTO_ENRICH`) |
| [1c] Custos de IA, PTAX e limite mensal | 100% | ao atingir 100% do limite o sistema alerta e suspende (padrão; decisão de 10/12/2026) |
| [1c] Painéis de negócio | 95% | |
| [1a] Migração da planilha | 80% | ▲ importador lê Cargo, Tipo de desligamento e Loja com sinônimos, ensaiado com planilha fictícia; falta ensaiar com a planilha real |
| [1a] Migração do Planner | 70% | falta o export real |
| [1a] ➕ Triagem: levar Cargo e Tipo de desligamento até o processo trabalhista | 100% | importação → Triagem → processo confirmado; teste de ensaio com planilha fictícia (`trabalhista-importacao.test.ts`) |
| [1a] ➕ Planilha das listas para revisão do Jurídico e roteiro de validação | 100% | `docs/listas-oficiais-para-revisao.xlsx` e `docs/ROTEIRO-VALIDACAO.md`; falta o Jurídico revisar |
| [1a] ➕ Esteira de publicação (CI com tsc/build/auditoria e deploy após testes) | 90% | deploy da Vercel por `VERCEL_DEPLOY_ENABLED` (exige segredos); AWS segue desligada até `AWS_DEPLOY_ENABLED=true` |
| [1a] ➕ Revisão de segurança | 85% | `docs/SEGURANCA.md`; LGPD retirada do escopo (uso interno do Jurídico, decisão de 10/12/2026); falta repetir a revisão na AWS real e testar a restauração do backup |
| [1a] Deploy na AWS (infra em código) | 25% | escrita e validada, nunca aplicada; depende de conta AWS |
| [1a] ➕ Worker, e-mail (SES), backup do RDS | 30% | código revisado (rotinas, alarmes de banco e SES); depende da AWS e do domínio |
| [1a] ➕ Carga inicial da AWS (antes "Zerar e recarregar") | 0% | |
| [1a] ▲ Homologação com o Jurídico | 15% | |
| [1a] ➕ Capacitação do Jurídico | 0% | |
| [1a] ➕ Linha do tempo do Planner (opcional) | 100% | feita em 10/12/2026 e no ar: quinta visão de Tarefas, barra com prazo limite em destaque, por responsável ou coluna, 2 ou 6 semanas, tema escuro e celular conferidos |
| [1b] ➕ Integração com o sistema de locação | 0% | depende do time responsável |
| [1b] Rotinas agendadas e monitoramento | 90% | ▲ alarmes de conector (falha ou parcial 3 vezes seguidas; DJEN parado), no máximo 1 aviso por dia, com testes; falta configurar o e-mail (SMTP/SES, adiado) e rodar o worker na AWS |
| [1b][1c] Homologações e contingências restantes | 0–40% | |

**Pendências externas:** conta AWS, domínio e DNS (e-mail), planilha e export do Planner reais e validação da lista de termos do DJEN pelo Jurídico. Fora do escopo desde 10/12/2026: robô de portais, API oficial do Projuris, modelo reserva da IA e LGPD.

### Lista do Planner conferida em 10/12/2026 (alterações a fazer no Planner)

Nomes como estão no Planner. Só estão as tarefas cujo progresso deve mudar; as demais ficam como estão.

| Tarefa (nome no Planner) | De | Para | Motivo |
|---|---|---|---|
| Atualizar PRD e cronograma: conectores só DJEN e Projuris, demais por robô | 0% | 100% | PRD v1.4 (03/12) e Revisões 4 e 5 do cronograma |
| Deduplicação entre fontes: o mesmo andamento do portal, do DJEN e do Projuris | 0% | 100% | feita em 03/12: um único alerta, com "Também recebido por" |
| Planilha das listas para o Jurídico revisar e roteiro de validação | 50% | 90% | `docs/listas-oficiais-para-revisao.xlsx` e `docs/ROTEIRO-VALIDACAO.md`; falta o Jurídico revisar |
| Campos que faltam da planilha e cadastro de tipos de pedido | 0% | 60% | Cargo, Tipo de desligamento, meses e Loja no importador e na Triagem; pedidos trabalhistas em lista; falta confrontar com a planilha real |
| Migração da planilha: scripts, normalização e relatório de exceções | 70% | 80% | ensaio com planilha trabalhista fictícia (`trabalhista-importacao.test.ts`) |
| Esteira de publicação: testes automáticos e deploy sem passo manual | 50% | 90% | CI com tipos, testes, build, auditoria e deploy da Vercel após testes (precisa de `VERCEL_DEPLOY_ENABLED` e segredos); AWS segue desligada |
| Revisão de segurança e LGPD (inclui o cofre de credenciais do robô) | 50% | 85% | LGPD fora do escopo (uso interno); renomear para "Revisão de segurança (inclui o cofre de credenciais do robô)"; falta repetir na AWS real |
| Plano de virada e volta atrás (cutover e rollback) | 0% | 80% | `docs/PLANO-VIRADA.md` escrito; falta ensaiar a restauração e a aprovação do Jurídico |
| Domínio próprio e HTTPS da produção | 0% | 40% | certificado e listener HTTPS no Terraform; falta o domínio e o DNS (TI) |
| Monitoramento de erros e logs em produção (AWS) | 0% | 40% | grupos de log e alarmes (app, worker, banco, memória, SES) no Terraform; nunca aplicado |
| E-mail do sistema na AWS (SES, domínio e remetente) | 10% | 30% | identidade, DKIM e alarmes de rejeição/reclamação escritos; falta domínio |
| Backup e restauração do banco (RDS) | 10% | 30% | backup de 30 dias e proteção contra exclusão no Terraform; falta testar a restauração |
| Worker agendado na AWS (substitui o agendador do GitHub (cronjobs)) | 10% | 30% | rotinas revisadas: só DJEN e Projuris, Projuris 6h15–20h15 como no agendador atual |
| Camada OpenRouter: modelo por tarefa, modelo reserva, política de dados e registro de uso | 95% | 100% | `data_collection`/`zdr` conferidos; registro de uso não guarda o texto; sem modelo reserva por ora |
| Linha do tempo do Planner na tela de Tarefas (opcional) | 0% | 100% | feita e no ar (visão `?layout=timeline`) |
| Decidir o que fazer ao atingir 100% do limite de IA | — | 100% | alerta e suspende (padrão no código) |
| Cofre de credenciais por portal | 0% | 10% | segredos no Secrets Manager já previstos; depende da decisão sobre o robô |

**Dependem de outras pessoas (nada a fazer por enquanto):** aprovar listas e coluna ATIVO, lista completa de status, planilha Contencioso atualizada e importação (planilha), Ambiente AWS (Infraestrutura), robô (execução 4×/dia, cofre, piloto) e integração com o sistema de locação (decisões do Jurídico/time), termos do DJEN, decisão do limite de IA.

**Opcional:** campo "início planejado" na tarefa (a barra da Linha do tempo hoje parte da data de criação); só se o Jurídico pedir.


### Nomes e progresso do Planner conferidos em 10/12/2026 (lista colada pelo Jurídico)

A lista do Planner foi conferida com esta revisão e está igual. Nomes que passaram a valer (os das seções anteriores ficam como histórico):

| Nome antigo | Nome atual |
|---|---|
| Revisão de segurança e LGPD (inclui o cofre de credenciais do robô) | Revisão de segurança |
| Chave de monitoramento por processo e alerta de carteira parada (+5 dias líquidos) | … carteira parada (30 dias) |
| Atualizar PRD e cronograma: conectores só DJEN e Projuris, demais por robô | … conectores só DJEN e Projuris |
| Ambiente AWS entregue pela Infraestrutura (… serviço do robô) | … (aplicação, banco, arquivos) |
| Deploy na AWS (aplicação, banco, arquivos, serviço do robô) | … (aplicação, banco, arquivos) |

Atualização de 10/12/2026 (à noite): "Rotinas agendadas e monitoramento" de 85% para 90%.

Retiradas do Planner: "Cofre de credenciais por portal" e "Execução agendada do robô (4× ao dia)…". Única tarefa sem porcentagem fechada: "Validar a lista de termos monitorados do DJEN", em andamento com o Jurídico.

### Decisões de 10/12/2026 (tarefas a retirar ou fechar no Planner)

- **Sem robô de portais.** Retirar do Planner: "Cofre de credenciais por portal", "Execução agendada do robô (4× ao dia), retentativas e aviso quando um portal falha" e qualquer item de piloto/robô de enriquecimento. Fora também do PRD (seção 9.4, questões 7 e 9). O código do robô (`worker/portal.ts`, `src/lib/portals`) fica desligado.
- **Revisão de segurança:** sem o cofre do robô, o nome fica "Revisão de segurança" (85%).
- **Projuris, API oficial:** pergunta retirada; a captura segue pelo login. Retirar "Confirmar com a Projuris a API oficial", se ainda existir no Planner.
- **Lista de termos do DJEN:** segue em andamento (tarefa "Validar a lista de termos monitorados do DJEN").
- **Modelo reserva da IA:** não haverá por enquanto. A tarefa "Camada OpenRouter" pode ir a 100% sem ele.
- **Limite de IA a 100%:** **alerta e suspende**. A tarefa "Decidir o que fazer ao atingir 100% do limite de IA" fica 100%; a suspensão passou a ser o padrão no código (`AI_SUSPEND_AT_LIMIT`, só desliga com `false`).

- **Linha do tempo do Planner** (tarefa opcional): feita em 10/12/2026 como quinta visão da tela de Tarefas (`?layout=timeline`, opção A: barra da abertura da tarefa até o prazo limite, sem campo novo no banco; por responsável ou por coluna; 2 ou 6 semanas; marca do prazo interno e de hoje). Tarefa vai a 100%. Refeita no mesmo dia: prazo limite em destaque (corpo esmaecido, bloco forte), data escrita na ponta das barras que passam da janela, grupos com "Mostrar mais" e dica no celular. Também em 10/12/2026 foram apagadas do banco de testes 32 tarefas "Tarefa editável…" geradas por testes automáticos.

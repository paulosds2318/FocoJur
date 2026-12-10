# Roteiro de validação com o Jurídico (ambiente de testes)

Endereço: https://focojur.vercel.app (dados de teste; a produção será na AWS). Marque cada item como OK ou descreva o problema. Antes, revise a planilha `docs/listas-oficiais-para-revisao.xlsx` (gerada por `pnpm listas:exportar`).

## 1. Listas oficiais
- [ ] Abrir Listas oficiais; conferir tipos de desligamento (30), cargos, lojas (21) e a descrição de cada lista.
- [ ] Editar uma descrição, salvar e conferir na Auditoria.
- [ ] Cadastrar uma loja nova e vê-la no campo Loja de um processo.

## 2. Distribuições e Triagem
- [ ] Abrir uma distribuição; ver as partes, a conferência da Foco e "Conferir parte" quando houver.
- [ ] Clicar em "Buscar publicações no DJEN" (processo com e sem publicações).
- [ ] Pedir a sugestão da IA em um item; ver confiança, "Faltou no texto" e pedidos trabalhistas.
- [ ] Marcar vários itens e usar a análise em massa (até 20).
- [ ] Recusar uma sugestão, excluí-la e pedir uma nova; conferir que o item volta a "Novo".
- [ ] Confirmar o processo (Loja pela lista), marcar duplicado e descartar com motivo.

## 3. Publicações
- [ ] Filtrar por período; abrir uma publicação e ver "O que chegou de novo" e "Também recebido por".
- [ ] "Gerar resumo e prazo com a IA" em uma publicação e em várias (em massa); conferir que o prazo final é calculado pelo sistema.
- [ ] Criar tarefa com prazo; atualizar tarefa existente; ignorar com motivo.

## 4. Processos e ficha
- [ ] Buscar e filtrar; abrir a ficha de cada carteira (Cível, Trabalhista, Procon).
- [ ] Trabalhista: cargo, tipo de desligamento, pedidos.
- [ ] Risco com histórico; exportar para Excel.
- [ ] Carteira parada (30 dias) no filtro e no Lembretes do Início.

## 5. Tarefas e Agenda
- [ ] Quadro por coluna, Grade e Calendário; mover, concluir, vários responsáveis.
- [ ] Remarcar audiência e prazo na Agenda.

## 6. Painéis
- [ ] Painel de Contencioso e Painéis gerais: conferir números contra a planilha de out/2026; exportar Excel e PDF.

## 7. Importação da base
- [ ] Enviar uma planilha de teste; conferir o de-para (inclui Cargo, Tipo de desligamento e Loja), a prévia e as exceções.
- [ ] Executar e baixar o relatório.

## 8. Conta, ajuda e permissões
- [ ] Trocar senha e ver sessões em Minha conta; tour e Central de ajuda.
- [ ] Entrar como advogado(a) e como leitura: conferir o que aparece e o que não.

## 9. IA e custos (só admin)
- [ ] Modelos de IA: modelo por tarefa; Custos de IA do período.
- [ ] Confirmar que a IA não gera nada sozinha (só ao clicar).

Resultado: _____ itens OK, _____ ajustes pedidos. Responsável: __________ Data: __________

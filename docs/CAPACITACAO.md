# Material de capacitação — FocoJur

Para o time do Jurídico. Duas sessões de cerca de 1h30, com prática em ambiente de teste, mais uma sessão de dúvidas na primeira semana de uso.

## Plano

| Sessão | Conteúdo | Prática |
|---|---|---|
| 1 — Rotina diária | Início, Alertas, Triagem, Agenda | Tratar 5 alertas; remarcar uma audiência |
| 2 — Processos e painéis | Ficha do processo, campos trabalhistas e cíveis, pagamentos, Painéis, exportação | Completar a ficha de um processo trabalhista; exportar um painel |
| 3 — Dúvidas (semana 1) | O que travou na prática | Casos reais |

## 1. Visão geral

O FocoJur reúne os processos das três carteiras (Cível, Trabalhista, Procon), recebe as publicações do DJEN e do Projuris, avisa prazos e mostra os indicadores do Contencioso.

**Regra de ouro:** o número do processo nunca se repete. Se o processo já existe, o sistema usa o existente.

## 2. Rotina diária (10 minutos)

1. **Início:** veja a Agenda do dia e da semana (audiências, prazos limite e prazos internos).
2. **Alertas:** o sino lista cada movimentação; os contadores contam **processos**. Abra, leia e marque como tratado. Se a mesma atualização veio de mais de uma fonte (DJEN, Projuris, portal), aparece **um alerta só**, com "Também recebido por" indicando as outras fontes.
3. **Triagem:** processos novos (Distribuições) aguardam confirmação. Confirme a carteira e os dados; o processo passa a ser monitorado.

## 3. Agenda: remarcar sem sair da tela

- Em **Início**, quem tem permissão de escrita vê o botão de editar em cada compromisso.
- **Audiência:** data **e** horário obrigatórios (horário de Brasília).
- **Prazo limite:** não pode ficar antes do prazo interno; hora é opcional.
- **Prazo interno:** não pode passar do prazo limite.
- Datas impossíveis (como 31/02) são recusadas. Toda remarcação fica na Auditoria.

## 4. Ficha do processo

- **Trabalhista:** região, liderança, advogado e telefone da audiência, internalizar, depósito recursal (pago, a compensar etc.), datas de envio ao escritório, mês de admissão e de desligamento, cargo, tipo de dispensa e **pedidos** (escolha na lista; alimenta o ranking de pedidos do painel).
- **Cível:** data de envio ao escritório, data de ciência do Jurídico, recebedor e advogado da audiência.
- Datas no formato do campo; mês como AAAA-MM.

## 5. Painéis

- **Painel geral** e **Painel de Contencioso**: filtre por carteira e período.
- Os gráficos mostram os números; a tabela abaixo traz os mesmos dados.
- **Exportar:** botões no cabeçalho — **Excel** (todas as tabelas) e **PDF** (impressão em A4 paisagem; escolha "Salvar como PDF").
- Em celular, os gráficos largos rolam para o lado.

## 6. Importação da planilha (só quem administra)

- Processos **ativos** vão para a Triagem; **encerrados** são criados direto.
- O relatório separa **problemas graves** (linha não entra) de **avisos** (entra, mas confira). Datas de recebimento e de encerramento são validadas; data impossível ou encerramento antes do recebimento é grave.
- Rode primeiro com `--dry-run`, corrija a planilha e só então importe. Reimportar é seguro.

## 7. Perguntas frequentes

**Apareceu o mesmo andamento duas vezes.** Se o texto é o mesmo e a data difere em até 3 dias, o sistema junta. Se o texto realmente difere, são andamentos diferentes.

**Não consigo editar a Agenda.** Seu papel é só leitura; peça ao administrador.

**O painel está sem recebimento.** O processo não tem data de recebimento preenchida; complete na ficha.

**Errei uma remarcação.** Remarque de novo; a Auditoria guarda o histórico.

**O DataJud não atualizou.** Ele só consulta a partir das 6h30.

## 8. Quem chamar

Dúvida de uso: responsável do Jurídico. Sistema fora do ar ou dado errado: Desenvolvimento (ver `PLANO-VIRADA.md`).

## 9. Lista de verificação do treinamento

- [ ] Tratou alertas e entendeu "Também recebido por"
- [ ] Confirmou um processo na Triagem
- [ ] Remarcou audiência, prazo limite e prazo interno
- [ ] Preencheu campos trabalhistas e escolheu pedidos
- [ ] Exportou um painel em Excel e em PDF
- [ ] Sabe a quem recorrer

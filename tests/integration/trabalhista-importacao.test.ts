import 'dotenv/config';
import { eq, like, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Ensaio do importador com planilha trabalhista fictícia: cargo, tipo de desligamento e loja com variações, nos dois caminhos (encerrado e ativo → Triagem). */
const PFX = '99845';
const N = (i: number) => `${PFX}${String(i).padStart(3, '0')}0220255040001`.slice(0, 20);
const HEADERS = ['Processo', 'Cargo do reclamante', 'Tipo de Desligamento', 'Mês de admissão', 'Mês de desligamento', 'Unidade', 'Demandante', 'Status', 'Data de encerramento', 'Data de recebimento'];
let adminId: string;

async function limpa() {
  const { db } = await import('@/db');
  const { cases } = await import('@/db/schema/case');
  const { inboxItem } = await import('@/db/schema/inbox');
  for (const t of ['case_labor_claim', 'case_labor', 'case_party', 'case_risk', 'case_civil', 'case_procon']) {
    await db.execute(sql.raw(`delete from ${t} where case_id in (select id from "case" where number like '${PFX}%')`));
  }
  await db.delete(inboxItem).where(like(inboxItem.caseNumber, `${PFX}%`));
  await db.delete(cases).where(like(cases.number, `${PFX}%`));
}

beforeAll(async () => {
  const { db } = await import('@/db');
  const { user } = await import('@/db/schema');
  await limpa();
  adminId = (await db.select().from(user).where(eq(user.role, 'admin')).limit(1))[0].id;
});
afterAll(limpa);

describe('importação trabalhista', () => {
  it('grava cargo, desligamento e loja nos encerrados e leva os ativos à Triagem até o processo confirmado', async () => {
    const { db } = await import('@/db');
    const { lookup } = await import('@/db/schema/lookups');
    const { cases, caseLabor } = await import('@/db/schema/case');
    const { inboxItem } = await import('@/db/schema/inbox');
    const { mapHeaders, rowToRecord } = await import('@/lib/migration/spreadsheet');
    const { writeRecords } = await import('@/server/base-import');
    const { confirmInboxItem } = await import('@/server/inbox');

    const lk = await db.select().from(lookup);
    const role = lk.find((l) => l.type === 'job_role' && l.active)!;
    const dismissal = lk.find((l) => l.type === 'dismissal_type' && l.active)!;
    const idx = mapHeaders(HEADERS);
    const kind = { portfolio: 'labor' as const };
    // 1: encerrado, rótulos em caixa diferente; 2: ativo, cargo desconhecido (não pode travar nada)
    const rows = [
      [N(1), role.label.toUpperCase(), dismissal.label.toLowerCase(), '03/2020', '2025-06-10', 'poa', 'Fulano Teste', 'Encerrado', '10/07/2025', '01/02/2025'],
      [N(2), role.label, dismissal.label, '03/2021', '', 'Loja Inexistente XYZ', 'Beltrano Teste', 'Em andamento', '', '01/11/2026'],
      [N(3), 'Cargo Que Não Existe Em Lista Nenhuma', dismissal.label, '', '', '', 'Cicrano Teste', 'Em andamento', '', '01/11/2026'],
    ];
    const records = rows.map((r, i) => rowToRecord('Trabalhista 2026', i + 2, kind, idx, r as unknown[])!);
    expect(records[0].dismissalMonth).toBe('06/2025');
    const { stats, unknown } = await writeRecords(records, { actorId: adminId });
    expect(stats.created).toBe(1); // o encerrado
    expect(stats.toInbox).toBe(2); // os dois ativos
    expect(unknown.some((u) => u.type === "job_role")).toBe(false); // o cargo desconhecido só vale para ativo (Triagem)

    const [c1] = await db.select().from(cases).where(eq(cases.number, N(1)));
    const [l1] = await db.select().from(caseLabor).where(eq(caseLabor.caseId, c1.id));
    expect(l1.jobRoleId).toBe(role.id);
    expect(l1.dismissalTypeId).toBe(dismissal.id);
    expect(l1.dismissalMonth).toBe('06/2025');
    expect(l1.admissionMonth).toBe('03/2020');

    const [item2] = await db.select().from(inboxItem).where(eq(inboxItem.caseNumber, N(2)));
    expect((item2.parsed as { jobRole?: string }).jobRole).toBe(role.label);
    const res = await confirmInboxItem(adminId, item2.id, { portfolio: 'labor', jobRoleId: role.id, dismissalTypeId: dismissal.id, admissionMonth: '03/2021', dismissalMonth: '', plaintiff: 'Beltrano Teste', costCenter: 'Loja Inexistente XYZ' });
    expect(res?.ok ?? true).toBe(true);
    const [c2] = await db.select().from(cases).where(eq(cases.number, N(2)));
    const [l2] = await db.select().from(caseLabor).where(eq(caseLabor.caseId, c2.id));
    expect(l2.jobRoleId).toBe(role.id);
    expect(l2.admissionMonth).toBe('03/2021');
    expect(c2.costCenter).toBe('LOJA INEXISTENTE XYZ'); // fora da lista: mantido, nunca descartado
  });
});

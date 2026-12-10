import { and, eq } from 'drizzle-orm';
import { storeMatcher } from './stores';
import { z } from 'zod';
import { db } from '@/db';
import { caseCivil, caseLabor, caseLaborClaim, caseParty, caseProcon, rentalLink } from '@/db/schema/case';
import { audit } from '@/lib/audit';
import { isValidDay } from '@/lib/deadlines';
import { isContractCode, isReservationCode } from '@/lib/rental-code';

const validDay = isValidDay;

// ---------- ficha: causa raiz, partes e contrato ----------
export async function updateRootCause(
  actorId: string,
  caseId: string,
  raw: { avoidable: string; rootCauseArea: string; rootCause: string },
) {
  const avoidable = raw.avoidable === 'true' ? true : raw.avoidable === 'false' ? false : null;
  const patch = { avoidable, rootCauseArea: raw.rootCauseArea.trim() || null, rootCause: raw.rootCause.trim() || null };
  const [before] = await db.select().from(caseCivil).where(eq(caseCivil.caseId, caseId));
  if (!before) return { ok: false as const, error: 'A causa raiz existe só para processos cíveis.' };
  await db.update(caseCivil).set(patch).where(eq(caseCivil.caseId, caseId));
  await audit({
    actorId, entity: 'case', entityId: caseId, action: 'update',
    diff: { avoidable: { before: before.avoidable, after: avoidable }, rootCause: { before: before.rootCause, after: patch.rootCause } },
  });
  return { ok: true as const };
}

/** Campos cíveis editáveis na ficha. Só muda o que veio no formulário (cada formulário manda os seus). */
export async function updateCivilFields(actorId: string, caseId: string, raw: Record<string, string>) {
  const [before] = await db.select().from(caseCivil).where(eq(caseCivil.caseId, caseId));
  if (!before) return { ok: false as const, error: 'Estes campos existem só para processos cíveis.' };
  const id = (k: string) => (raw[k]?.trim() ? raw[k].trim() : null);
  const patch: Partial<typeof before> = {};
  if ('subjectId' in raw) patch.subjectId = id('subjectId');
  if ('subjectSecondaryId' in raw) patch.subjectSecondaryId = id('subjectSecondaryId');
  if ('claimId' in raw) patch.claimId = id('claimId');
  if ('reservationOriginId' in raw) patch.reservationOriginId = id('reservationOriginId');
  if ('contractSigned' in raw) patch.contractSigned = raw.contractSigned === 'true' ? true : raw.contractSigned === 'false' ? false : null;
  if ('negative404Reason' in raw) patch.negative404Reason = id('negative404Reason');
  if ('receiverId' in raw) patch.receiverId = id('receiverId');
  if ('hearingLawyer' in raw) patch.hearingLawyer = id('hearingLawyer');
  for (const k of ['sentToFirmAt', 'legalNotifiedAt'] as const) {
    if (!(k in raw)) continue;
    const v = id(k);
    if (v !== null && !validDay(v)) return { ok: false as const, error: 'Data inválida.' };
    patch[k] = v;
  }
  if (!Object.keys(patch).length) return { ok: true as const };
  await db.update(caseCivil).set(patch).where(eq(caseCivil.caseId, caseId));
  const diff: Record<string, { before: unknown; after: unknown }> = {};
  for (const [k, v] of Object.entries(patch)) {
    const old = (before as Record<string, unknown>)[k] ?? null;
    if (old !== v) diff[k] = { before: old, after: v };
  }
  if (Object.keys(diff).length) await audit({ actorId, entity: 'case', entityId: caseId, action: 'update', diff });
  return { ok: true as const };
}

export async function updateProconFields(actorId: string, caseId: string, raw: { agency: string; kind: string; trackingNumber: string }) {
  const [before] = await db.select().from(caseProcon).where(eq(caseProcon.caseId, caseId));
  if (!before) return { ok: false as const, error: 'Estes campos existem só para processos do Procon.' };
  const kind: 'digital' | 'physical' | null = raw.kind === 'digital' ? 'digital' : raw.kind === 'physical' ? 'physical' : null;
  const patch = { agency: raw.agency.trim() || null, kind, trackingNumber: raw.trackingNumber.trim() || null };
  await db.update(caseProcon).set(patch).where(eq(caseProcon.caseId, caseId));
  const diff: Record<string, { before: unknown; after: unknown }> = {};
  for (const [k, v] of Object.entries(patch)) {
    const old = (before as Record<string, unknown>)[k] ?? null;
    if (old !== v) diff[k] = { before: old, after: v };
  }
  if (Object.keys(diff).length) await audit({ actorId, entity: 'case', entityId: caseId, action: 'update', diff });
  return { ok: true as const };
}

export async function addParty(
  actorId: string,
  caseId: string,
  raw: { role: string; name: string; document: string; lawyerName: string },
) {
  const role = z.enum(['plaintiff', 'defendant', 'other_defendant']).safeParse(raw.role);
  if (!role.success || !raw.name.trim()) return { ok: false as const, error: 'Informe o polo e o nome da parte.' };
  const [row] = await db
    .insert(caseParty)
    .values({ caseId, role: role.data, name: raw.name.trim(), document: raw.document.trim() || null, lawyerName: raw.lawyerName.trim() || null })
    .returning();
  await audit({ actorId, entity: 'case', entityId: caseId, action: 'update', diff: { partyAdded: { after: { role: role.data, name: row.name } } } });
  return { ok: true as const };
}

export async function updateParty(
  actorId: string,
  caseId: string,
  partyId: string,
  raw: { role: string; name: string; document: string; lawyerName: string },
) {
  const role = z.enum(['plaintiff', 'defendant', 'other_defendant']).safeParse(raw.role);
  if (!role.success || !raw.name.trim()) return { ok: false as const, error: 'Informe o polo e o nome da parte.' };
  const [before] = await db.select().from(caseParty).where(and(eq(caseParty.id, partyId), eq(caseParty.caseId, caseId)));
  if (!before) return { ok: false as const, error: 'Parte não encontrada.' };
  const patch = { role: role.data, name: raw.name.trim(), document: raw.document.trim() || null, lawyerName: raw.lawyerName.trim() || null };
  await db.update(caseParty).set(patch).where(eq(caseParty.id, partyId));
  const diff: Record<string, { before: unknown; after: unknown }> = {};
  for (const [k, v] of Object.entries(patch)) {
    const old = (before as Record<string, unknown>)[k] ?? null;
    if (old !== v) diff[k] = { before: old, after: v };
  }
  if (Object.keys(diff).length) await audit({ actorId, entity: 'case', entityId: caseId, action: 'update', diff: { partyEdited: { before: { name: before.name }, after: diff } } });
  return { ok: true as const };
}

export async function removeParty(actorId: string, caseId: string, partyId: string) {
  const [row] = await db.delete(caseParty).where(and(eq(caseParty.id, partyId), eq(caseParty.caseId, caseId))).returning();
  if (row) await audit({ actorId, entity: 'case', entityId: caseId, action: 'update', diff: { partyRemoved: { before: { role: row.role, name: row.name } } } });
  return { ok: true as const };
}

/** Regra 7: o código segue o padrão e só fica "validado" após consulta ao sistema de locação (etapa 1b). */
export async function addRental(
  actorId: string,
  caseId: string,
  raw: { contractCode: string; store: string; plate: string; vehicleModel: string; rentalType: string },
) {
  const code = raw.contractCode.trim().toUpperCase();
  // contrato (AAA000000-00) ou, quando não há contrato (404, no show, overbooking, cancelamento de reserva...), o número da reserva (R0000000-00)
  if (!isContractCode(code) && !isReservationCode(code)) return { ok: false as const, error: 'Informe o contrato (AAA000000-00, ex.: POA004871-26) ou a reserva (R0000000-00, ex.: R0040623-26).' };
  const [dup] = await db
    .select({ id: rentalLink.id })
    .from(rentalLink)
    .where(and(eq(rentalLink.caseId, caseId), eq(rentalLink.contractCode, code)))
    .limit(1);
  if (dup) return { ok: false as const, error: `${isReservationCode(code) ? 'Essa reserva' : 'Esse contrato'} já está vinculado ao processo.` };
  await db.insert(rentalLink).values({
    caseId, contractCode: code, store: (await storeMatcher())(raw.store), plate: raw.plate.trim().toUpperCase() || null,
    vehicleModel: raw.vehicleModel.trim() || null, rentalType: raw.rentalType.trim() || null, source: 'manual',
  });
  await audit({ actorId, entity: 'case', entityId: caseId, action: 'update', diff: { rentalAdded: { after: { contractCode: code } } } });
  return { ok: true as const };
}

export async function removeRental(actorId: string, caseId: string, rentalId: string) {
  const [row] = await db.delete(rentalLink).where(and(eq(rentalLink.id, rentalId), eq(rentalLink.caseId, caseId))).returning();
  if (row) await audit({ actorId, entity: 'case', entityId: caseId, action: 'update', diff: { rentalRemoved: { before: { contractCode: row.contractCode } } } });
  return { ok: true as const };
}

/**
 * Campos trabalhistas da ficha (função, demissão, regional, liderança, audiencista, depósito recursal, envio ao escritório, internalizar)
 * e os pedidos do processo (`claimIds`, lista oficial labor_claim; se vier, substitui o conjunto atual). Só muda o que veio no formulário.
 */
export async function updateLaborFields(actorId: string, caseId: string, raw: Record<string, string>, claimIds?: string[]) {
  const [before] = await db.select().from(caseLabor).where(eq(caseLabor.caseId, caseId));
  if (!before) return { ok: false as const, error: 'Estes campos existem só para processos trabalhistas.' };
  const txt = (k: string) => (raw[k]?.trim() ? raw[k].trim() : null);
  const patch: Partial<typeof before> = {};
  if ('jobRoleId' in raw) patch.jobRoleId = txt('jobRoleId');
  if ('dismissalTypeId' in raw) patch.dismissalTypeId = txt('dismissalTypeId');
  for (const k of ['admissionMonth', 'dismissalMonth'] as const) {
    if (!(k in raw)) continue;
    const v = txt(k);
    if (v !== null && !/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) return { ok: false as const, error: 'Mês inválido (use AAAA-MM).' };
    patch[k] = v;
  }
  if ('region' in raw) patch.region = txt('region');
  if ('leadership' in raw) patch.leadership = txt('leadership');
  if ('hearingLawyerName' in raw) patch.hearingLawyerName = txt('hearingLawyerName');
  if ('hearingLawyerPhone' in raw) patch.hearingLawyerPhone = txt('hearingLawyerPhone');
  if ('internalize' in raw) patch.internalize = raw.internalize === 'true' ? true : raw.internalize === 'false' ? false : null;
  if ('appealDeposit' in raw) {
    if (raw.appealDeposit && raw.appealDeposit !== 'offset' && raw.appealDeposit !== 'refunded') return { ok: false as const, error: 'Depósito recursal inválido.' };
    patch.appealDeposit = (raw.appealDeposit || null) as 'offset' | 'refunded' | null;
  }
  if ('sentToFirmAt' in raw) {
    const v = txt('sentToFirmAt');
    if (v !== null && !validDay(v)) return { ok: false as const, error: 'Data de envio ao escritório inválida.' };
    patch.sentToFirmAt = v;
  }
  const diff: Record<string, { before: unknown; after: unknown }> = {};
  if (Object.keys(patch).length) {
    await db.update(caseLabor).set(patch).where(eq(caseLabor.caseId, caseId));
    for (const [k, v] of Object.entries(patch)) {
      const old = (before as Record<string, unknown>)[k] ?? null;
      if (old !== v) diff[k] = { before: old, after: v };
    }
  }
  if (claimIds) {
    const want = [...new Set(claimIds.filter(Boolean))];
    const have = (await db.select({ id: caseLaborClaim.claimId }).from(caseLaborClaim).where(eq(caseLaborClaim.caseId, caseId))).map((r) => r.id);
    if (want.length !== have.length || want.some((x) => !have.includes(x))) {
      await db.transaction(async (tx) => {
        await tx.delete(caseLaborClaim).where(eq(caseLaborClaim.caseId, caseId));
        if (want.length) await tx.insert(caseLaborClaim).values(want.map((claimId) => ({ caseId, claimId })));
      });
      diff.claims = { before: have, after: want };
    }
  }
  if (Object.keys(diff).length) await audit({ actorId, entity: 'case', entityId: caseId, action: 'update', diff });
  return { ok: true as const };
}

/** Ids dos pedidos (labor_claim) do processo trabalhista. */
export async function laborClaimIds(caseId: string): Promise<string[]> {
  return (await db.select({ id: caseLaborClaim.claimId }).from(caseLaborClaim).where(eq(caseLaborClaim.caseId, caseId))).map((r) => r.id);
}

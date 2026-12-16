'use server';

import { revalidatePath } from 'next/cache';
import type { ActionState } from '@/components/action-form';
import { requireRole, requireUser } from '@/lib/auth/session';
import { markBellSeen } from '@/server/alerts';
import { lookupDjenForInboxItem } from '@/server/djen-lookup';

/**
 * "Buscar publicações" (Triagem): consulta o DJEN pelo número do processo e anexa ao item aberto as publicações que
 * faltavam. Completa só vara/UF vazias; nunca sobrescreve o que foi digitado.
 */
export async function djenLookupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireRole('admin', 'lawyer');
  const r = await lookupDjenForInboxItem(String(fd.get('number') ?? ''), { actorId: s.user.id });
  revalidatePath('/caixa-entrada');
  revalidatePath('/triagem');
  return r.ok ? { message: r.message } : { error: r.message };
}

/** Abrir o sininho marca o que havia como visto (por pessoa). */
export async function markBellSeenAction() {
  const s = await requireUser();
  await markBellSeen(s.user.id);
}

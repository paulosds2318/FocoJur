'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth/session';
import { rescheduleEvent, type AgendaKind } from '@/server/agenda';

const KINDS: AgendaKind[] = ['audiencia', 'prazo', 'interno', 'acompanhamento'];

/** Remarca um compromisso da Agenda (audiência, prazo limite, prazo interno ou acompanhamento). */
export async function rescheduleAgendaAction(input: { kind: string; id: string; date: string; time?: string }): Promise<{ ok: boolean; error?: string }> {
  const session = await requireRole('admin', 'lawyer');
  if (!KINDS.includes(input.kind as AgendaKind)) return { ok: false, error: 'Tipo de compromisso inválido.' };
  const res = await rescheduleEvent(session.user.id, { kind: input.kind as AgendaKind, id: String(input.id), date: input.date, time: input.time });
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath('/inicio');
  revalidatePath('/tarefas');
  return { ok: true };
}

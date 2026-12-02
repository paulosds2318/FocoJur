'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth/session';
import { addLookup } from '@/server/lookups';

/** Listas que a advogada pode ampliar direto do formulário onde usa (as demais ficam em Listas oficiais). */
const INLINE_TYPES = ['status', 'lay_judge', 'subject', 'claim', 'reservation_origin', 'rental_type'] as const;

export async function addLookupInlineAction(type: string, label: string): Promise<{ ok: boolean; id?: string; label?: string; error?: string }> {
  const session = await requireRole('admin', 'lawyer');
  if (!(INLINE_TYPES as readonly string[]).includes(type)) return { ok: false, error: 'Esta lista só se altera em Listas oficiais.' };
  const res = await addLookup(session.user.id, type as (typeof INLINE_TYPES)[number], label);
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath('/admin/listas');
  return { ok: true, id: res.id, label: res.label };
}

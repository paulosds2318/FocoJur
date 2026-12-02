'use server';

import { revalidatePath } from 'next/cache';
import type { ActionState } from '@/components/action-form';
import { requireStaff } from '@/lib/auth/session';
import { setDiarias, setGoals } from '@/server/indicators';

const num = (v: FormDataEntryValue | null) => Number(String(v ?? '').replace(',', '.'));

export async function saveGoalsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireStaff();
  const res = await setGoals(s.user.id, { stock: num(fd.get('stock')), novos: num(fd.get('novos')) });
  if (!res.ok) return { error: res.error };
  revalidatePath('/paineis/contencioso');
  return { message: 'Metas salvas.' };
}

export async function saveDiariasAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireStaff();
  const raw = String(fd.get('quantity') ?? '').trim();
  const res = await setDiarias(s.user.id, Number(fd.get('year')), Number(fd.get('month')), raw === '' ? null : num(raw));
  if (!res.ok) return { error: res.error };
  revalidatePath('/paineis/contencioso');
  return { message: raw === '' ? 'Lançamento removido.' : 'Diárias salvas.' };
}

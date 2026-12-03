'use server';

import { revalidatePath } from 'next/cache';
import type { ActionState } from '@/components/action-form';
import { requireUser } from '@/lib/auth/session';
import { changeOwnPassword, endMySessions, setDailyDigest, updateOwnName } from '@/server/account';

export async function saveNameAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const res = await updateOwnName(String(fd.get('name') ?? ''));
  if (!res.ok) return { error: res.error };
  revalidatePath('/', 'layout');
  return { message: 'Nome atualizado.' };
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const res = await changeOwnPassword(String(fd.get('current') ?? ''), String(fd.get('password') ?? ''), String(fd.get('confirm') ?? ''));
  if (!res.ok) return { error: res.error };
  revalidatePath('/conta');
  return { message: 'Senha alterada. As outras sessões foram encerradas.' };
}

export async function endSessionAction(fd: FormData) {
  await requireUser();
  const id = String(fd.get('id') ?? '');
  await endMySessions(id || undefined);
  revalidatePath('/conta');
}

export async function savePreferencesAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const res = await setDailyDigest(fd.get('dailyDigest') === 'on');
  if (!res.ok) return { error: res.error };
  revalidatePath('/conta');
  return { message: 'Preferências salvas.' };
}

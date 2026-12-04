'use server';

import { requireUser } from '@/lib/auth/session';
import { finishOnboarding } from '@/server/account';

/** Marca o tour de boas-vindas como visto (concluído ou pulado): ele deixa de abrir sozinho. */
export async function finishTourAction() {
  await requireUser();
  await finishOnboarding();
}

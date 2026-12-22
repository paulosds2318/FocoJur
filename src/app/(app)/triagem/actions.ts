'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import type { ActionState } from '@/components/action-form';
import { requireRole } from '@/lib/auth/session';
import { audit } from '@/lib/audit';
import { AI_MOVEMENT_BATCH_MAX, applyMovementToTask, enrichMovementsBatch, enrichMovementWithAI, createTaskFromMovement, decideSuggestion, discardMovements, linkMovement } from '@/server/movements';

const refresh = () => { revalidatePath('/publicacoes'); revalidatePath('/triagem'); revalidatePath('/inicio'); };
const ids = (fd: FormData) => fd.getAll('ids').map(String).filter(Boolean);

export async function linkAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireRole('admin', 'lawyer');
  const res = await linkMovement(s.user.id, String(fd.get('movementId')), String(fd.get('caseNumber') ?? ''));
  if (!res.ok) return { error: res.error };
  refresh();
  return { message: 'Vinculado ao processo.' };
}

/** Pede à IA o resumo e a sugestão de prazo de uma publicação (a IA automática dos robôs pode estar desligada). Nada vira tarefa sem decisão. */
export async function generateAiAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireRole('admin', 'lawyer');
  const movementId = String(fd.get('movementId'));
  const res = await enrichMovementWithAI(movementId, undefined, { userId: s.user.id, replace: true });
  if (!res.ok) return { error: 'error' in res ? res.error : 'A IA não conseguiu processar esta publicação.' };
  await audit({ actorId: s.user.id, entity: 'movement', entityId: movementId, action: 'ai_regenerate', diff: { summary: res.summary, suggestion: res.suggestion } });
  refresh();
  return { message: res.suggestion ? 'Resumo e sugestão de prazo prontos.' : res.summary ? 'Resumo pronto; a IA não encontrou prazo no texto.' : 'A IA não respondeu. Tente de novo.' };
}

/** Resumo e prazo com a IA para as publicações marcadas (até 20 por vez; as que já têm resumo ficam de fora). */
export async function generateAiBatchAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireRole('admin', 'lawyer');
  const list = ids(fd);
  if (!list.length) return { error: 'Marque pelo menos uma publicação.' };
  const r = await enrichMovementsBatch(s.user.id, list);
  refresh();
  const parts = [`${r.done} com resumo`];
  if (r.withSuggestion) parts.push(`${r.withSuggestion} com sugestão de prazo`);
  if (r.skipped) parts.push(`${r.skipped} já tinha${r.skipped === 1 ? '' : 'm'} resumo`);
  if (r.failed) parts.push(`${r.failed} com falha da IA`);
  if (r.notSent) parts.push(`${r.notSent} ficaram de fora (limite de ${AI_MOVEMENT_BATCH_MAX} por vez)`);
  if (r.done === 0 && r.failed > 0) return { error: `A IA não respondeu: ${parts.join(', ')}.` };
  return { message: `${parts.join(', ')}.` };
}

/** Confirmar prazo (RF-04) e Ajustar: nada vira tarefa sem esse clique. */
export async function decideAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireRole('admin', 'lawyer');
  const decision = String(fd.get('decision'));
  if (!['accepted', 'edited', 'rejected'].includes(decision)) return { error: 'Decisão inválida.' };
  const res = await decideSuggestion(s.user.id, String(fd.get('suggestionId')), decision as 'accepted', String(fd.get('finalDue') ?? '') || null);
  if (!res.ok) return { error: res.error };
  refresh();
  revalidatePath('/tarefas');
  return { message: decision === 'rejected' ? 'Sugestão recusada.' : 'Tarefa criada.' };
}

/** Criar tarefa com prazo direto do andamento, sem depender de sugestão da IA. */
export async function createTaskFromMovementAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireRole('admin', 'lawyer');
  const raw = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : '']));
  const res = await createTaskFromMovement(s.user.id, String(fd.get('movementId')), raw);
  if (!res.ok) return { error: res.error };
  refresh();
  revalidatePath('/tarefas');
  redirect(raw.back === 'publicacoes' ? `/publicacoes?item=${encodeURIComponent(String(fd.get('movementId')))}&criada=${res.dueDate}` : `/tarefas?criada=${res.dueDate}`);
}

/** O processo já tem tarefa: em vez de criar outra, atualiza os prazos da que existe. */
export async function updateTaskFromMovementAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireRole('admin', 'lawyer');
  const raw = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : '']));
  const res = await applyMovementToTask(s.user.id, String(fd.get('movementId')), String(fd.get('taskId') ?? ''), raw);
  if (!res.ok) return { error: res.error };
  refresh();
  revalidatePath('/tarefas');
  redirect(`/publicacoes?item=${encodeURIComponent(String(fd.get('movementId')))}&atualizada=1`);
}

export async function discardOneAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireRole('admin', 'lawyer');
  const res = await discardMovements(s.user.id, [String(fd.get('movementId'))], String(fd.get('reason') ?? ''));
  if (!res.ok) return { error: res.error };
  refresh();
  return { message: 'Descartado.' };
}


/** RF-105: ação em lote. */
export async function batchAction(fd: FormData) {
  const s = await requireRole('admin', 'lawyer');
  const op = String(fd.get('op'));
  if (op === 'discard') await discardMovements(s.user.id, ids(fd), String(fd.get('reason') ?? ''));
  refresh();
}

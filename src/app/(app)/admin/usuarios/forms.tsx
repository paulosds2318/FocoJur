'use client';

import { useActionState } from 'react';
import { createUserAction, resetPasswordAction, updateUserAction } from './actions';
import { ConfirmButton } from '@/components/confirm-button';

export function CreateUserForm({ canCreateAdmin }: { canCreateAdmin: boolean }) {
  const [state, action, pending] = useActionState(createUserAction, undefined);
  return (
    <section className="card flex flex-col gap-3.5 p-5" aria-labelledby="h-novo">
      <h2 id="h-novo" className="text-[17px] font-extrabold">Criar usuário</h2>
      <form action={action} key={state?.created?.email ?? 'form'} className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1"><span className="label">Nome</span><input className="input" name="name" required placeholder="Nome completo" /></label>
        <label className="flex flex-col gap-1"><span className="label">E-mail (login)</span><input className="input" name="email" type="email" required placeholder="nome@empresa.com.br" /></label>
        <label className="flex flex-col gap-1">
          <span className="label">Perfil</span>
          <select className="input" name="role" defaultValue="lawyer">
            <option value="lawyer">Advogado(a)</option>
            {canCreateAdmin && <option value="admin">Admin</option>}
            <option value="viewer">Leitura</option>
          </select>
        </label>
        <div className="rounded-control bg-bg p-3 text-[13px] leading-normal text-soft">
          <strong>Perfis.</strong> Admin: tudo, inclusive usuários, auditoria, modelos e custos de IA (só o admin master cria ou altera outro admin). Advogado(a): processos, tarefas, caixa de entrada e as telas de listas, importação, feriados e monitoramento. Leitura: consulta e painéis.
        </div>
        {state?.error && <p role="alert" className="rounded-control bg-danger-bg px-3 py-2 text-sm font-bold text-danger">{state.error}</p>}
        <button className="btn" type="submit" disabled={pending}>{pending ? 'Criando…' : 'Criar usuário'}</button>
      </form>
      {state?.created && (
        <div role="status" className="flex flex-col gap-1 rounded-control bg-ok-bg p-3 text-sm text-ok">
          <strong>Usuário criado: {state.created.name}</strong>
          <span>Senha temporária (aparece só agora, vale 72 horas). Passe à pessoa por um canal seguro:</span>
          <code className="select-all rounded bg-surface px-2 py-1.5 text-base font-bold tracking-wide text-text">{state.created.tempPassword}</code>
        </div>
      )}
    </section>
  );
}

export function ResetPasswordButton({ userId, label }: { userId: string; label: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, undefined);
  return (
    <form action={action} className="inline-flex flex-col items-start">
      <input type="hidden" name="userId" value={userId} />
      <ConfirmButton className="btn-ghost" disabled={pending} title="Gerar nova senha temporária?" message="A senha atual deixa de valer e a pessoa terá de trocá-la no próximo acesso." confirmLabel="Gerar senha">{label}</ConfirmButton>
      {state?.tempPassword && state.userId === userId && (
        <code className="select-all rounded bg-ok-bg px-2 py-1 text-xs font-bold text-ok" title="Aparece só agora">{state.tempPassword}</code>
      )}
      {state?.error && <span className="text-xs font-bold text-danger">{state.error}</span>}
    </form>
  );
}

export function EditUserForm({ user, canAssignAdmin }: { user: { id: string; name: string; email: string; role: string | null }; canAssignAdmin: boolean }) {
  const [state, action, pending] = useActionState(updateUserAction, undefined);
  const mine = state?.userId === user.id ? state : undefined;
  return (
    <details className="inline-block align-top">
      <summary className="btn-ghost cursor-pointer list-none">Editar</summary>
      <form action={action} className="mt-2 flex w-72 flex-col gap-2 rounded-control bg-bg p-3">
        <input type="hidden" name="userId" value={user.id} />
        <label className="flex flex-col gap-1"><span className="label">Nome</span><input className="input" name="name" defaultValue={user.name} required /></label>
        <label className="flex flex-col gap-1"><span className="label">E-mail (login)</span><input className="input" name="email" type="email" defaultValue={user.email} required /></label>
        <label className="flex flex-col gap-1"><span className="label">Perfil</span>
          <select className="input" name="role" defaultValue={user.role ?? 'lawyer'}>
            <option value="lawyer">Advogado(a)</option>
            {(canAssignAdmin || user.role === 'admin') && <option value="admin" disabled={!canAssignAdmin}>Admin</option>}
            <option value="viewer">Leitura</option>
          </select>
        </label>
        {mine?.error && <p role="alert" className="text-xs font-bold text-danger">{mine.error}</p>}
        {mine?.saved && <p role="status" className="text-xs font-bold text-ok">Salvo. Se mudou o e-mail ou o perfil, a pessoa entra de novo.</p>}
        <button className="btn" type="submit" disabled={pending}>{pending ? 'Salvando…' : 'Salvar'}</button>
      </form>
    </details>
  );
}

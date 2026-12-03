'use client';

import { useActionState } from 'react';
import { loginAction } from '../actions';
import { AuthShell } from '../auth-shell';

export default function LoginPage() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <AuthShell>
      <form action={action} className="flex flex-col gap-5">
        <div>
          <div className="text-xs font-extrabold uppercase tracking-widest text-auth-accent">Acesso restrito</div>
          <h2 className="mt-2 text-[30px] font-extrabold leading-tight text-auth-title">Entre na plataforma</h2>
          <p className="mt-1.5 text-[15px] text-text-muted">Use seu e-mail corporativo. No primeiro acesso, use a senha temporária que o administrador te passou.</p>
        </div>
        <label className="flex flex-col gap-2">
          <span className="label uppercase tracking-wide !text-auth-accent">E-mail</span>
          <input className="input auth-field !min-h-12 !border-transparent !bg-auth-input" name="email" type="email" autoComplete="username" required placeholder="nome@empresa.com.br" />
        </label>
        <label className="flex flex-col gap-2">
          <span className="label uppercase tracking-wide !text-auth-accent">Senha</span>
          <input className="input auth-field !min-h-12 !border-transparent !bg-auth-input" name="password" type="password" autoComplete="current-password" required />
        </label>
        {state?.error && (
          <p role="alert" className="rounded-control bg-danger-bg px-3 py-2 text-sm font-bold text-danger">{state.error}</p>
        )}
        <button className="btn min-h-12 w-full text-base" type="submit" disabled={pending}>{pending ? 'Entrando…' : 'Entrar'}</button>
        <p className="text-center text-sm leading-relaxed text-soft">
          Esqueceu a senha ou não tem acesso? Peça a um administrador do FocoJur uma nova senha temporária.
        </p>
      </form>
    </AuthShell>
  );
}

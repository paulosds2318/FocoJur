import { ActionForm } from '@/components/action-form';
import { requireUser, roleLabel } from '@/lib/auth/session';
import { dateBr, dateTimeBr } from '@/lib/format';
import { accessInfo, getDailyDigest, listMySessions } from '@/server/account';
import { changePasswordAction, endSessionAction, saveNameAction, savePreferencesAction } from './actions';
import { ThemePicker } from './theme-picker';
import { ConfirmButton } from '@/components/confirm-button';

const ROLE_HELP: Record<string, string> = {
  admin: 'Acesso total: usuários, auditoria, modelos e custos de IA, além de tudo o que o(a) advogado(a) faz.',
  lawyer: 'Vê e edita processos, tarefas, publicações, triagem, listas oficiais, importação, feriados e monitoramento.',
  viewer: 'Somente consulta: não altera processos, tarefas nem configurações.',
};

const NAV = [['perfil', 'Perfil'], ['senha', 'Senha e sessões'], ['preferencias', 'Preferências'], ['acesso', 'Dados de acesso']] as const;

export default async function ContaPage() {
  const s = await requireUser();
  const role = s.user.role === 'admin' ? 'admin' : s.user.role === 'viewer' ? 'viewer' : 'lawyer';
  const [sessions, info, digest] = await Promise.all([listMySessions(s.user.id, s.session.id), accessInfo(s.user.id), getDailyDigest(s.user.id)]);
  const others = sessions.filter((x) => !x.isCurrent).length;
  const initials = s.user.name.trim().split(/\s+/).filter(Boolean).map((p, i, a) => (i === 0 || i === a.length - 1 ? p[0] : '')).join('').toUpperCase();

  return (
    <>
      <header className="flex flex-col gap-1.5">
        <div className="text-xs font-extrabold uppercase tracking-widest text-link">Minha conta</div>
        <h1 className="text-[28px] font-extrabold">{s.user.name}</h1>
        <p className="text-[15px] text-text-muted">{s.user.email}</p>
      </header>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <section id="perfil" className="card flex scroll-mt-28 flex-col gap-4 p-5" aria-labelledby="h-perfil">
            <h2 id="h-perfil" className="text-lg font-extrabold">Perfil</h2>
            <div className="flex flex-wrap items-start gap-6">
              <div className="flex size-24 shrink-0 items-center justify-center rounded-full bg-primary text-3xl font-extrabold text-white" aria-hidden="true">{initials}</div>
              <ActionForm action={saveNameAction} submitLabel="Salvar nome" className="flex min-w-[260px] flex-1 flex-col gap-3">
                <label className="flex flex-col gap-1"><span className="label">Nome</span>
                  <input className="input" name="name" defaultValue={s.user.name} minLength={2} maxLength={80} required />
                  <span className="text-xs text-text-muted">Aparece nas tarefas, nas publicações e na Auditoria.</span></label>
                <label className="flex flex-col gap-1"><span className="label">E-mail</span>
                  <input className="input" value={s.user.email} readOnly aria-readonly="true" />
                  <span className="text-xs text-text-muted">É o seu login. Para mudar, fale com o administrador.</span></label>
              </ActionForm>
            </div>
          </section>

          <section id="senha" className="card flex scroll-mt-28 flex-col gap-4 p-5" aria-labelledby="h-senha">
            <h2 id="h-senha" className="text-lg font-extrabold">Senha e sessões</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-extrabold">Alterar senha</h3>
                <p className="text-xs text-text-muted">Ao trocar, as outras sessões abertas são encerradas.</p>
                <ActionForm action={changePasswordAction} submitLabel="Alterar senha" confirm={{ title: 'Alterar a senha?', message: 'As outras sessões continuam abertas até você encerrá-las.', confirmLabel: 'Alterar' }} className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1"><span className="label">Senha atual</span><input className="input" name="current" type="password" autoComplete="current-password" required /></label>
                  <label className="flex flex-col gap-1"><span className="label">Nova senha</span><input className="input" name="password" type="password" autoComplete="new-password" minLength={10} required />
                    <span className="text-xs text-text-muted">Mínimo de 10 caracteres, com letras e números, diferente da atual.</span></label>
                  <label className="flex flex-col gap-1"><span className="label">Confirme a nova senha</span><input className="input" name="confirm" type="password" autoComplete="new-password" required /></label>
                </ActionForm>
              </div>
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-extrabold">Sessões abertas</h3>
                <p className="text-xs text-text-muted">Dispositivos e navegadores com o seu login ativo.</p>
                <ul className="flex flex-col divide-y divide-border rounded-control border border-border">
                  {sessions.map((x) => (
                    <li key={x.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                      <div className="min-w-0">
                        <div className="font-bold">{x.device}{x.isCurrent && <span className="badge b-teal ml-2">esta sessão</span>}</div>
                        <div className="text-xs text-text-muted">{x.ip ? `${x.ip} · ` : ''}desde {dateTimeBr(x.since)}</div>
                      </div>
                      {!x.isCurrent && (
                        <form action={endSessionAction}><input type="hidden" name="id" value={x.id} /><ConfirmButton className="btn-secondary !min-h-9" title="Encerrar esta sessão?" message="Esse aparelho será desconectado." confirmLabel="Encerrar">Encerrar</ConfirmButton></form>
                      )}
                    </li>
                  ))}
                </ul>
                {others > 0 && (
                  <form action={endSessionAction}><input type="hidden" name="id" value="" /><ConfirmButton className="btn-secondary" title="Encerrar as outras sessões?" message="Todos os outros aparelhos serão desconectados. Esta sessão continua." confirmLabel="Encerrar">Encerrar as outras {others} sessões</ConfirmButton></form>
                )}
              </div>
            </div>
          </section>

          <section id="preferencias" className="card flex scroll-mt-28 flex-col gap-3 p-5" aria-labelledby="h-pref">
            <h2 id="h-pref" className="text-lg font-extrabold">Preferências</h2>
            <h3 className="text-sm font-extrabold">Tema</h3>
            <ThemePicker />
            <p className="text-xs text-text-muted">Vale neste navegador. Na primeira vez, o sistema usa o tema do seu computador. O menu lateral sempre abre expandido; se você o recolher, ele fica assim só até fechar a aba.</p>
            <h3 className="mt-2 text-sm font-extrabold">Avisos por e-mail</h3>
            <ActionForm action={savePreferencesAction} submitLabel="Salvar preferências" className="flex flex-col gap-3">
              <label className="flex items-start gap-3 rounded-control border border-border p-3 text-sm">
                <input type="checkbox" name="dailyDigest" defaultChecked={digest} className="mt-1" />
                <span><span className="font-bold">Resumo diário de prazos</span>
                  <span className="block text-xs text-text-muted">Enviado para {s.user.email} às 7h, em dias úteis, com os prazos do dia e os atrasados das tarefas em que você é responsável (e das sem responsável). Sem prazo hoje nem atrasado, nada é enviado.</span></span>
              </label>
            </ActionForm>
          </section>

          <section id="acesso" className="card flex scroll-mt-28 flex-col gap-3 p-5" aria-labelledby="h-acesso">
            <h2 id="h-acesso" className="text-lg font-extrabold">Dados de acesso</h2>
            <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              <div><dt className="label">Perfil</dt><dd className="font-bold">{roleLabel(s.user.role)}{info.isMaster && <span className="badge b-pur ml-2">conta mestre</span>}</dd></div>
              <div><dt className="label">Situação</dt><dd className="font-bold">{info.active ? 'Ativa' : 'Inativa'}</dd></div>
              <div className="sm:col-span-2"><dt className="label">O que este perfil pode fazer</dt><dd>{ROLE_HELP[role]}</dd></div>
              <div><dt className="label">Conta criada em</dt><dd className="font-bold">{info.createdAt ? dateBr(info.createdAt) : '—'}</dd></div>
              <div><dt className="label">Último acesso</dt><dd className="font-bold">{info.lastLogin ? dateTimeBr(info.lastLogin) : '—'}</dd></div>
            </dl>
            <p className="text-xs text-text-muted">Tudo o que você altera no sistema fica registrado na Auditoria, com o seu nome.</p>
          </section>
        </div>

        <nav aria-label="Seções da conta" className="card hidden shrink-0 flex-col gap-1 p-3 lg:sticky lg:top-28 lg:flex lg:w-52">
          <div className="px-2 pb-1 text-[11px] font-extrabold uppercase tracking-widest text-text-muted">Minha conta</div>
          {NAV.map(([id, label]) => <a key={id} href={`#${id}`} className="nav-link no-underline">{label}</a>)}
        </nav>
      </div>
    </>
  );
}

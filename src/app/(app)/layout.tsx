import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { requireUser, roleLabel } from '@/lib/auth/session';
import { inboxCounts } from '@/server/inbox';
import { pendingTriageCount } from '@/server/movements';
import { AlertBell } from '@/components/alert-bell';
import { BackProvider } from '@/components/back-button';
import { MenuToggle } from '@/components/menu-toggle';
import { MobileNav } from '@/components/mobile-nav';
import { formatCaseNumber } from '@/lib/case-number';
import { dateBr, dateTimeBr } from '@/lib/format';
import { bellPending } from '@/server/alerts';
import { markBellSeenAction } from './portal-actions';
import { HelpLink } from '@/components/help-link';
import { ProfileMenu } from '@/components/profile-menu';
import { Tour } from '@/components/tour';
import { SessionTimeout } from '@/components/session-timeout';
import { getOnboardingDone } from '@/server/account';
import { finishTourAction } from './ajuda/actions';
import { NavLinks } from './nav-links';

async function signOutAction() {
  'use server';
  const s = await auth.api.getSession({ headers: await headers() });
  await auth.api.signOut({ headers: await headers() });
  if (s) await audit({ actorId: s.user.id, entity: 'user', entityId: s.user.id, action: 'logout' });
  redirect('/login');
}

/** Sessão encerrada por inatividade: igual à saída manual, mas o login explica o motivo. */
async function signOutIdleAction() {
  'use server';
  const s = await auth.api.getSession({ headers: await headers() });
  await auth.api.signOut({ headers: await headers() });
  if (s) await audit({ actorId: s.user.id, entity: 'user', entityId: s.user.id, action: 'logout' });
  redirect('/login?motivo=inatividade');
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();
  const role = session.user.role === 'admin' ? 'admin' : session.user.role === 'viewer' ? 'viewer' : 'lawyer';
  const [inbox, triage, bell, onboardingDone] = await Promise.all([inboxCounts(), pendingTriageCount(), bellPending(session.user.id, 8), getOnboardingDone(session.user.id)]);
  return (
    <div className="flex min-h-screen flex-wrap bg-bg">
      <nav aria-label="Menu principal" className="menu-nav print:hidden flex flex-[1_1_240px] flex-col gap-0.5 border-r border-border bg-surface px-3 pb-6 pt-0 md:sticky md:top-0 md:h-screen md:max-w-[260px] md:self-start">
        <div className="menu-brand -mx-3 mb-3 flex h-[88px] shrink-0 items-center justify-center gap-2.5 border-b border-border px-6">
          <div className="flex size-11 items-center justify-center rounded-xl bg-brand text-2xl font-extrabold text-white">F</div>
          <div className="menu-brand-text text-2xl font-extrabold">Foco<span className="text-link">Jur</span></div>
        </div>
        <MobileNav>
        <div className="menu-scroll flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pb-3">
            <NavLinks role={role} badges={{ '/triagem': inbox.all, '/publicacoes': triage }} />
          </div>
          <div className="flex shrink-0 flex-col gap-2 border-t border-border pt-3">
            <p className="nav-label px-3.5 pb-1 text-xs leading-snug"><span className="font-extrabold text-text">Foco<span className="text-link">Jur</span></span> <span className="font-bold text-soft">— Gestão do contencioso</span></p>
            <HelpLink />
            <MenuToggle />
          </div>
        </MobileNav>
      </nav>
      <div className="flex min-w-0 flex-[999_1_560px] flex-col">
        <header className="print:hidden sticky top-0 z-30 flex h-[88px] items-center justify-between gap-4 border-b border-border bg-surface px-8">
          <div className="text-xs font-extrabold uppercase tracking-widest text-text-muted">Gestão do contencioso</div>
          <div className="flex items-center gap-3">
            <ProfileMenu name={session.user.name} email={session.user.email} role={roleLabel(session.user.role)} signOutAction={signOutAction} />
            <AlertBell
              total={triage}
              newCount={role === 'viewer' ? 0 : bell.newCount}
              onSeen={markBellSeenAction}
              canDecide={role !== 'viewer'}
              items={bell.items.map((m) => ({
                id: m.id, label: m.caseNumber ? formatCaseNumber(m.caseNumber) : (m.title ?? 'Sem processo vinculado'),
                text: (m.summary ?? m.rawText ?? '').replace(/\s+/g, ' ').slice(0, 120), when: `chegou em ${dateTimeBr(m.arrivedAt)}`,
                isNew: role !== 'viewer' && m.isNew, due: m.due ? dateBr(m.due) : null,
              }))}
            />
          </div>
        </header>
      <main className="flex min-w-0 flex-1 flex-col gap-5 px-8 pb-8 pt-8 print:p-0"><BackProvider>{triage > 0 && role !== 'viewer' && (
          <Link href="/publicacoes" aria-label="Atualizações de processos aguardando decisão" className="print:hidden flex flex-wrap items-center gap-2 rounded-control border border-danger bg-danger-bg px-4 py-2.5 text-sm font-bold text-danger no-underline hover:text-danger">
            <span className="badge b-red">{triage}</span> {triage === 1 ? 'atualização de processo aguarda' : 'atualizações de processos aguardam'} sua decisão: criar tarefa ou ignorar. Ver publicações
          </Link>
        )}
        {children}</BackProvider></main>
        <SessionTimeout signOutIdle={signOutIdleAction} />
        <Tour autoOpen={!onboardingDone} finish={finishTourAction} role={session.user.role ?? ''} />
      </div>
    </div>
  );
}

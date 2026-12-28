'use client';
import { useEffect, useRef, useState } from 'react';
import { authClient } from '@/lib/auth/client';
import { IDLE_TIMEOUT_MINUTES, KEEPALIVE_INTERVAL_MS, LAST_ACTIVITY_KEY, LOGOUT_KEY, IDLE_LOGOUT_REASON, idleState } from '@/lib/session-timeout';

const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'wheel', 'scroll', 'touchstart'] as const;

function readStored(key: string) {
  try {
    return Number(window.localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}
function writeStored(key: string, value: number) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    /* armazenamento bloqueado: cada aba conta só o próprio uso */
  }
}
const loginUrl = () => `/login?motivo=${IDLE_LOGOUT_REASON}`;

/**
 * Encerra a sessão após o tempo de inatividade, com aviso no último minuto. O uso em qualquer aba conta para todas,
 * e o encerramento em uma aba leva as outras para o login. Enquanto há uso, renova a sessão no servidor.
 * `signOutIdle` é a ação do servidor que encerra a sessão, registra a saída na auditoria e vai para o login.
 */
export function SessionTimeout({ signOutIdle }: { signOutIdle: () => Promise<void> }) {
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const continueRef = useRef<() => void>(() => undefined);
  const logoutRef = useRef<() => void>(() => undefined);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let lastActivity = Date.now();
    let lastWrite = 0;
    let lastKeepAlive = Date.now();
    let ended = false;

    const markActivity = () => {
      const now = Date.now();
      lastActivity = now;
      if (now - lastWrite > 5000) {
        lastWrite = now;
        writeStored(LAST_ACTIVITY_KEY, now);
      }
      if (now - lastKeepAlive >= KEEPALIVE_INTERVAL_MS) {
        lastKeepAlive = now;
        void authClient.getSession().catch(() => undefined);
      }
      setRemainingMs(null);
    };
    const endSession = () => {
      if (ended) return;
      ended = true;
      writeStored(LOGOUT_KEY, Date.now());
      void signOutIdle().catch(() => window.location.replace(loginUrl()));
    };
    const check = () => {
      if (ended) return;
      const state = idleState(Date.now(), Math.max(lastActivity, readStored(LAST_ACTIVITY_KEY)));
      if (state.kind === 'expired') endSession();
      else setRemainingMs(state.kind === 'warning' ? state.remainingMs : null);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== LOGOUT_KEY || ended) return;
      ended = true;
      window.location.replace(loginUrl());
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };

    continueRef.current = () => {
      lastKeepAlive = 0;
      markActivity();
    };
    logoutRef.current = endSession;
    lastWrite = Date.now();
    writeStored(LAST_ACTIVITY_KEY, lastActivity);
    const options = { capture: true, passive: true } as const;
    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, markActivity, options);
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(check, 1000);
    return () => {
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, markActivity, options);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [signOutIdle]);

  const open = remainingMs !== null;
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const seconds = Math.max(1, Math.ceil((remainingMs ?? 0) / 1000));
  return (
    <dialog ref={dialogRef} onCancel={(e) => { e.preventDefault(); continueRef.current(); }} aria-labelledby="session-timeout-title"
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-card border border-border bg-surface p-0 text-text shadow-[0_12px_40px_rgba(0,0,0,0.35)] backdrop:bg-black/50 print:hidden">
      <div className="flex flex-col gap-2 p-5">
        <h2 id="session-timeout-title" className="text-lg font-extrabold">Sua sessão vai expirar</h2>
        <p className="text-sm text-soft">
          Por segurança, a sessão é encerrada após {IDLE_TIMEOUT_MINUTES} minutos sem atividade. Você será desconectado em <strong>{seconds} {seconds === 1 ? 'segundo' : 'segundos'}</strong>.
        </p>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-3">
        <button type="button" className="btn-secondary" onClick={() => logoutRef.current()}>Sair agora</button>
        <button type="button" className="btn" onClick={() => continueRef.current()} autoFocus>Continuar conectado</button>
      </div>
    </dialog>
  );
}

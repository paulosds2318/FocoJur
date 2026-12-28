import { describe, expect, it } from 'vitest';
import { IDLE_TIMEOUT_MS, IDLE_WARNING_MS, KEEPALIVE_INTERVAL_MS, SESSION_EXPIRES_IN_SECONDS, SESSION_UPDATE_AGE_SECONDS, idleState } from '@/lib/session-timeout';

describe('sessão por inatividade', () => {
  it('fica ativa, entra em aviso no último minuto e expira aos 30 minutos', () => {
    const t0 = 1_000_000;
    expect(idleState(t0 + 60_000, t0)).toEqual({ kind: 'active' });
    expect(idleState(t0 + IDLE_TIMEOUT_MS - IDLE_WARNING_MS - 1, t0).kind).toBe('active');
    expect(idleState(t0 + IDLE_TIMEOUT_MS - 10_000, t0)).toEqual({ kind: 'warning', remainingMs: 10_000 });
    expect(idleState(t0 + IDLE_TIMEOUT_MS, t0).kind).toBe('expired');
  });
  it('a sessão do servidor vence depois do aviso, mesmo com a renovação periódica', () => {
    expect(IDLE_TIMEOUT_MS).toBe(30 * 60 * 1000);
    expect(SESSION_EXPIRES_IN_SECONDS * 1000).toBeGreaterThan(IDLE_TIMEOUT_MS + KEEPALIVE_INTERVAL_MS + SESSION_UPDATE_AGE_SECONDS * 1000);
  });
});

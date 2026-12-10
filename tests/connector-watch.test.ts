import { describe, expect, it } from 'vitest';
import { isStale, repeatedProblem, staleAfterHours } from '@/server/connector-watch';

describe('falha repetida de conector', () => {
  it('3 erros ou parciais seguidos (mais recente primeiro) avisam', () => {
    expect(repeatedProblem(['error', 'error', 'error'])).toBe(true);
    expect(repeatedProblem(['partial', 'partial', 'partial'])).toBe(true);
    expect(repeatedProblem(['partial', 'error', 'partial', 'ok'])).toBe(true);
  });
  it('uma execução boa no meio, ou poucas execuções, não avisam', () => {
    expect(repeatedProblem(['error', 'ok', 'error'])).toBe(false);
    expect(repeatedProblem(['ok', 'error', 'error'])).toBe(false);
    expect(repeatedProblem(['error', 'error'])).toBe(false);
    expect(repeatedProblem([])).toBe(false);
  });
});

describe('conector parado (sem nenhuma execução)', () => {
  it('tolera duas rodadas perdidas mais 1 h, com mínimo de 3 h', () => {
    expect(staleAfterHours(1)).toBe(3);
    expect(staleAfterHours(6)).toBe(13);
    expect(staleAfterHours(12)).toBe(25);
    expect(staleAfterHours(24)).toBe(49);
  });
  const now = new Date('2026-12-10T12:00:00Z');
  const h = (n: number) => new Date(now.getTime() - n * 3_600_000);
  it('com intervalo de 1 h: 2 h atrás está em dia, 4 h atrás está parado', () => {
    expect(isStale(h(2), now, 1)).toBe(false);
    expect(isStale(h(4), now, 1)).toBe(true);
  });
  it('com intervalo de 24 h: 30 h atrás está em dia, 50 h atrás está parado', () => {
    expect(isStale(h(30), now, 24)).toBe(false);
    expect(isStale(h(50), now, 24)).toBe(true);
  });
  it('nunca rodou: não cobra', () => {
    expect(isStale(null, now, 1)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { parseBrDate } from '@/lib/br-time';
import { dateTimeBr } from '@/lib/format';

describe('parseBrDate', () => {
  it('data sem fuso é meia-noite de Brasília: a tela mostra o mesmo dia', () => {
    expect(parseBrDate('2026-12-02').toISOString()).toBe('2026-12-02T03:00:00.000Z');
    expect(dateTimeBr(parseBrDate('2026-12-02'))).toContain('02/12/2026');
    expect(dateTimeBr(parseBrDate('2026-12-02T00:00:00'))).toContain('02/12/2026');
  });
  it('quem já traz fuso fica como está; vazio ou inválido usa o padrão', () => {
    expect(parseBrDate('2026-12-02T15:00:00Z').toISOString()).toBe('2026-12-02T15:00:00.000Z');
    const f = new Date('2026-01-01T00:00:00Z');
    expect(parseBrDate('', f)).toBe(f);
    expect(parseBrDate('lixo', f)).toBe(f);
  });
});

import { describe, expect, it } from 'vitest';
import { barOf, barTone, timelineRange } from '@/app/(app)/tarefas/timeline';

describe('linha do tempo das tarefas', () => {
  it('a janela começa no domingo da semana anterior e tem 2 ou 6 semanas', () => {
    expect(timelineRange('week', '2026-12-10')).toEqual({ start: '2026-11-29', end: '2026-12-12' });
    expect(timelineRange('month', '2026-12-10')).toEqual({ start: '2026-11-29', end: '2027-01-09' });
  });
  it('a barra vai da abertura ao prazo e é recortada pela janela', () => {
    const w = { start: '2026-11-29', end: '2026-12-12' }; // 14 dias
    const b = barOf({ createdDay: '2026-12-01', dueDate: '2026-12-03' }, w.start, w.end)!;
    expect(b.left).toBeCloseTo((2 / 14) * 100);
    expect(b.width).toBeCloseTo((3 / 14) * 100);
    expect(b.clippedLeft || b.clippedRight).toBe(false);
    const long = barOf({ createdDay: '2026-11-01', dueDate: '2026-12-30' }, w.start, w.end)!;
    expect(long.left).toBe(0);
    expect(long.width).toBeCloseTo(100);
    expect(long.clippedLeft && long.clippedRight).toBe(true);
  });
  it('fora da janela, sem prazo ou prazo antes da abertura', () => {
    const w = { start: '2026-11-29', end: '2026-12-12' };
    expect(barOf({ createdDay: '2026-11-01', dueDate: '2026-11-25' }, w.start, w.end)).toBeNull();
    expect(barOf({ createdDay: '2026-12-25', dueDate: '2026-12-30' }, w.start, w.end)).toBeNull();
    expect(barOf({ createdDay: '2026-12-08', dueDate: null }, w.start, w.end)).toBeNull();
    const inverted = barOf({ createdDay: '2026-12-11', dueDate: '2026-12-08' }, w.start, w.end)!; // aberta depois do prazo: barra de 1 dia no prazo
    expect(inverted.width).toBeCloseTo((1 / 14) * 100);
  });
});

describe('cor da barra', () => {
  it('concluída, atrasada, vence hoje e situação', () => {
    const today = '2026-12-10';
    expect(barTone({ status: 'done', dueDate: '2026-12-01' }, today).label).toBe('Concluída');
    expect(barTone({ status: 'todo', dueDate: '2026-12-09' }, today).label).toBe('Atrasada');
    expect(barTone({ status: 'doing', dueDate: today }, today).label).toBe('Vence hoje');
    expect(barTone({ status: 'doing', dueDate: '2026-12-20' }, today).label).toBe('Em andamento');
    expect(barTone({ status: 'review', dueDate: '2026-12-20' }, today).label).toBe('Aguardando revisão');
    expect(barTone({ status: 'todo', dueDate: '2026-12-20' }, today).label).toBe('A fazer');
  });
});

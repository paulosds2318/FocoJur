import { describe, expect, it } from 'vitest';
import { isImportable, parseDate, rowToRecord, type SheetKind } from '@/lib/migration/spreadsheet';

/** Validação das datas de recebimento e de encerramento na importação: o painel de Contencioso depende delas. */
describe('parseDate', () => {
  it('aceita formatos válidos e número de série do Excel', () => {
    expect(parseDate('15/03/2025')).toBe('2025-03-15');
    expect(parseDate('2025-03-15')).toBe('2025-03-15');
    expect(parseDate(45000)).toBe('2023-03-15');
    expect(parseDate(new Date(Date.UTC(2024, 1, 29)))).toBe('2024-02-29');
  });
  it('rejeita data impossível', () => {
    expect(parseDate('31/02/2025')).toBeNull();
    expect(parseDate('10/13/2025')).toBeNull();
    expect(parseDate('00/05/2025')).toBeNull();
    expect(parseDate('2025-02-30')).toBeNull();
    expect(parseDate(5)).not.toBeNull(); // série pequena é data de 1900: a faixa antiga é sinalizada na validação
    expect(parseDate(-3)).toBeNull();
  });
});

const idx = { number: 0, receivedAt: 1, closedAt: 2, status: 3 };
const cell = (kind: SheetKind, cells: unknown[]) => rowToRecord('Aba', 2, kind, idx, cells, 2026, '2026-12-03')!;
const codes = (r: ReturnType<typeof cell>) => r.issues.map((i) => i.code);

describe('validação das datas na linha', () => {
  const open: SheetKind = { portfolio: 'civil' };
  const closed: SheetKind = { portfolio: 'civil', closedSheet: true };

  it('linha correta não gera exceção de data', () => {
    const r = cell(closed, ['0000001-00.2025.8.05.0001', '10/01/2025', '20/06/2025', 'Encerrado']);
    expect(r.issues).toEqual([]);
  });

  it('encerramento antes do recebimento bloqueia a linha', () => {
    const r = cell(closed, ['0000002-00.2025.8.05.0001', '10/06/2025', '10/01/2025', 'Encerrado']);
    expect(codes(r)).toContain('encerramento_antes_recebimento');
    expect(isImportable(r)).toBe(false);
  });

  it('sem recebimento avisa que o painel usará a data da importação', () => {
    const r = cell(open, ['0000003-00.2025.8.05.0001', '', '', 'Em andamento']);
    expect(codes(r)).toContain('sem_recebimento');
    expect(isImportable(r)).toBe(true);
  });

  it('encerrado sem data de encerramento avisa que o painel o contará como em andamento', () => {
    expect(codes(cell(closed, ['0000004-00.2025.8.05.0001', '10/01/2025', '', 'Encerrado']))).toContain('encerrado_sem_data');
    expect(codes(cell(open, ['0000005-00.2025.8.05.0001', '10/01/2025', '', 'ENCERRADO']))).toContain('encerrado_sem_data');
  });

  it('data inválida, muito antiga e encerramento no futuro viram aviso', () => {
    expect(codes(cell(open, ['0000006-00.2025.8.05.0001', '31/02/2025', '', 'Em andamento']))).toContain('data_invalida');
    expect(codes(cell(open, ['0000007-00.2025.8.05.0001', '10/01/1925', '', 'Em andamento']))).toContain('data_muito_antiga');
    expect(codes(cell(closed, ['0000008-00.2025.8.05.0001', '10/01/2026', '30/12/2026', 'Encerrado']))).toContain('encerramento_futuro');
  });
});

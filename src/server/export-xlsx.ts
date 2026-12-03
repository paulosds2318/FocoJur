import ExcelJS from 'exceljs';
import { getSession } from '@/lib/auth/session';

export type Fmt = 'text' | 'int' | 'brl' | 'pct';
export type Block = { title: string; note?: string; headers: string[]; fmts?: Fmt[]; rows: (string | number | null | undefined)[][] };

const NUM: Record<Fmt, string | undefined> = { text: undefined, int: '#,##0', brl: '"R$" #,##0.00', pct: '0.0%' };
const RED = 'FFC20000';

/** Sessão válida para exportar (mesma regra de ver os painéis). */
export async function exportAllowed() {
  const session = await getSession();
  const u = session?.user as (NonNullable<typeof session>['user'] & { mustChangePassword?: boolean; active?: boolean }) | undefined;
  return !!u && !u.mustChangePassword && u.active !== false;
}

/** Uma aba com vários quadros empilhados (título, cabeçalho e linhas), no padrão visual da marca. */
export function addSheet(wb: ExcelJS.Workbook, name: string, blocks: Block[]) {
  const ws = wb.addWorksheet(name.slice(0, 31));
  let r = 1;
  const widths: number[] = [];
  for (const b of blocks) {
    const t = ws.getRow(r++);
    t.getCell(1).value = b.title;
    t.getCell(1).font = { bold: true, size: 13, color: { argb: RED } };
    if (b.note) { const n = ws.getRow(r++); n.getCell(1).value = b.note; n.getCell(1).font = { italic: true, color: { argb: 'FF5A5A5A' } }; }
    const h = ws.getRow(r++);
    b.headers.forEach((x, i) => {
      const c = h.getCell(i + 1);
      c.value = x;
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: RED } };
      c.alignment = { horizontal: i === 0 ? 'left' : 'right', vertical: 'middle', wrapText: true };
      widths[i] = Math.max(widths[i] ?? 10, Math.min(34, x.length + 2));
    });
    if (b.rows.length === 0) { ws.getRow(r++).getCell(1).value = 'Sem dados.'; }
    for (const row of b.rows) {
      const wr = ws.getRow(r++);
      row.forEach((v, i) => {
        const c = wr.getCell(i + 1);
        const f = b.fmts?.[i] ?? (typeof v === 'number' ? 'int' : 'text');
        c.value = v === undefined || v === null || (typeof v === 'number' && !Number.isFinite(v)) ? null : v;
        if (NUM[f]) c.numFmt = NUM[f]!;
        c.alignment = { horizontal: i === 0 ? 'left' : 'right' };
        widths[i] = Math.max(widths[i] ?? 10, Math.min(34, String(v ?? '').length + 2));
      });
    }
    r += 1;
  }
  widths.forEach((w, i) => { ws.getColumn(i + 1).width = i === 0 ? Math.max(w, 24) : Math.max(w, 14); });
  return ws;
}

export async function xlsxResponse(wb: ExcelJS.Workbook, filename: string) {
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store', // dados do Jurídico: nunca ficam em cache de proxy ou navegador compartilhado
    },
  });
}

/**
 * Gera a planilha das listas oficiais com as descrições padrão, para o Jurídico revisar (colunas "Revisão" e "Comentário" em branco).
 * Uso: pnpm listas:exportar [caminho.xlsx]   (padrão: docs/listas-oficiais-para-revisao.xlsx)
 * Parte do conteúdo do seed (não do banco), então roda em qualquer máquina e mostra o que o sistema traz de fábrica.
 */
import ExcelJS from 'exceljs';
import { LOOKUP_LABELS, type LookupType } from '../src/db/schema/lookups';
import { LOOKUP_SEED } from '../src/db/seed/lookups-data';
import { LOOKUP_DESCRIPTIONS } from '../src/db/seed/lookups-descricoes';

async function main() {
  const out = process.argv[2] ?? 'docs/listas-oficiais-para-revisao.xlsx';
  const wb = new ExcelJS.Workbook();
  const resumo = wb.addWorksheet('Resumo');
  resumo.addRow(['Lista', 'Itens', 'Com descrição', 'Sem descrição']).font = { bold: true };
  const sheets: { name: string; type: LookupType }[] = [];
  for (const type of Object.keys(LOOKUP_SEED) as LookupType[]) {
    const items = LOOKUP_SEED[type] ?? [];
    if (!items.length) continue;
    const desc = LOOKUP_DESCRIPTIONS[type] ?? {};
    const name = (LOOKUP_LABELS[type] ?? type).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
    const finalName = sheets.some((s) => s.name === name) ? `${name.slice(0, 28)} 2` : name;
    sheets.push({ name: finalName, type });
    const ws = wb.addWorksheet(finalName);
    ws.addRow(['Item', 'Descrição (o que a IA lê)', 'Revisão (OK / Ajustar)', 'Comentário do Jurídico']).font = { bold: true };
    for (const label of items) ws.addRow([label, desc[label] ?? '', '', '']);
    ws.columns = [{ width: 40 }, { width: 100 }, { width: 22 }, { width: 50 }];
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    ws.getColumn(2).alignment = { wrapText: true, vertical: 'top' };
    resumo.addRow([LOOKUP_LABELS[type] ?? type, items.length, items.filter((l) => desc[l]).length, items.filter((l) => !desc[l]).length]);
  }
  resumo.columns = [{ width: 36 }, { width: 10 }, { width: 16 }, { width: 16 }];
  await wb.xlsx.writeFile(out);
  console.log(`Planilha gerada: ${out} (${sheets.length} listas)`);
}
main().catch((e) => { console.error(e); process.exit(1); });

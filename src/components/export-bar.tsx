'use client';

/** Exportar o painel: Excel (todas as tabelas) e PDF (impressão do navegador, sem menu nem botões). */
export function ExportBar({ excelHref }: { excelHref: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden" role="group" aria-label="Exportar">
      <a className="btn-secondary no-underline" href={excelHref} download>Exportar Excel</a>
      <button type="button" className="btn-secondary" onClick={() => window.print()}>Exportar PDF</button>
    </div>
  );
}

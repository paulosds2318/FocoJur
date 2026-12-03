/** Telas de entrada: painel da marca com a mensagem à esquerda e o formulário à direita (no celular, o painel da marca vira uma faixa no topo). */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <section className="relative flex min-h-[200px] flex-1 flex-col justify-between gap-10 overflow-hidden bg-auth-panel px-8 py-10 text-white lg:min-h-screen lg:px-14 lg:py-14">
        {/* símbolo do Jurídico (balança), discreto, no fundo do painel */}
        <svg aria-hidden="true" viewBox="0 0 200 220" fill="currentColor" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"
          style={{ color: 'var(--color-auth-symbol)', opacity: 'var(--color-auth-symbol-opacity)' }}
          className="pointer-events-none absolute -right-10 top-1/2 hidden h-[640px] w-[580px] -translate-y-1/2 lg:block">
          <path d="M100 4c-6 8-6 14 0 20 6-6 6-12 0-20z" stroke="none" />
          <path d="M100 26v160" strokeWidth="7" fill="none" />
          <path d="M92 70q8 6 16 0M92 110q8 6 16 0M92 150q8 6 16 0" strokeWidth="4" fill="none" />
          <path d="M30 58Q64 30 100 48Q136 30 170 58" strokeWidth="6" fill="none" />
          <path d="M30 58 4 130M30 58l26 72M170 58l-26 72M170 58l26 72" strokeWidth="2.2" fill="none" />
          <path d="M2 130h56Q56 156 30 158 4 156 2 130z" stroke="none" />
          <path d="M142 130h56q-2 26-28 28-26-2-28-28z" stroke="none" />
          <path d="M72 196h56M60 206h80" strokeWidth="7" fill="none" />
        </svg>

        <div className="relative flex items-center gap-3">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-auth-logo text-[30px] font-extrabold text-auth-logo-text">F</div>
          <div className="text-[34px] font-extrabold leading-none">FocoJur</div>
        </div>
        <div className="relative hidden max-w-[560px] flex-col gap-5 lg:flex">
          <h1 className="text-[56px] font-extrabold leading-[1.05]">Gestão<br />do Contencioso</h1>
          <p className="max-w-[460px] text-[18px] leading-relaxed text-white/90">Captura, cadastro, prazos e painéis do Jurídico em um só lugar. <em>Sem planilhas dispersas, sem prazo esquecido.</em></p>
        </div>
        <p className="relative hidden text-xs font-extrabold uppercase tracking-widest text-white/80 lg:block">DUO Technology · Grupo Foco</p>
      </section>
      <section className="flex items-center justify-center bg-auth-side px-8 py-14 lg:w-[32%] lg:min-w-[460px] lg:max-w-[560px]">
        <div className="flex w-full max-w-[420px] flex-col gap-5">{children}</div>
      </section>
    </div>
  );
}

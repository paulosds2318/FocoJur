import { ThemeToggle } from '@/components/theme-toggle';

/** Telas de entrada: painel da marca com a mensagem à esquerda e o formulário à direita (no celular, o painel da marca vira uma faixa no topo). */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <ThemeToggle />
      <section className="relative flex min-h-[200px] flex-1 flex-col justify-between gap-10 overflow-hidden bg-auth-panel px-8 py-10 text-white lg:min-h-screen lg:px-14 lg:py-14">
        {/* formas decorativas (anéis e ponto) */}
        <div aria-hidden="true" className="pointer-events-none absolute -right-[110px] -top-[190px] size-[520px] rounded-full border-[90px] border-auth-ring" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-[170px] -left-[90px] size-[320px] rounded-full border-[70px] border-auth-ring" />
        <div aria-hidden="true" className="pointer-events-none absolute left-[73%] top-[35%] hidden size-6 rounded-full bg-auth-dot lg:block" />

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

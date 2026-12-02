'use client';

/** Digita só números e o campo vira moeda (R$ 1.234,56). O valor enviado é "1.234,56", que o servidor já entende. */
export function maskMoney(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digits) return '';
  const cents = digits.padStart(3, '0');
  const int = cents.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${int},${cents.slice(-2)}`;
}

export const moneyToNumber = (v: string) => (v ? Number(v.replace(/\./g, '').replace(',', '.')) : null);
export const numberToMoney = (n: number) => maskMoney(String(Math.round(n * 100)));

export function MoneyInput({
  name, label, value, onChange, hint,
}: { name: string; label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="label">{label}</span>
      <span className="flex items-center rounded-control border border-input-border bg-surface focus-within:border-primary">
        <span className="pl-3 text-sm font-bold text-text-muted">R$</span>
        <input className="w-full bg-transparent px-2 py-2 text-sm outline-none" inputMode="numeric" name={name} value={value} placeholder="0,00" onChange={(e) => onChange(maskMoney(e.target.value))} />
      </span>
      {hint && <span className="text-xs text-text-muted">{hint}</span>}
    </label>
  );
}

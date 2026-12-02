'use client';

import { useState } from 'react';
import { MoneyInput, moneyToNumber, numberToMoney } from '@/components/money-input';

type Init = { prognosis: string; claimValue: string; riskTotal: string; settlementLimit: string; riskMaterial: string; riskMoral: string };

/**
 * Campos da revisão de prognóstico: tudo em moeda. Com a fórmula ligada (e o processo numa categoria), o valor de risco é
 * calculado na hora em que o valor da causa é preenchido: (causa + causa x %) + honorários. Quem digitar o risco à mão mantém o que digitou.
 */
export function RiskFields({ init, autoPct, honorariosPct }: { init: Init; autoPct: number | null; honorariosPct: number }) {
  const [v, setV] = useState(init);
  const [manual, setManual] = useState(false);
  const set = (k: keyof Init) => (x: string) => setV((s) => ({ ...s, [k]: x }));
  const claim = (x: string) => {
    setV((s) => {
      const n = moneyToNumber(x);
      if (autoPct === null || manual || n === null) return { ...s, claimValue: x };
      const sub = Math.round(n * 100 * (1 + autoPct / 100));
      const total = Math.round(sub * (1 + honorariosPct / 100)) / 100;
      return { ...s, claimValue: x, riskTotal: numberToMoney(total) };
    });
  };
  return (
    <>
      <label className="flex flex-col gap-1"><span className="label">Prognóstico</span>
        <select className="input" name="prognosis" value={v.prognosis} onChange={(e) => set('prognosis')(e.target.value)}>
          <option value="probable">Provável</option><option value="possible">Possível</option><option value="remote">Remoto</option>
        </select></label>
      <MoneyInput name="claimValue" label="Valor da causa" value={v.claimValue} onChange={claim} hint={autoPct !== null ? 'Ao preencher, o risco total é calculado automaticamente.' : undefined} />
      <MoneyInput name="riskTotal" label="Risco total" value={v.riskTotal} onChange={(x) => { setManual(true); set('riskTotal')(x); }} />
      <MoneyInput name="settlementLimit" label="Limite de acordo" value={v.settlementLimit} onChange={set('settlementLimit')} />
      <MoneyInput name="riskMaterial" label="Dano material" value={v.riskMaterial} onChange={set('riskMaterial')} />
      <MoneyInput name="riskMoral" label="Dano moral" value={v.riskMoral} onChange={set('riskMoral')} />
    </>
  );
}

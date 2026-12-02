'use client';

import { useState } from 'react';

type Opt = { id: string; label: string };

/** Objetos cuja negativa precisa de explicação: 404 e no show (a empresa nega a reserva; a pergunta é se a negativa foi falsa). */
export const needsNegativeReason = (label: string | undefined) => /404|no[\s-]?show/i.test(label ?? '');

/**
 * Objeto, objeto secundário e pedido. Quando o objeto é 404 ou No Show, abre o campo
 * "Motivo real da negativa do 404 / No Show fake".
 */
export function ObjetoFields({
  subjects, claims, init,
}: { subjects: Opt[]; claims: Opt[]; init: { subjectId: string; subjectSecondaryId: string; claimId: string; negative404Reason: string } }) {
  const [subject, setSubject] = useState(init.subjectId);
  const [secondary, setSecondary] = useState(init.subjectSecondaryId);
  const labelOf = (id: string) => subjects.find((s) => s.id === id)?.label;
  const showReason = needsNegativeReason(labelOf(subject)) || needsNegativeReason(labelOf(secondary));
  return (
    <>
      <label className="flex flex-col gap-1"><span className="label">Objeto</span>
        <select className="input" name="subjectId" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">—</option>{subjects.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
      <label className="flex flex-col gap-1"><span className="label">Objeto secundário</span>
        <select className="input" name="subjectSecondaryId" value={secondary} onChange={(e) => setSecondary(e.target.value)}><option value="">—</option>{subjects.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
      <label className="flex flex-col gap-1"><span className="label">Pedido</span>
        <select className="input" name="claimId" defaultValue={init.claimId}><option value="">—</option>{claims.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
      {showReason ? (
        <label className="flex flex-col gap-1 sm:col-span-2"><span className="label">Motivo real da negativa do 404 / No Show fake</span>
          <textarea className="input min-h-20 py-2" name="negative404Reason" defaultValue={init.negative404Reason} placeholder="Por que a reserva foi negada de verdade? Houve No Show fake?" /></label>
      ) : (
        <input type="hidden" name="negative404Reason" value={init.negative404Reason} />
      )}
    </>
  );
}

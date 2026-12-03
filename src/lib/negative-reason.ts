/** Objetos cuja negativa precisa de explicação: 404 e no show (a empresa nega a reserva; a pergunta é se a negativa foi falsa). */
export const needsNegativeReason = (label: string | undefined) => /404|no[\s-]?show/i.test(label ?? '');

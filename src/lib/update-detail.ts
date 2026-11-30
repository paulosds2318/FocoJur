/**
 * Detalhes de uma atualização (publicação do DJEN ou do Projuris) tirados do texto por regras simples, sem IA:
 * serve para a advogada ver de relance o que chegou. O texto original continua sempre visível ao lado (regra 1).
 */
export type UpdateDetail = {
  /** ex.: "Intimação · Despacho" */
  headline: string;
  act: string | null;
  organ: string | null;
  parties: { role: string; name: string }[];
  /** trechos que costumam pedir providência (audiência, prazo, multa, bloqueio...) */
  highlights: string[];
  /** o conteúdo do ato, sem o cabeçalho do tribunal */
  teor: string;
};

const ACTS = /\b(DESPACHO|DECIS[ÃA]O|SENTEN[ÇC]A|AC[ÓO]RD[ÃA]O|ATO ORDINAT[ÓO]RIO|CERTID[ÃA]O|EDITAL|AUDI[ÊE]NCIA)\b/;
const ACT_LABEL: Record<string, string> = {
  DESPACHO: 'Despacho', DECISAO: 'Decisão', DECISÃO: 'Decisão', SENTENCA: 'Sentença', SENTENÇA: 'Sentença', ACORDAO: 'Acórdão', ACÓRDÃO: 'Acórdão',
  'ATO ORDINATORIO': 'Ato ordinatório', 'ATO ORDINATÓRIO': 'Ato ordinatório', CERTIDAO: 'Certidão', CERTIDÃO: 'Certidão', EDITAL: 'Edital', AUDIENCIA: 'Audiência', AUDIÊNCIA: 'Audiência',
};
const ROLES = 'RECLAMANTE|RECLAMADO|AUTOR|AUTORA|R[ÉE]U|REQUERENTE|REQUERIDO|REQUERIDA|EXEQUENTE|EXECUTADO|EXECUTADA|APELANTE|APELADO|APELADA|IMPETRANTE|AGRAVANTE|AGRAVADO|AGRAVADA|EMBARGANTE|EMBARGADO';
const ATTENTION = /audi[êe]ncia|prazo|\b\d+\s*(?:\([^)]*\)\s*)?dias?\b|multa|bloqueio|penhora|sisbajud|renajud|cumpr|comprov|apresent|manifest|dilig[êe]ncia|per[íi]cia|pagamento|dep[óo]sito/i;
const one = (s: string) => s.replace(/\s+/g, ' ').trim();
const cut = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n).replace(/\s+\S*$/, '')}…`);

export function describeUpdate(rawText: string | null | undefined, title?: string | null): UpdateDetail {
  const raw = rawText ?? '';
  const flat = one(raw);
  const projuris = /Tipo de comunica[çc][ãa]o:/i.test(raw) || /^Publica[çc][ãa]o\s*\n/i.test(raw);

  const kind = (projuris ? raw.match(/Tipo de comunica[çc][ãa]o:\s*([^\n]+)/i)?.[1] : null) ?? (title && title.length <= 40 ? title : null);
  const organ = projuris
    ? one(raw.match(/[ÓO]rg[ãa]o:\s*([^\n]+)/i)?.[1] ?? '') || null
    : one(flat.match(/(?<!\b(?:DO|DE|DA)\s)((?:\d+[ªºo]?\s+)?(?:Vara|Juizado|Turma|C[âa]mara|Gabinete|Secretaria)\b[^.]{0,100}?)(?=\s+(?:Juiz|Autos|Processo|Pal[áa]cio|Pauta|Relator|Reclamante|Autor|[A-Za-z]{2,8}\s+\d{4,7}-\d{2}\.\d{4})|\s+N[º°o]\s*\d{4,7}-\d{2}|\s+\d{4,7}-\d{2}\.\d{4})/i)?.[1] ?? '') || null;

  const actHit = projuris ? null : flat.match(ACTS);
  const act = actHit ? (ACT_LABEL[actHit[1].toUpperCase()] ?? null) : null;

  const parties: { role: string; name: string }[] = [];
  if (projuris) {
    for (const m of raw.matchAll(/^\s*Parte:\s*([^\n]+)/gim)) parties.push({ role: 'Parte', name: one(m[1]) });
  } else {
    const re = new RegExp(`\\b(${ROLES})S?\\s*:\\s*(.+?)(?=\\s+(?:(?:${ROLES})S?\\s*:|[A-ZÇÃÕ]{4,}\\s*:|ADVOGADO\\(?A?\\)?\\s*:|\\(OAB)|\\s+(?:INTIMA[ÇC][ÃA]O|CITA[ÇC][ÃA]O|NOTIFICA[ÇC][ÃA]O|DESPACHO|DECIS[ÃA]O|SENTEN[ÇC]A|EDITAL|ATO)\\b|$)`, 'gi');
    for (const m of flat.matchAll(re)) parties.push({ role: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), name: cut(one(m[2]).replace(/\s*\((?:AUTOR|R[ÉE]U)A?\)$/i, ''), 90) });
  }

  let body = projuris ? (raw.match(/Conte[úu]do:\s*([\s\S]*)$/i)?.[1] ?? flat) : flat;
  if (!projuris && actHit?.index !== undefined) body = flat.slice(actHit.index + actHit[0].length);
  else if (!projuris) body = flat.replace(/^.*?(?:INTIMA[ÇC][ÃA]O|CITA[ÇC][ÃA]O|NOTIFICA[ÇC][ÃA]O)\s*/i, '');
  const teorFull = one(body);
  const highlights = [...new Set(teorFull.split(/(?<=[.;!?])\s+/).filter((s) => s.length > 12 && ATTENTION.test(s)).map((s) => cut(s, 240)))].slice(0, 3);

  const headline = [kind ? one(kind) : null, act && act.toLowerCase() !== (kind ?? '').toLowerCase() ? act : null].filter(Boolean).join(' · ') || 'Atualização do processo';
  return { headline, act, organ, parties: parties.slice(0, 4), highlights, teor: cut(teorFull, 600) };
}

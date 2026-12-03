/**
 * A mesma atualização chega por fontes diferentes (DJEN, Projuris e portal do tribunal) com cabeçalhos e rodapés diferentes.
 * Reconhece como a mesma quando o corpo do ato de uma aparece no texto da outra, ignorando acento, caixa, pontuação e espaços.
 */
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/** O corpo do ato: no texto do Projuris vem depois de "Conteúdo:"; nos demais é o texto todo. */
const body = (t: string) => norm(/Conte[úu]do:/i.test(t) ? t.split(/Conte[úu]do:/i).slice(1).join(' ') : t);

const SIG = 150;
const MIN = 60;
const CHUNK = 60;
const MIN_CHUNKS = 80; // abaixo disto só vale o início do texto (regra antiga): evita juntar intimações curtas iguais

/** Três trechos do corpo (começo, meio e fim): pelo menos dois precisam aparecer no outro texto. Cobre o portal, cuja página traz o ato no meio de outros dados. */
function chunksFoundIn(bodyText: string, other: string): boolean {
  if (bodyText.length < MIN_CHUNKS) return false;
  const size = Math.min(CHUNK, bodyText.length >> 1);
  const room = bodyText.length - size;
  const hits = [0.15, 0.5, 0.85].filter((f) => other.includes(bodyText.slice(Math.floor(room * f), Math.floor(room * f) + size))).length;
  return hits >= 2;
}

export function sameUpdateText(a: string, b: string): boolean {
  const sa = body(a);
  const sb = body(b);
  if (sa.length < MIN || sb.length < MIN) return false; // texto curto demais para afirmar que é o mesmo
  const na = norm(a);
  const nb = norm(b);
  if (na.includes(sb.slice(0, SIG)) || nb.includes(sa.slice(0, SIG))) return true;
  return chunksFoundIn(sa, nb) || chunksFoundIn(sb, na);
}

/**
 * A mesma publicação chega por fontes diferentes (DJEN e Projuris) com cabeçalhos diferentes. Reconhece como a mesma quando o
 * corpo do ato de uma está dentro do texto da outra, ignorando acento, caixa, pontuação e espaços.
 */
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/** O corpo do ato: no texto do Projuris vem depois de "Conteúdo:"; no do DJEN é o texto todo. */
const body = (t: string) => norm(/Conte[úu]do:/i.test(t) ? t.split(/Conte[úu]do:/i).slice(1).join(' ') : t);

const SIG = 150;
const MIN = 60;

export function sameUpdateText(a: string, b: string): boolean {
  const sa = body(a);
  const sb = body(b);
  if (sa.length < MIN || sb.length < MIN) return false; // texto curto demais para afirmar que é o mesmo
  return norm(a).includes(sb.slice(0, SIG)) || norm(b).includes(sa.slice(0, SIG));
}

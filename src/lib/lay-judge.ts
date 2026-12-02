/**
 * Juiz leigo: as publicações costumam trazer "Juiz Leigo: Fulano de Tal" ou "Juíza Leiga Dra. Maria Silva". Devolve o nome quando
 * o texto traz um, em maiúsculas e minúsculas bem formadas; nada quando há dúvida (melhor deixar vazio do que gravar errado).
 */
const NAME = "[A-ZÀ-Ý][A-Za-zÀ-ÿ'.]+(?:\\s+(?:de|da|do|dos|das|e|[A-ZÀ-Ý][A-Za-zÀ-ÿ'.]+)){1,5}";
const RE = new RegExp(`(?:Ju[ií]z(?:a)?|JU[IÍ]Z(?:A)?)\\s+(?:Leig[oa]|LEIG[OA])\\b[\\s:–-]*(?:Dr\\.?a?\\.?\\s+)?(${NAME})`);

export function layJudgeFrom(text: string | null | undefined): string | null {
  const m = RE.exec((text ?? '').replace(/\s+/g, ' '));
  if (!m) return null;
  const name = m[1].replace(/\s+(?:e|de|da|do|dos|das)$/i, '').replace(/[.\s]+$/, '').trim();
  // corta o nome onde começa outra frase em maiúsculas comum de publicação
  const clean = name.split(/\s+(?:Processo|Autor|Autora|Réu|Ré|Requerente|Requerido|Intim|Vistos|Decis|Senten)/)[0].trim();
  return clean.split(' ').length >= 2 ? clean : null;
}

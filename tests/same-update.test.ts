import { describe, expect, it } from 'vitest';
import { sameUpdateText } from '@/lib/same-update';

const CORPO = 'Vistos, etc. Trata-se de ação de dano moral e material, visando à gratuidade da justiça, inversão do ônus da prova. De plano, reservo a apreciação da gratuidade da justiça para após a contestação. Cite-se a ré para responder no prazo legal.';
const DJEN = `PODER JUDICIÁRIO TRIBUNAL DE JUSTIÇA 23º JUIZADO ESPECIAL CÍVEL Processo 0093585-91.2024.8.04.1000 AUTOR: FULANO RÉU: FOCO ALUGUEL ${CORPO} Manaus, 02/02/2026.`;
const PROJURIS = `Publicação \nProcesso: 0093585-91.2024.8.04.1000 \nÓrgão: 23º Juizado Especial Cível \nTipo de comunicação: Intimação \nParte: FULANO \nConteúdo: ${CORPO}`;

describe('sameUpdateText', () => {
  it('reconhece a mesma publicação do DJEN e do Projuris, com cabeçalhos diferentes (nos dois sentidos)', () => {
    expect(sameUpdateText(DJEN, PROJURIS)).toBe(true);
    expect(sameUpdateText(PROJURIS, DJEN)).toBe(true);
  });
  it('ignora acento, caixa, pontuação e espaços', () => {
    expect(sameUpdateText(CORPO.toUpperCase().replace(/Á/g, 'A'), `x ${CORPO.replace(/\./g, ' ;')}`)).toBe(true);
  });
  it('textos diferentes do mesmo processo não são tratados como iguais', () => {
    const outro = 'Vistos. Designo audiência de conciliação para o dia 10/12/2026, às 14h, por videoconferência. Intimem-se as partes por seus advogados para comparecimento.';
    expect(sameUpdateText(DJEN, outro)).toBe(false);
    expect(sameUpdateText(PROJURIS, `Publicação \nConteúdo: ${outro}`)).toBe(false);
  });
  it('texto curto demais não é afirmado como igual', () => {
    expect(sameUpdateText('Intimação.', 'Intimação.')).toBe(false);
  });
  it('reconhece o ato dentro da página do portal, que traz cabeçalho próprio e outros dados', () => {
    const portal = `Movimentação 02/02/2026 · Despacho · Cumprimento: nenhum · ${CORPO} · Usuário: SISTEMA · Prazo: 15 dias`;
    expect(sameUpdateText(DJEN, portal)).toBe(true);
    expect(sameUpdateText(portal, PROJURIS)).toBe(true);
  });
  it('trechos soltos em comum não bastam', () => {
    const outro = `Vistos. ${CORPO.slice(0, 70)} Designo audiência de instrução para o dia 15/03/2027 às 10h30, com a presença das partes e testemunhas arroladas pelo autor.`;
    expect(sameUpdateText(DJEN, outro)).toBe(false);
  });
});

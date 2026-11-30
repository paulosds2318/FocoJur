import { describe, expect, it } from 'vitest';
import { describeUpdate } from '@/lib/update-detail';

const DJEN = 'PODER JUDICIÁRIO JUSTIÇA DO TRABALHO TRIBUNAL REGIONAL DO TRABALHO DA 2ª REGIÃO 8ª VARA DO TRABALHO DE GUARULHOS ATSum 1001094-92.2026.5.02.0318 RECLAMANTE: DANIELA FERRAZ MENDES RECLAMADO: FOCO ALUGUEL DE CARROS S/A INTIMAÇÃO Fica V. Sa. intimado para tomar ciência do Despacho ID a86815a proferido nos autos. CONCLUSÃO Nesta data, faço o feito concluso. DESPACHO Vistos, etc. Considerando o período de gozo de férias do magistrado, redesigno a audiência de Instrução por videoconferência para o dia 08/12/2026. Intimem-se.';
const PROJURIS = 'Publicação \nProcesso: 0093585-91.2024.8.04.1000 \nÓrgão: 23º Juizado Especial Cível da Comarca de Manaus - JE Cível \nData de disponibilização: 02/02/2026 \nTipo de comunicação: Intimação \nMeio: Diário de Justiça Eletrônico Nacional Inteiro teor: \nParte: RICARDO VINICIUS FERREIRA DE FIGUEIREDO \nParte: FOCO RET A CAR (FOCO ALUGUEL DE CARROS S/A) \nAdvogado: SERGIO MENDES CAHU FILHO - OAB PE-34790N \nConteúdo: Vistos, etc. Trata-se de ação de dano moral. Fica a parte ré intimada para apresentar contestação no prazo de 15 dias.';

describe('describeUpdate', () => {
  it('DJEN: tipo do ato, órgão, partes, trechos de atenção e teor sem o cabeçalho', () => {
    const d = describeUpdate(DJEN, 'Intimação');
    expect(d.headline).toBe('Intimação · Despacho');
    expect(d.organ).toBe('8ª VARA DO TRABALHO DE GUARULHOS');
    expect(d.parties).toEqual([{ role: 'Reclamante', name: 'DANIELA FERRAZ MENDES' }, { role: 'Reclamado', name: 'FOCO ALUGUEL DE CARROS S/A' }]);
    expect(d.highlights[0]).toContain('08/12/2026');
    expect(d.teor.startsWith('Vistos, etc.')).toBe(true);
  });

  it('Projuris: usa os campos do próprio texto', () => {
    const d = describeUpdate(PROJURIS, 'TJAMDJN - Diário do Tribunal de Justiça de Amazonas - DJN - Justiça Estadual — 23O JUIZADO ESPECIAL CIVEL');
    expect(d.headline).toBe('Intimação');
    expect(d.organ).toBe('23º Juizado Especial Cível da Comarca de Manaus - JE Cível');
    expect(d.parties.map((p) => p.name)).toContain('RICARDO VINICIUS FERREIRA DE FIGUEIREDO');
    expect(d.highlights.some((h) => h.includes('15 dias'))).toBe(true);
    expect(d.teor.startsWith('Vistos, etc.')).toBe(true);
  });

  it('texto vazio ou fora do padrão não quebra', () => {
    expect(describeUpdate(null, null)).toMatchObject({ headline: 'Atualização do processo', organ: null, parties: [], highlights: [], teor: '' });
    expect(describeUpdate('Texto solto sem estrutura nenhuma.', 'Publicação').headline).toBe('Publicação');
  });
});

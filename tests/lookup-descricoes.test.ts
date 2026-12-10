import { describe, expect, it } from 'vitest';
import { LOOKUP_SEED } from '@/db/seed/lookups-data';
import { LOOKUP_DESCRIPTIONS } from '@/db/seed/lookups-descricoes';

describe('descrições padrão das listas oficiais', () => {
  it('cabem no limite de 600 caracteres e descrevem itens que existem na lista', () => {
    for (const [type, byLabel] of Object.entries(LOOKUP_DESCRIPTIONS)) {
      for (const [label, text] of Object.entries(byLabel)) {
        expect(text.length, `${type} / ${label}`).toBeLessThanOrEqual(600);
        expect(text.trim().length, `${type} / ${label}`).toBeGreaterThan(20);
      }
      // listas que o seed cria: todo item descrito existe nela (lay_judge é cadastrada pela importação, e os 4 desligamentos antigos já saíram do seed)
      if (type !== 'lay_judge' && type !== 'dismissal_type') {
        for (const label of Object.keys(byLabel)) expect(LOOKUP_SEED[type as keyof typeof LOOKUP_SEED], `${type} / ${label}`).toContain(label);
      }
    }
  });

  it('toda lista do seed, menos cargos e lojas, tem descrição para cada item', () => {
    for (const [type, labels] of Object.entries(LOOKUP_SEED)) {
      if (['job_role', 'store'].includes(type)) continue;
      for (const label of labels) expect(LOOKUP_DESCRIPTIONS[type as keyof typeof LOOKUP_SEED]?.[label], `${type} / ${label}`).toBeTruthy();
    }
  });
});

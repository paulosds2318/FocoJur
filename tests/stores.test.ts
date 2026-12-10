import { describe, expect, it } from 'vitest';
import { matchStore, storeCode } from '@/lib/stores';

const stores = [
  'Rio de Janeiro (GIG10)', 'Recife (REC20)', 'Congonhas (SAO11)', 'Guarulhos (SAO10)', 'Porto Alegre (POA10)', 'Salvador (SSA10)', 'Santos Dumont (SDU10)',
].map((label) => ({ label }));

describe('matchStore: texto da planilha -> código da loja oficial', () => {
  it('reconhece código, nome e prefixo único; ignora acento, caixa e espaços', () => {
    expect(matchStore('POA10', stores)).toBe('POA10');
    expect(matchStore('poa 10', stores)).toBe('POA10');
    expect(matchStore('Porto Alegre', stores)).toBe('POA10');
    expect(matchStore('  PORTO  ALEGRE ', stores)).toBe('POA10');
    expect(matchStore('POA', stores)).toBe('POA10'); // prefixo de uma loja só
    expect(matchStore('rec', stores)).toBe('REC20');
    expect(matchStore('LOJA RIO DE JANEIRO', stores)).toBe('GIG10'); // nome dentro do texto
  });

  it('não adivinha: prefixo ambíguo, desconhecido ou vazio ficam sem tradução', () => {
    expect(matchStore('SAO', stores)).toBeNull(); // Guarulhos e Congonhas
    expect(matchStore('SAO10', stores)).toBe('SAO10'); // mas o código exato vale
    expect(matchStore('Manaus', stores)).toBeNull();
    expect(matchStore('', stores)).toBeNull();
    expect(matchStore(null, stores)).toBeNull();
    expect(matchStore('S', stores)).toBeNull();
  });

  it('extrai o código do rótulo', () => {
    expect(storeCode('Porto Alegre (POA10)')).toBe('POA10');
    expect(storeCode('Sem código')).toBeNull();
  });
});

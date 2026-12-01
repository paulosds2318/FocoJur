import { describe, expect, it } from 'vitest';
import { uniquePublications, type Publication } from '@/server/inbox';

const pub = (id: string, data: string, texto: string): Publication => ({ id, data, tipo: 'Publicação', orgao: 'TJ', texto, link: '' });
const T = 'Publicação Processo: 5008364-24.2026.8.24.0064 Conteúdo: Vistos. Trata-se de ação de indenização por dano moral. Cite-se a ré para responder no prazo legal de quinze dias.';

describe('uniquePublications', () => {
  it('a mesma publicação com ids diferentes (uma por parte) fica uma só', () => {
    expect(uniquePublications([pub('a', '2026-05-13T00:00:00', T), pub('b', '2026-05-13T00:00:00', T)])).toHaveLength(1);
  });
  it('mesmo texto em outra data, ou texto diferente, continua separado', () => {
    expect(uniquePublications([pub('a', '2026-05-13', T), pub('b', '2026-05-14', T), pub('c', '2026-05-13', 'Designada audiência de instrução para 10/12/2026 às 14h, por videoconferência, intimem-se as partes.')])).toHaveLength(3);
  });
});

describe('uniquePublications: a cópia deixa marca', () => {
  it('guarda o id da cópia em repetidas e não conta de novo se chegar outra vez', () => {
    const um = uniquePublications([pub('a', '2026-05-13', T), pub('b', '2026-05-13', T)]);
    expect(um[0].repetidas).toEqual(['b']);
    const dois = uniquePublications([...um, pub('b', '2026-05-13', T), pub('c', '2026-05-13', T)]);
    expect(dois).toHaveLength(1);
    expect(dois[0].repetidas).toEqual(['b', 'c']);
  });
  it('publicação sem cópia não ganha o campo', () => {
    expect(uniquePublications([pub('a', '2026-05-13', T)])[0].repetidas).toBeUndefined();
  });
});

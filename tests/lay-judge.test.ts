import { describe, expect, it } from 'vitest';
import { layJudgeFrom } from '@/lib/lay-judge';

describe('layJudgeFrom', () => {
  it('lê o nome do juiz leigo nas formas comuns das publicações', () => {
    expect(layJudgeFrom('Projeto de sentença elaborado pelo Juiz Leigo: Carlos Alberto da Silva Processo 0001')).toBe('Carlos Alberto da Silva');
    expect(layJudgeFrom('Juíza Leiga Dra. Maria Helena Souza proferiu o projeto.')).toBe('Maria Helena Souza');
    expect(layJudgeFrom('JUIZ LEIGO - João Pedro Almeida Intimem-se')).toBe('João Pedro Almeida');
  });
  it('sem juiz leigo ou com nome duvidoso, não devolve nada', () => {
    expect(layJudgeFrom('Intimação para audiência de conciliação.')).toBeNull();
    expect(layJudgeFrom('Juiz Leigo: fulano')).toBeNull();
    expect(layJudgeFrom(null)).toBeNull();
  });
});

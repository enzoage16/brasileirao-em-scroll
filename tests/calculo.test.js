import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clubePorSlug, posicoesNaSoma, resumoDoAno, separarNomes, valorEm } from '../docs/site/js/calculo.js';
import { eventos } from '../docs/site/js/eventos.js';

const dados = JSON.parse(readFileSync(new URL('../docs/site/dados.json', import.meta.url), 'utf8'));

test('valorEm respeita as pontas', () => {
  assert.equal(valorEm([0, 10, 20], -1), 0);
  assert.equal(valorEm([0, 10, 20], 0.5), 5);
  assert.equal(valorEm([0, 10, 20], 1), 10);
  assert.equal(valorEm([0, 10, 20], 9), 20);
});

test('Flamengo passa o São Paulo só em 2026', () => {
  const p = posicoesNaSoma(dados);
  assert.deepEqual([p['Sao Paulo'][22], p.Flamengo[22]], [0, 1]);
  assert.deepEqual([p.Flamengo[23], p['Sao Paulo'][23]], [0, 1]);
});

test('resumo de 2019', () => {
  assert.deepEqual(resumoDoAno(dados, 16), {
    ano: 2019, campeao: 'Flamengo', pontosCampeao: 90, lider: 'Sao Paulo', segundo: 'Santos', vantagem: 60,
  });
});

test('nomes não se sobrepõem', () => {
  const r = separarNomes([100, 100, 104], 17).toSorted((a, b) => a - b);
  assert.ok(r[1] - r[0] >= 16.5 && r[2] - r[1] >= 16.5);
});

test('nomes afastados ficam no lugar e na ordem de entrada', () => {
  assert.deepEqual(separarNomes([200, 0, 100], 17), [200, 0, 100]);
});

test('slug aceita maiúsculas e recusa inválido', () => {
  assert.equal(clubePorSlug(dados, 'Sao-Paulo'), 'Sao Paulo');
  for (const ruim of ['xyz', '', null]) assert.equal(clubePorSlug(dados, ruim), null);
});

test('anos com texto', () => {
  assert.deepEqual(Object.keys(eventos).map(Number), [2003, 2004, 2007, 2009, 2019, 2020, 2023, 2025, 2026]);
});

// Carrega os dados e liga as partes da página.
import { clubePorSlug } from './calculo.js';
import { criarLinha } from './linha.js';
import { criarNavegacao } from './navegacao.js';
import { criarTime } from './time.js';

const $ = (seletor) => document.querySelector(seletor);

async function iniciar() {
  const resposta = await fetch('dados.json');
  if (!resposta.ok) throw new Error(`dados.json respondeu ${resposta.status}`);
  const dados = await resposta.json();

  const elementos = {
    linhaDoTempo: $('#linha-do-tempo'), painel: $('#painel'), posicoes: $('#posicoes'), menu: $('#menu'), comecar: $('#comecar'),
  };
  const slug = new URLSearchParams(location.search).get('time');
  criarTime(dados, { clube: $('#clube'), resumo: $('#resumo-time'), grafico: $('#grafico-time'), tabela: $('#tabela tbody') }, slug);
  const navegacao = criarNavegacao($('#area'), criarLinha(dados, elementos), elementos, dados.temporadas);
  if (clubePorSlug(dados, slug)) navegacao.irParaTime(true);
}

iniciar()
  .catch((erro) => {
    console.error(erro);
    $('#erro').hidden = false;
  })
  .finally(() => { document.documentElement.dataset.pronto = ''; });

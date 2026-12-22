// Seção "E o seu time?": escolha do clube, resumo e colocação ano a ano.
import { clubePorSlug } from './calculo.js';
import { criar, formatar } from './linha.js';

const PADRAO = 'Athletico-PR';
const ULTIMO_LUGAR = 24;

export function criarTime(dados, { clube: lista, resumo, grafico, tabela }, slugInicial) {
  const { clubes, temporadas } = dados;
  const ids = Object.keys(clubes);
  const total = (id) => clubes[id].acumulado.at(-1);

  [...ids].sort((a, b) => clubes[a].nome.localeCompare(clubes[b].nome, 'pt-BR'))
    .forEach((id) => lista.add(new Option(clubes[id].nome, id)));

  function mostrar(id) {
    const { posicao, cor, nome } = clubes[id];
    const jogadas = posicao.filter(Boolean);
    const melhor = Math.min(...jogadas);
    const anosDaMelhor = temporadas.filter((_, i) => posicao[i] === melhor).join(', ');
    resumo.textContent = `${jogadas.length} de ${temporadas.length} temporadas na Série A e ${formatar(total(id))} pontos somados. `
      + `Melhor campanha: ${melhor}º lugar (${anosDaMelhor}).`;
    grafico.setAttribute('aria-label', `Colocação do ${nome}: ${temporadas.map((ano, i) => `${ano}, ${posicao[i] ? `${posicao[i]}º` : 'fora da Série A'}`).join('; ')}`);
    grafico.style.setProperty('--cor', cor);
    grafico.replaceChildren();
    temporadas.forEach((ano, i) => {
      const coluna = criar(grafico, 'div');
      coluna.style.setProperty('--parte', posicao[i] ? (ULTIMO_LUGAR + 1 - posicao[i]) / ULTIMO_LUGAR : 0);
      criar(coluna, 'b', '', posicao[i] ? `${posicao[i]}º` : '–');
      if (posicao[i]) criar(coluna, 'i');
      criar(coluna, 'span', '', String(ano));
    });
  }

  lista.value = clubePorSlug(dados, slugInicial) ?? PADRAO;
  mostrar(lista.value);
  lista.addEventListener('change', () => {
    mostrar(lista.value);
    const url = new URL(location.href);
    url.searchParams.set('time', clubes[lista.value].slug);
    history.replaceState(null, '', url);
  });

  [...ids].sort((a, b) => total(b) - total(a)).slice(0, 10).forEach((id, i) => {
    const linha = criar(tabela, 'tr');
    criar(linha, 'td', '', `${i + 1}º`);
    criar(linha, 'td', '', clubes[id].nome);
    criar(linha, 'td', '', formatar(total(id)));
  });
}

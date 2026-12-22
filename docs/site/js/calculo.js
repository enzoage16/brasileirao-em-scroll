// Contas da linha do tempo. Nada aqui mexe na página, então dá para testar sem navegador.
// "p" é o ponto da linha do tempo: 0 = fim de 2003, 1 = fim de 2004, 1.5 = no meio do caminho para 2005.

export const limitar = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));

/** Valor da lista no ponto p. Entre dois anos, faz uma transição suave. */
export function valorEm(lista, p) {
  const ponto = limitar(p, 0, lista.length - 1);
  const i = Math.min(Math.floor(ponto), lista.length - 2);
  const t = ponto - i;
  const suave = t * t * (3 - 2 * t);
  return lista[i] + (lista[i + 1] - lista[i]) * suave;
}

const ordenarPelaSoma = (dados, i) =>
  Object.keys(dados.clubes).sort((a, b) => dados.clubes[b].acumulado[i] - dados.clubes[a].acumulado[i]);

/** Posição de cada clube na soma de pontos, ano a ano (0 = primeiro lugar). */
export function posicoesNaSoma(dados) {
  const posicoes = Object.fromEntries(Object.keys(dados.clubes).map((id) => [id, []]));
  dados.temporadas.forEach((_, i) => {
    ordenarPelaSoma(dados, i).forEach((id, posicao) => posicoes[id].push(posicao));
  });
  return posicoes;
}

export function resumoDoAno(dados, i) {
  const { clubes, temporadas } = dados;
  const campeao = Object.keys(clubes).find((id) => clubes[id].posicao[i] === 1);
  const [lider, segundo] = ordenarPelaSoma(dados, i);
  return {
    ano: temporadas[i],
    campeao,
    pontosCampeao: clubes[campeao].pontos[i],
    lider,
    segundo,
    vantagem: clubes[lider].acumulado[i] - clubes[segundo].acumulado[i],
  };
}

/** Afasta alturas próximas demais, para os nomes não ficarem um em cima do outro. */
export function separarNomes(ys, minimo) {
  const itens = ys.map((y, indice) => ({ y, indice })).sort((a, b) => a.y - b.y);
  for (let volta = 0; volta < 40; volta++) {
    let mexeu = false;
    for (let j = 1; j < itens.length; j++) {
      const falta = minimo - (itens[j].y - itens[j - 1].y);
      if (falta > 0.25) {
        itens[j].y += falta / 2;
        itens[j - 1].y -= falta / 2;
        mexeu = true;
      }
    }
    if (!mexeu) break;
  }
  const resultado = [];
  for (const { y, indice } of itens) resultado[indice] = y;
  return resultado;
}

export function clubePorSlug(dados, texto) {
  const slug = (texto ?? '').trim().toLowerCase();
  return Object.keys(dados.clubes).find((id) => dados.clubes[id].slug === slug) ?? null;
}

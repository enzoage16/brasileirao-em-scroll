// Desenha a linha do tempo: linhas, nomes na ponta, textos dos anos e painel do topo.
import { limitar, posicoesNaSoma, resumoDoAno, separarNomes, valorEm } from './calculo.js';
import { eventos } from './eventos.js';

const LARGURA_ANO = 230;
const INICIO = 40;           // espaço antes de 2003
const FIM = 230;             // espaço depois de 2026, para caberem os nomes
const VISIVEIS = 10;
const FORA = VISIVEIS + 0.6; // altura de quem não está entre os 10 primeiros
const DESTAQUES = ['Sao Paulo', 'Flamengo'];
const SVG = 'http://www.w3.org/2000/svg';

export const formatar = (n) => Math.round(n).toLocaleString('pt-BR');

export function criar(pai, tag, classe = '', texto = '') {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto) elemento.textContent = texto;
  pai.append(elemento);
  return elemento;
}

function criarSvg(pai, tag, atributos = {}) {
  const elemento = document.createElementNS(SVG, tag);
  for (const [nome, valor] of Object.entries(atributos)) elemento.setAttribute(nome, valor);
  pai.append(elemento);
  return elemento;
}

export function criarLinha(dados, { linhaDoTempo, painel, posicoes }) {
  const { clubes, temporadas } = dados;
  const ultimo = temporadas.length - 1;
  const largura = INICIO + ultimo * LARGURA_ANO + FIM;
  const xDe = (p) => INICIO + p * LARGURA_ANO;
  const resumos = temporadas.map((_, i) => resumoDoAno(dados, i));
  linhaDoTempo.style.width = `${largura}px`;

  const svg = criarSvg(linhaDoTempo, 'svg', { id: 'linhas', width: largura, 'aria-hidden': 'true' });
  const grade = criarSvg(svg, 'g');
  // As linhas já existem inteiras; este recorte revela só até o ponto atual.
  const recorte = criarSvg(criarSvg(svg, 'clipPath', { id: 'recorte' }), 'rect', { width: 0, height: '100%' });
  const grupo = criarSvg(svg, 'g', { 'clip-path': 'url(#recorte)' });

  // Só entram os clubes que estiveram entre os 10 primeiros em algum ano. Os destaques ficam por cima.
  const participantes = Object.entries(posicoesNaSoma(dados))
    .filter(([, lista]) => lista.some((posicao) => posicao < VISIVEIS))
    .sort(([a], [b]) => DESTAQUES.includes(a) - DESTAQUES.includes(b))
    .map(([id, lista]) => {
      const clube = clubes[id];
      const linha = criarSvg(grupo, 'path', { stroke: clube.cor, class: DESTAQUES.includes(id) ? 'destaque' : '' });
      const ponta = criar(linhaDoTempo, 'div', 'nome');
      ponta.setAttribute('aria-hidden', 'true');
      ponta.style.setProperty('--cor', clube.cor);
      const nome = criar(ponta, 'div', '', clube.nome);
      return { id, alturas: lista.map((x) => Math.min(x, FORA)), linha, ponta, nome, total: criar(nome, 'span') };
    });
  for (const p of participantes) {
    p.ponta.onpointerenter = () => participantes.forEach((o) => { o.linha.style.opacity = o === p ? 1 : 0.15; });
    p.ponta.onpointerleave = () => participantes.forEach((o) => { o.linha.style.opacity = 1; });
  }

  const anos = temporadas.map((ano, i) => {
    const eixo = criar(linhaDoTempo, 'div', 'ano-eixo', String(ano));
    eixo.style.left = `${xDe(i)}px`;
    const bloco = criarEvento(resumos[i]);
    bloco.style.left = `${xDe(i) - 18}px`;
    return { eixo, bloco };
  });

  for (let i = 0; i < VISIVEIS; i++) {
    criar(posicoes, 'i', '', `${i + 1}º`).style.top = `calc(24px + var(--altura) * ${(i + 0.5) / VISIVEIS})`;
  }

  function criarEvento({ ano, campeao, pontosCampeao, lider, segundo, vantagem }) {
    const bloco = criar(linhaDoTempo, 'div', 'evento');
    const linha = criar(bloco, 'p', 'campeao', 'Campeão: ');
    criar(linha, 'b', '', clubes[campeao].nome);
    linha.append(`, ${pontosCampeao} pontos`);
    const evento = eventos[ano];
    if (!evento) {
      criar(bloco, 'p', '', `Na soma, ${clubes[lider].nome} tem ${vantagem} ${vantagem === 1 ? 'ponto' : 'pontos'} a mais que ${clubes[segundo].nome}.`);
      return bloco;
    }
    criar(bloco, 'h3', '', evento.titulo);
    criar(bloco, 'p', '', evento.texto);
    if (evento.grafico) {
      const { botafogo, palmeiras } = dados[evento.grafico];
      const mini = criarSvg(bloco, 'svg', { viewBox: '0 0 200 56', preserveAspectRatio: 'none', role: 'img',
        'aria-label': 'Pontos por rodada: o Palmeiras (verde) ultrapassa o Botafogo (branco) no fim' });
      const pontos = (lista) => lista.map((v, i) => `${(i / 37) * 200},${54 - (v / 70) * 52}`).join(' ');
      criarSvg(mini, 'polyline', { points: pontos(botafogo), stroke: '#f3f1ea', 'vector-effect': 'non-scaling-stroke' });
      criarSvg(mini, 'polyline', { points: pontos(palmeiras), stroke: clubes.Palmeiras.cor, 'vector-effect': 'non-scaling-stroke' });
    }
    return bloco;
  }

  let alturaLinha = 0;
  const yDe = (altura) => (altura + 0.5) * alturaLinha;

  function redimensionar() {
    const altura = svg.getBoundingClientRect().height;
    alturaLinha = altura / VISIVEIS;
    svg.setAttribute('height', altura);
    grade.replaceChildren();
    temporadas.forEach((_, i) => criarSvg(grade, 'line', { x1: xDe(i), x2: xDe(i), y1: 0, y2: altura }));
    for (const { alturas, linha } of participantes) {
      const pontos = [];
      for (let passo = 0; passo <= ultimo * 12; passo++) {
        const p = passo / 12;
        pontos.push(`${xDe(p).toFixed(1)} ${yDe(valorEm(alturas, p)).toFixed(1)}`);
      }
      linha.setAttribute('d', `M${pontos.join('L')}`);
    }
  }

  /** Mostra a linha do tempo no ponto p (veja calculo.js). */
  function atualizar(ponto) {
    const p = limitar(ponto, 0, ultimo);
    recorte.setAttribute('width', xDe(p));

    const naTela = [];
    for (const c of participantes) {
      const altura = valorEm(c.alturas, p);
      const opacidade = limitar((VISIVEIS - 0.3 - altura) * 2, 0, 1);
      const y = yDe(altura);
      c.ponta.style.opacity = opacidade;
      c.ponta.style.pointerEvents = opacidade ? 'auto' : 'none';
      c.ponta.style.transform = `translate(${xDe(p)}px, ${y - 10}px)`;
      c.total.textContent = formatar(valorEm(clubes[c.id].acumulado, p));
      if (opacidade) naTela.push({ c, y });
    }
    separarNomes(naTela.map((n) => n.y), 17).forEach((y, i) => {
      naTela[i].c.nome.style.transform = `translateY(${y - naTela[i].y}px)`;
    });

    // Os números do painel são os do fim da última temporada alcançada.
    const i = limitar(Math.floor(p + 0.05), 0, ultimo);
    anos.forEach(({ eixo, bloco }, k) => {
      eixo.classList.toggle('ativo', k <= i);
      bloco.classList.toggle('ativo', k <= i);
    });
    const r = resumos[i];
    painel.querySelector('.ano b').textContent = r.ano;
    painel.querySelector('.campeao b').textContent = `${clubes[r.campeao].nome}, ${r.pontosCampeao} pontos`;
    painel.querySelector('.lider b').textContent = `${clubes[r.lider].nome}, ${r.vantagem} à frente`;
    document.documentElement.dataset.ano = r.ano;
    return r.ano;
  }

  return { atualizar, redimensionar, largura, larguraAno: LARGURA_ANO, xDe };
}

// Transforma roda do mouse, arrastar, setas e cliques em movimento para o lado.
import { limitar } from './calculo.js';
import { criar } from './linha.js';

const ANOS_NO_CELULAR = [2003, 2007, 2012, 2019, 2023, 2026];

export function criarNavegacao(area, linha, { linhaDoTempo, painel, posicoes, menu, comecar }, temporadas) {
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
  const ultimo = temporadas.length - 1;
  const maximo = () => area.scrollWidth - area.clientWidth;
  // Ponto da tela onde a linha é desenhada. No celular fica mais à esquerda, para caberem os nomes.
  const cabeca = () => area.clientWidth * (area.clientWidth <= 640 ? 0.5 : 0.7);
  // Rolagem em que o começo da linha do tempo encosta na margem esquerda e o título já saiu da tela.
  const comeco = () => linhaDoTempo.offsetLeft - parseFloat(getComputedStyle(document.querySelector('#inicio')).paddingLeft);
  // A linha só começa a ser desenhada em "comeco" e corre mais rápido que a rolagem até alcançar a "cabeca".
  // Sem isso, em telas largas a página já abriria alguns anos à frente.
  const ARRANQUE = 2.5;
  const posicao = () => Math.min(
    (area.scrollLeft + cabeca() - linhaDoTempo.offsetLeft - linha.xDe(0)) / linha.larguraAno,
    ((area.scrollLeft - comeco()) * ARRANQUE) / linha.larguraAno,
  );
  // O inverso de posicao(): quanto rolar para chegar ao ponto p.
  const rolagemDe = (p) => Math.max(
    linhaDoTempo.offsetLeft + linha.xDe(p) - cabeca(),
    comeco() + (p * linha.larguraAno) / ARRANQUE,
  );
  // Para um tiquinho depois do ano, para o arredondamento da rolagem não mostrar o ano anterior.
  const pontoDoAno = (i) => i + 0.02;

  let destino = null;
  let anoDestino = null; // ano para onde a animação está indo, para setas rápidas não se perderem
  let atual = 0;
  let lugar = 'inicio'; // inicio | linha | time
  let ultimoPonto = 0;

  function passo() {
    if (destino === null) return;
    const falta = destino - atual;
    atual = Math.abs(falta) < 1 ? destino : atual + falta * 0.13;
    area.scrollLeft = atual;
    if (atual === destino) destino = anoDestino = null;
    else requestAnimationFrame(passo);
  }

  function irPara(x, imediato = semMovimento.matches) {
    anoDestino = null;
    const alvo = limitar(x, 0, maximo());
    if (imediato) {
      destino = null;
      area.scrollLeft = alvo;
      return;
    }
    const parado = destino === null;
    if (parado) atual = area.scrollLeft;
    destino = alvo;
    if (parado) requestAnimationFrame(passo);
  }

  function irParaIndice(i) {
    irPara(rolagemDe(pontoDoAno(limitar(i, 0, ultimo))));
    if (destino !== null) anoDestino = i;
  }
  const irParaAno = (ano) => irParaIndice(temporadas.indexOf(ano));
  const irParaInicio = () => irPara(0);
  const irParaTime = (imediato) => irPara(maximo(), imediato);

  const botao = (texto, classe, acao) => {
    const b = criar(menu, 'button', classe, texto);
    b.type = 'button';
    b.onclick = acao;
    return b;
  };
  const botaoInicio = botao('Início', 'ir-inicio principal', irParaInicio);
  const botoesAno = temporadas.map((ano) => {
    const b = botao(String(ano), ANOS_NO_CELULAR.includes(ano) ? 'principal' : '', () => irParaAno(ano));
    b.dataset.ano = ano;
    return b;
  });
  const botaoTime = botao('Seu time', 'ir-time principal', () => irParaTime());
  comecar.onclick = () => irParaAno(temporadas[0]);

  function atualizar() {
    const x = area.scrollLeft;
    if (x < comeco()) lugar = 'inicio';
    else if (x > linhaDoTempo.offsetLeft + linha.largura - area.clientWidth * 0.45) lugar = 'time';
    else lugar = 'linha';
    ultimoPonto = posicao();
    const ano = linha.atualizar(ultimoPonto);
    painel.classList.toggle('escondido', lugar !== 'linha');
    posicoes.classList.toggle('escondido', lugar !== 'linha');
    marcar(botaoInicio, lugar === 'inicio');
    marcar(botaoTime, lugar === 'time');
    botoesAno.forEach((b) => marcar(b, lugar === 'linha' && Number(b.dataset.ano) === ano));
  }

  function marcar(b, ativo) {
    b.classList.toggle('ativo', ativo);
    if (ativo) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  }

  let agendado = false;
  area.addEventListener('scroll', () => {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => { agendado = false; atualizar(); });
  }, { passive: true });

  // Em telas baixas, o início e a seção do time rolam na vertical. Enquanto houver o que rolar, deixa.
  function rolaParaBaixo(alvo, direcao) {
    const secao = alvo.closest?.('#inicio, #time');
    if (!secao) return false;
    return direcao > 0 ? secao.scrollTop + secao.clientHeight < secao.scrollHeight - 1 : secao.scrollTop > 0;
  }

  area.addEventListener('wheel', (e) => {
    // Ctrl+roda é zoom, e movimento lateral de touchpad já funciona sozinho.
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (rolaParaBaixo(e.target, e.deltaY)) return;
    e.preventDefault();
    irPara((destino ?? area.scrollLeft) + e.deltaY * (e.deltaMode === 1 ? 40 : 1.3));
  }, { passive: false });

  // Quem navega por Tab e chega à lista de clubes vê a seção inteira.
  document.querySelector('#time').addEventListener('focusin', (e) => {
    if (lugar !== 'time' && e.target.matches(':focus-visible')) irParaTime();
  });

  area.addEventListener('pointerdown', (e) => {
    destino = anoDestino = null;
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('select, a, button')) return;
    const inicio = e.clientX + area.scrollLeft;
    const mover = (m) => { area.scrollLeft = inicio - m.clientX; };
    const soltar = () => {
      area.classList.remove('arrastando');
      removeEventListener('pointermove', mover);
      removeEventListener('pointerup', soltar);
      removeEventListener('pointercancel', soltar);
    };
    area.classList.add('arrastando');
    addEventListener('pointermove', mover);
    addEventListener('pointerup', soltar);
    addEventListener('pointercancel', soltar);
  });

  addEventListener('keydown', (e) => {
    if (e.target.closest?.('select') || e.ctrlKey || e.altKey || e.metaKey) return;
    const direcao = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (e.key === 'Home') irParaInicio();
    else if (e.key === 'End') irParaTime();
    else if (direcao) avancar(direcao);
    else return;
    e.preventDefault();
  });

  function avancar(direcao) {
    if (anoDestino !== null) return irParaIndiceOuPonta(anoDestino + direcao);
    if (lugar === 'inicio') return direcao > 0 ? irParaIndice(0) : undefined;
    if (lugar === 'time') return direcao < 0 ? irParaIndice(ultimo) : undefined;
    return irParaIndiceOuPonta(limitar(Math.floor(ultimoPonto + 0.05), 0, ultimo) + direcao);
  }

  function irParaIndiceOuPonta(i) {
    if (i < 0) return irParaInicio();
    if (i > ultimo) return irParaTime();
    return irParaIndice(i);
  }

  // Ao mudar o tamanho da janela, continua no mesmo ano.
  new ResizeObserver(() => {
    const [antes, ponto] = [lugar, ultimoPonto];
    linha.redimensionar();
    if (antes === 'linha') irPara(rolagemDe(ponto), true);
    else if (antes === 'time') irParaTime(true);
    atualizar();
  }).observe(area);

  linha.redimensionar();
  atualizar();
  return { irParaAno, irParaInicio, irParaTime, posicao };
}

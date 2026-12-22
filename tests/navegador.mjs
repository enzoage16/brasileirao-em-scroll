// Abre o site em um navegador de verdade (sem janela) e confere o comportamento.
// Uso: node tests/navegador.mjs [pasta-para-os-prints]      Navegador: Edge/Chrome, ou a variável NAVEGADOR.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Sem PARTE, roda as três partes ao mesmo tempo, cada uma com o seu navegador.
const PARTES = ['computador,notebook,fullhd', 'ultralargo,celular,pequeno,deitado', 'comportamento'];
if (!process.env.PARTE) {
  const codigos = await Promise.all(PARTES.map((PARTE) => new Promise((r) => {
    spawn(process.execPath, process.argv.slice(1), { env: { ...process.env, PARTE }, stdio: 'inherit' }).on('close', r);
  })));
  process.exit(codigos.some(Boolean) ? 1 : 0);
}
const PARTE = process.env.PARTE.split(',');

const SITE = fileURLToPath(new URL('../docs/site', import.meta.url));
const PRINTS = process.argv[2];
const NAVEGADOR = [process.env.NAVEGADOR, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find((c) => c && existsSync(c));
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

let semDados = false;
const servidor = createServer((req, res) => {
  const caminho = new URL(req.url, 'http://x').pathname;
  const arquivo = join(SITE, caminho === '/' ? 'index.html' : caminho);
  if (!existsSync(arquivo) || (semDados && caminho.endsWith('dados.json'))) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(readFileSync(arquivo));
}).listen(0);
const URL_BASE = `http://localhost:${servidor.address().port}/`;

const perfil = mkdtempSync(join(tmpdir(), 'brasileirao-'));
const processo = spawn(NAVEGADOR, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, 'about:blank']);
// O navegador anota a porta escolhida em um arquivo dentro do perfil.
const arquivoPorta = join(perfil, 'DevToolsActivePort');
for (let i = 0; i < 150 && !existsSync(arquivoPorta); i++) await esperar(100);
await esperar(100);
const porta = readFileSync(arquivoPorta, 'utf8').split('\n')[0].trim();
const alvo = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find((x) => x.type === 'page');
const ws = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let id = 0;
const pendentes = {};
let erros = [];
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) pendentes[m.id]?.(m.result);
  else if (m.method === 'Runtime.exceptionThrown') erros.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') erros.push(`${m.params.entry.text} ${m.params.entry.url ?? ''}`);
};
const cdp = (method, params = {}) => new Promise((r) => { pendentes[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const js = async (expression) => (await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
const tamanho = (width, height, mobile = false) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
const ate = async (expressao, ms = 4000) => {
  for (const fim = Date.now() + ms; Date.now() < fim; await esperar(40)) if (await js(expressao)) return true;
  return false;
};
const abrir = async (busca = '') => {
  await cdp('Page.navigate', { url: 'about:blank' });
  await cdp('Page.navigate', { url: URL_BASE + busca });
  await ate(`document.documentElement.dataset.pronto !== undefined`);
};
const tecla = async (key) => {
  const windowsVirtualKeyCode = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[key];
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode });
};
const print = async (nome) => {
  if (PRINTS) writeFileSync(join(PRINTS, `${nome}.png`), Buffer.from((await cdp('Page.captureScreenshot')).data, 'base64'));
};
const ANO = 'document.documentElement.dataset.ano';
const X = `document.querySelector('#area').scrollLeft`;
const irPara = async (ano) => {
  await js(`document.querySelector('#menu [data-ano="${ano}"]').click()`);
  const chegou = await ate(`${ANO} === '${ano}'`);
  await esperar(500);
  return chegou;
};
let falhas = 0;
const conferir = (nome, ok, detalhe = '') => { if (!ok) falhas++; console.log(`${ok ? 'ok   ' : 'FALHA'} ${nome} ${ok ? '' : detalhe}`); };

try {
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable');
  // Não herda a preferência de movimento de quem roda o teste.
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });

  for (const [nome, l, a, movel] of [['computador', 1440, 810], ['notebook', 1366, 620], ['fullhd', 1920, 950],
    ['ultralargo', 3440, 1300], ['celular', 390, 844, true], ['pequeno', 320, 568, true], ['deitado', 740, 360, true]].filter(([nome]) => PARTE.includes(nome))) {
    await tamanho(l, a, movel);
    await abrir();
    await esperar(300);
    await print(`${nome}-1-inicio`);
    conferir(`${nome}: abre no início, sem painel`, await js(`document.querySelector('#menu .ir-inicio').classList.contains('ativo') && document.querySelector('#painel').classList.contains('escondido') && ${ANO} === '2003'`));
    const inicio = await js(`(() => { const i = document.querySelector('#inicio'), topo = i.querySelector('h1').getBoundingClientRect().top;
      i.scrollTop = 1e6; const b = i.querySelector('button').getBoundingClientRect().bottom - document.querySelector('#menu').getBoundingClientRect().top; i.scrollTop = 0; return [topo, b] })()`);
    conferir(`${nome}: título e botão alcançáveis`, inicio[0] >= 0 && inicio[1] <= 0, inicio);
    await js(`document.querySelector('#comecar').click()`);
    const comecou = await ate(`!document.querySelector('#painel').classList.contains('escondido')`);
    await esperar(700);
    const titulo = await js(`document.querySelector('#inicio h1').getBoundingClientRect().right`);
    const eixo = await js(`document.querySelector('.ano-eixo').getBoundingClientRect().left`);
    conferir(`${nome}: Começar leva a 2003`, comecou && (await js(ANO)) === '2003' && titulo <= 60 && eixo >= 0, [comecou, titulo, eixo]);
    const primeiro = await js(`[...document.querySelectorAll('.nome')].find(n => n.textContent.startsWith('Cruzeiro')).textContent`);
    conferir(`${nome}: 2003 mostra os pontos exatos`, primeiro === 'Cruzeiro100', primeiro);
    const encavalado = await js(`(() => { const p = document.querySelector('#painel').getBoundingClientRect().bottom, l = document.querySelector('#linhas').getBoundingClientRect().top;
      const apertados = [...document.querySelectorAll('#menu button')].filter(b => b.offsetWidth && b.scrollWidth > b.clientWidth).map(b => b.textContent);
      return p > l + 1 || apertados.length ? [p, l, apertados.join()] : '' })()`);
    conferir(`${nome}: painel e menu sem encavalar`, encavalado === '', encavalado);
    await print(`${nome}-1b-2003`);
    conferir(`${nome}: 2019 no menu`, await irPara(2019), await js(ANO));
    const painel = await js(`document.querySelector('#painel').innerText`);
    conferir(`${nome}: painel de 2019`, /Flamengo, 90 pontos/.test(painel) && (l < 380 || /São Paulo, 60 à frente/.test(painel)), painel); // em 320 px o líder fica escondido
    await irPara(2023);
    await print(`${nome}-2-2023`);
    const cobertos = await js(`(() => { const topo = document.querySelector('#menu').getBoundingClientRect().top;
      return [...document.querySelectorAll('.evento')].filter(e => e.getBoundingClientRect().bottom > topo).map(e => e.innerText).join(' | ') })()`);
    conferir(`${nome}: textos acima do menu`, cobertos === '', cobertos);
    const sobra = await js(`(() => { const e = [...document.querySelectorAll('.evento.ativo')].at(-1).getBoundingClientRect(); return innerWidth - e.right })()`);
    conferir(`${nome}: texto do ano cabe na largura`, sobra >= 0, sobra);
    await irPara(2026);
    await print(`${nome}-3-2026`);
    await js(`document.querySelector('#menu .ir-time').click()`);
    await ate(`document.querySelector('#menu .ir-time').classList.contains('ativo')`);
    await esperar(700);
    await print(`${nome}-4-time`);
    const time = await js(`(() => { const r = document.querySelector('#time').getBoundingClientRect(); return [r.left, r.width, r.right] })()`);
    conferir(`${nome}: seção do time cabe na tela`, time[1] <= l && Math.abs(time[2] - l) < 2, time);
    conferir(`${nome}: nada rola para baixo`, await js('document.documentElement.scrollHeight <= innerHeight'));
  }

  if (PARTE.includes('comportamento')) {
  await tamanho(1440, 810);
  await abrir();
  await cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 700, y: 400, deltaX: 0, deltaY: 600 });
  conferir('roda do mouse anda para o lado', await ate(`${X} > 300`), await js(X));
  await irPara(2019);
  await tecla('ArrowRight');
  conferir('seta avança um ano', await ate(`${ANO} === '2020'`), await js(ANO));
  await tecla('ArrowLeft');
  conferir('seta volta um ano', await ate(`${ANO} === '2019'`), await js(ANO));
  await irPara(2010);
  for (let i = 0; i < 5; i++) { await tecla('ArrowRight'); await esperar(60); }
  await esperar(1500);
  conferir('5 setas rápidas andam 5 anos', (await js(ANO)) === '2015', await js(ANO));
  await irPara(2019);
  await tamanho(1000, 700);
  await esperar(400);
  conferir('redimensionar mantém o ano', (await js(ANO)) === '2019', await js(ANO));
  const alinhado = await js(`(() => { const s = document.querySelector('#linhas'); return Math.abs(s.getBoundingClientRect().height - s.getAttribute('height')) })()`);
  conferir('redimensionar ajusta as linhas', alinhado < 1.5, alinhado);

  await tamanho(1440, 810);
  await abrir('?time=sao-paulo');
  await esperar(300);
  conferir('?time= abre na seção do time', await js(`document.querySelector('#menu .ir-time').classList.contains('ativo') && document.querySelector('#clube').value === 'Sao Paulo'`));
  await js(`(() => { const s = document.querySelector('#clube'); s.value = 'Santos'; s.dispatchEvent(new Event('change')) })()`);
  conferir('trocar o time muda o link', (await js('location.search')) === '?time=santos', await js('location.search'));
  await js(`document.querySelector('#clube').focus()`);
  const antes = await js(X);
  await tecla('ArrowDown');
  await esperar(500);
  conferir('seta na lista não move a linha do tempo', (await js(X)) === antes);
  conferir('seta na lista troca o clube', (await js(`document.querySelector('#clube').value`)) !== 'Santos');
  await irPara(2026);
  await js(`document.querySelector('#area').focus()`);
  for (let i = 0; i < 2; i++) {
    await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  }
  if ((await js('document.activeElement.id')) !== 'clube') console.log('       foco em', await js('document.activeElement.id'));
  await esperar(1500);
  conferir('Tab até a lista mostra a seção inteira', await js(`document.activeElement.id === 'clube' && Math.abs(document.querySelector('#time').getBoundingClientRect().left) < 2`));
  await tamanho(500, 500);
  await abrir('?time=santos');
  await esperar(300);
  await cdp('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 250, y: 250, deltaX: 0, deltaY: 200 });
  conferir('roda desce a seção do time em janela baixa', await ate(`document.querySelector('#time').scrollTop > 50`, 1500));
  await tamanho(1440, 810);
  await abrir('?time=xyz');
  await esperar(300);
  conferir('?time= inválido abre no início', (await js(X)) === 0);
  const resumo = await js(`document.querySelector('#resumo-time').textContent`);
  conferir('resumo do Athletico-PR', /22 de 24 temporadas/.test(resumo) && /1\.216 pontos/.test(resumo) && /2º lugar \(2004\)/.test(resumo), resumo);
  const linha1 = await js(`document.querySelector('#tabela tbody tr').innerText`);
  conferir('tabela em texto', /Flamengo/.test(linha1) && /1\.514/.test(linha1), linha1);

  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await abrir();
  await js(`document.querySelector('#menu [data-ano="2015"]').click()`);
  await esperar(100);
  conferir('movimento reduzido vai direto', (await js(ANO)) === '2015', await js(ANO));
  }
  conferir(`${PARTE}: nenhum erro no console`, erros.length === 0, erros.join('\n'));

  semDados = true;
  await abrir();
  conferir('aviso quando os dados não carregam', await ate(`document.body.innerText.includes('Não foi possível carregar os dados. Recarregue a página.')`));
} catch (e) {
  falhas++;
  console.error(e);
} finally {
  await cdp('Browser.close');
  servidor.close();
  await esperar(600);
  try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5 }); } catch { /* o navegador ainda pode estar fechando */ }
}
console.log(falhas ? `${falhas} falha(s)` : `tudo certo: ${PARTE}`);
process.exit(falhas ? 1 : 0);

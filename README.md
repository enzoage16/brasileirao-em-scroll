# Quem somou mais pontos no Brasileirão desde 2003?

Uma linha do tempo interativa com **24 temporadas, 47 clubes e 9.545 jogos** do Brasileirão de pontos corridos. A página anda da esquerda para a direita, e cada clube é uma linha que sobe ou desce na soma histórica de pontos.

**[Abrir a linha do tempo](https://enzoage16.github.io/brasileirao-em-scroll/)**

![Linha do tempo avançando de 2003 a 2026](docs/linha-do-tempo.gif)

## Principais descobertas

1. **O Flamengo é quem mais somou pontos: 1.514, contra 1.483 do São Paulo.** A ultrapassagem só aconteceu em 2026.
2. **O São Paulo ficou 19 temporadas seguidas em primeiro na soma**, de 2007 a 2025. No fim, a vantagem era de 2 pontos.
3. **Liderar muito não garante título.** Em 2023, o Botafogo liderou 31 das 38 rodadas, chegou a abrir 13 pontos e terminou em 5º.
4. **E dá para ser campeão liderando pouco.** Em 2009, o Flamengo só ficou em primeiro nas duas últimas rodadas.

## Como funciona

```
CSV público ──► Python (tratamento) ──► SQLite ──► SQL (classificação) ──► dados.json ──► site (JavaScript + SVG)
```

| Etapa | Arquivo | O que faz |
|---|---|---|
| Tratamento | `pipeline.py` | Baixa a base, corrige a temporada 2020 (que terminou em fevereiro de 2021) e grava no SQLite |
| Classificação | `sql/classificacao.sql` | Transforma cada jogo em duas linhas com `UNION ALL` e monta a tabela de qualquer rodada, com os critérios de desempate |
| Contas | `docs/site/js/calculo.js` | Decide posição, pontos e textos em cada ponto da linha do tempo, sem mexer na página |
| Desenho | `docs/site/js/linha.js` | Desenha as linhas em SVG e afasta os nomes para não se sobreporem |
| Navegação | `docs/site/js/navegacao.js` | Roda do mouse, arrastar, setas do teclado e menu de anos |
| Seu time | `docs/site/js/time.js` | Mostra a trajetória do clube escolhido, com link para compartilhar (`?time=santos`) |

O site não usa framework nem biblioteca: é HTML, CSS e JavaScript puro.

## Como rodar

```bash
python -m venv .venv
.venv\Scripts\activate                # Windows  (Linux/Mac: source .venv/bin/activate)
pip install -r requirements.txt

python pipeline.py                    # baixa os dados e gera docs/site/dados.json
python -m http.server -d docs/site    # abre em http://localhost:8000
```

Testes (Node 22 ou mais novo):

```bash
pytest                    # dados: campeões e cada número citado nos textos
npm test                  # contas da linha do tempo
npm run test:navegador    # abre o site no Edge ou Chrome e confere computador, notebook e celular
```

## Cuidados com os dados

- Os pontos são os **conquistados em campo**. Punições da Justiça Desportiva não entram, então alguma posição pode diferir da tabela oficial.
- Eram 46 jogos por clube em 2003 e 2004, 42 em 2005 e 38 desde 2006.
- "Líder da rodada" considera o número da rodada, mesmo quando um jogo foi adiado.
- Atlético-MG e Chapecoense têm 37 jogos em 2016: a última partida não foi disputada, após o acidente aéreo da Chapecoense.

## O que aprendi

A primeira versão deste projeto era uma corrida de barras grandes, que descia a tela. Funcionava, mas não gostei do resultado: os dados ocupavam espaço demais e a história se perdia. Mudei para uma linha do tempo, da esquerda para a direita, e tudo ficou mais claro.

Depois percebi que quem abrisse a página sem contexto ficaria perdido. Por isso entraram a explicação no início, o painel com o campeão do ano e o menu de temporadas. Aprendi que não basta ser bonito: a pessoa precisa entender o que está vendo.

Os dados também tinham seus detalhes. A temporada de 2020 terminou em 2021, e dois clubes têm um jogo a menos em 2016. Como um número errado sobre um time chama atenção na hora, os números citados nos textos são conferidos por testes.

## Fonte dos dados

[Brasileirao_Dataset](https://github.com/adaoduque/Brasileirao_Dataset), de [adaoduque](https://github.com/adaoduque), com licença CC BY 4.0.

Veja também a [análise do fator casa no Brasileirão](https://github.com/enzoage16/dashboard-brasileirao), feita com a mesma base.

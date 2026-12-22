"""Prepara os dados da linha do tempo do Brasileirão.

Etapas:
  1. baixar   - baixa o CSV público com todas as partidas desde 2003
  2. carregar - trata os dados e grava a tabela `partidas` no SQLite
  3. gerar    - calcula as classificações com SQL e monta o dados.json do site

Uso:  python pipeline.py
"""
import csv
import json
import sqlite3
import unicodedata
import urllib.request
from datetime import date, datetime
from pathlib import Path

RAIZ = Path(__file__).parent
CSV_PARTIDAS = RAIZ / "dados" / "campeonato-brasileiro-full.csv"
BANCO = RAIZ / "dados" / "brasileirao.db"
SAIDA_JSON = RAIZ / "docs" / "site" / "dados.json"
SQL_CLASSIFICACAO = (RAIZ / "sql" / "classificacao.sql").read_text(encoding="utf-8")
CLUBES = json.loads((RAIZ / "clubes.json").read_text(encoding="utf-8"))
COR_PADRAO = "#7d847f"

# Versão fixa da base (temporadas 2003 a 2026), para o resultado ser sempre o mesmo.
# Para incluir uma temporada nova, troque o código do commit e atualize os testes.
VERSAO_BASE = "04bee11699d6ae9d002bae16f0d7dfccb0786f4a"
URL_PARTIDAS = (
    f"https://raw.githubusercontent.com/adaoduque/Brasileirao_Dataset/{VERSAO_BASE}/campeonato-brasileiro-full.csv"
)


def baixar() -> None:
    if CSV_PARTIDAS.exists():
        return
    CSV_PARTIDAS.parent.mkdir(exist_ok=True)
    # Baixa com outro nome e só depois renomeia: um download interrompido não vira um CSV pela metade.
    parcial = CSV_PARTIDAS.with_suffix(".parcial")
    urllib.request.urlretrieve(URL_PARTIDAS, parcial)
    parcial.replace(CSV_PARTIDAS)


def temporada_da_data(d: date) -> int:
    """A temporada 2020 foi adiada pela pandemia e terminou em fevereiro de 2021."""
    return 2020 if d.year == 2021 and d.month <= 3 else d.year


def carregar(arquivo_csv: Path, banco: Path) -> None:
    with open(arquivo_csv, encoding="utf-8-sig", newline="") as f:
        partidas = [
            (
                temporada_da_data(datetime.strptime(p["data"], "%d/%m/%Y").date()),
                int(p["rodata"]),  # a coluna de rodada vem com esse nome na base
                p["mandante"], p["visitante"],
                int(p["mandante_Placar"]), int(p["visitante_Placar"]),
            )
            for p in csv.DictReader(f)
        ]
    con = sqlite3.connect(banco)
    with con:
        con.execute("DROP TABLE IF EXISTS partidas")
        con.execute(
            "CREATE TABLE partidas (temporada INTEGER, rodada INTEGER, mandante TEXT, visitante TEXT,"
            " gols_mandante INTEGER, gols_visitante INTEGER)"
        )
        con.executemany("INSERT INTO partidas VALUES (?, ?, ?, ?, ?, ?)", partidas)
        con.execute("CREATE INDEX ix_temporada ON partidas (temporada, rodada)")
    con.close()


def classificacao(con: sqlite3.Connection, temporada: int, rodada: int) -> list[dict]:
    cursor = con.execute(SQL_CLASSIFICACAO, {"temporada": temporada, "rodada": rodada})
    colunas = [c[0] for c in cursor.description]
    return [dict(zip(colunas, linha)) for linha in cursor]


def criar_slug(nome: str) -> str:
    """São Paulo -> sao-paulo"""
    sem_acento = unicodedata.normalize("NFD", nome).encode("ascii", "ignore").decode()
    return sem_acento.lower().replace(" ", "-")


def pontos_por_rodada(con: sqlite3.Connection, temporada: int, clube: str) -> list[int]:
    return [
        next((l["pontos"] for l in classificacao(con, temporada, rodada) if l["clube"] == clube), 0)
        for rodada in range(1, 39)
    ]


def gerar(con: sqlite3.Connection) -> dict:
    temporadas = con.execute("SELECT temporada, MAX(rodada) FROM partidas GROUP BY temporada ORDER BY temporada").fetchall()
    clubes = {}
    for (clube,) in con.execute("SELECT DISTINCT mandante FROM partidas ORDER BY mandante"):
        info = CLUBES.get(clube, {})
        nome = info.get("nome", clube)
        clubes[clube] = {"nome": nome, "slug": criar_slug(nome), "cor": info.get("cor", COR_PADRAO),
                         "pontos": [], "acumulado": [], "posicao": []}

    for temporada, ultima_rodada in temporadas:
        tabela = {l["clube"]: (i, l["pontos"]) for i, l in enumerate(classificacao(con, temporada, ultima_rodada), 1)}
        for clube, c in clubes.items():
            posicao, pontos = tabela.get(clube, (0, 0))  # 0 = fora da Série A
            c["posicao"].append(posicao)
            c["pontos"].append(pontos)
            c["acumulado"].append(pontos + (c["acumulado"][-1] if c["acumulado"] else 0))

    return {
        "temporadas": [t for t, _ in temporadas],
        "clubes": clubes,
        "duelo2023": {
            "botafogo": pontos_por_rodada(con, 2023, "Botafogo-RJ"),
            "palmeiras": pontos_por_rodada(con, 2023, "Palmeiras"),
        },
    }


def main() -> None:
    baixar()
    carregar(CSV_PARTIDAS, BANCO)
    con = sqlite3.connect(BANCO)
    dados = gerar(con)
    con.close()
    SAIDA_JSON.parent.mkdir(parents=True, exist_ok=True)
    SAIDA_JSON.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(dados['clubes'])} clubes, {len(dados['temporadas'])} temporadas -> {SAIDA_JSON.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()

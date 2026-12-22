"""Confere o tratamento dos dados e cada número citado nos textos do site."""
import sqlite3
from datetime import date

import pytest

import pipeline
from pipeline import classificacao, gerar, temporada_da_data

CAMPEOES = [
    "Cruzeiro", "Santos", "Corinthians", "Sao Paulo", "Sao Paulo", "Sao Paulo", "Flamengo", "Fluminense",
    "Corinthians", "Fluminense", "Cruzeiro", "Cruzeiro", "Corinthians", "Palmeiras", "Corinthians", "Palmeiras",
    "Flamengo", "Flamengo", "Atletico-MG", "Palmeiras", "Palmeiras", "Botafogo-RJ", "Flamengo", "Flamengo",
]


@pytest.fixture(scope="session")
def con(tmp_path_factory):
    pipeline.baixar()
    banco = tmp_path_factory.mktemp("banco") / "teste.db"
    pipeline.carregar(pipeline.CSV_PARTIDAS, banco)
    conexao = sqlite3.connect(banco)
    yield conexao
    conexao.close()


@pytest.fixture(scope="session")
def d(con):
    return gerar(con)


def lideres(con, ano, rodadas=38):
    return [classificacao(con, ano, r)[0]["clube"] for r in range(1, rodadas + 1)]


def test_temporada_que_atravessou_o_ano():
    assert temporada_da_data(date(2021, 2, 25)) == 2020
    assert temporada_da_data(date(2021, 5, 29)) == 2021


def test_base_completa(con, d):
    assert con.execute("select count(*) from partidas").fetchone()[0] == 9545
    assert len(d["clubes"]) == 47
    assert d["temporadas"] == list(range(2003, 2027))


def test_campeoes(d):
    for i, clube in enumerate(CAMPEOES):
        assert d["clubes"][clube]["posicao"][i] == 1


def test_jogos_por_temporada(con):
    assert {l["jogos"] for l in classificacao(con, 2003, 46)} == {46}
    assert {l["jogos"] for l in classificacao(con, 2005, 42)} == {42}
    assert {l["jogos"] for l in classificacao(con, 2020, 38)} == {38}


def test_jogos_2016(con):
    jogos = {l["clube"]: l["jogos"] for l in classificacao(con, 2016, 38)}
    assert sorted(c for c, n in jogos.items() if n == 37) == ["Atletico-MG", "Chapecoense"]


def test_fora_da_serie_a_nao_soma(d):
    cap = d["clubes"]["Athletico-PR"]
    assert cap["posicao"][9] == 0 and cap["pontos"][9] == 0
    assert cap["acumulado"][9] == cap["acumulado"][8]
    assert cap["acumulado"][23] == 1216 and cap["posicao"].count(0) == 2


def test_virada_do_flamengo(d):
    fla, sao = d["clubes"]["Flamengo"]["acumulado"], d["clubes"]["Sao Paulo"]["acumulado"]
    assert (sao[22], fla[22]) == (1434, 1432)
    assert (fla[23], sao[23]) == (1514, 1483)


def test_sao_paulo_lidera_19_temporadas(d):
    lider = [max(d["clubes"], key=lambda c: d["clubes"][c]["acumulado"][i]) for i in range(24)]
    assert lider[4:23] == ["Sao Paulo"] * 19
    assert lider[1:4] == ["Santos"] * 3


def test_numeros_dos_textos(con, d):
    c = d["clubes"]
    assert c["Cruzeiro"]["pontos"][0] == 100
    l04 = lideres(con, 2004, 46)
    assert len(set(l04)) == 9 and l04[43] != "Santos" and l04[44:] == ["Santos"] * 2
    l09 = lideres(con, 2009)
    assert (l09.count("Flamengo"), l09.count("Palmeiras")) == (2, 17) and l09[36:] == ["Flamengo"] * 2
    assert c["Palmeiras"]["posicao"][6] == 5
    assert max(x["pontos"][i] for x in c.values() for i in range(3, 24)) == 90
    top4 = [sorted(c, key=lambda x: -c[x]["acumulado"][i])[:4] for i in (15, 16)]
    assert "Flamengo" not in top4[0] and "Flamengo" in top4[1]
    assert (c["Flamengo"]["pontos"][17], c["Internacional"]["pontos"][17]) == (71, 70)


def test_queda_do_botafogo_em_2023(con, d):
    assert lideres(con, 2023).count("Botafogo-RJ") == 31
    assert d["clubes"]["Botafogo-RJ"]["posicao"][20] == 5
    t = classificacao(con, 2023, 19)
    assert t[0]["clube"] == "Botafogo-RJ" and t[0]["pontos"] - t[1]["pontos"] == 13
    duelo = d["duelo2023"]
    assert len(duelo["botafogo"]) == len(duelo["palmeiras"]) == 38
    assert (duelo["botafogo"][-1], duelo["palmeiras"][-1]) == (64, 70)


def test_textos_do_site_usam_os_numeros_certos(con, d):
    """Monta as frases a partir dos dados e confere se são as que estão no site."""
    c = d["clubes"]
    textos = (pipeline.RAIZ / "docs/site/js/eventos.js").read_text(encoding="utf-8")
    milhar = lambda n: f"{n:,}".replace(",", ".")
    l09, l23, t19 = lideres(con, 2009), lideres(con, 2023), classificacao(con, 2023, 19)
    frases = [
        f"{len(classificacao(con, 2003, 46))} clubes e {classificacao(con, 2003, 46)[0]['jogos']} jogos",
        f"Os {c['Flamengo']['pontos'][16]} pontos do Flamengo",
        f"O Palmeiras liderou {l09.count('Palmeiras')} e terminou em {c['Palmeiras']['posicao'][6]}º",
        f"O Internacional fez {c['Internacional']['pontos'][17]}.",
        f"{l23.count('Botafogo-RJ')} rodadas na frente, {c['Botafogo-RJ']['posicao'][20]}º lugar",
        f"abre {t19[0]['pontos'] - t19[1]['pontos']} pontos",
        f"{milhar(c['Flamengo']['acumulado'][23])} contra {milhar(c['Sao Paulo']['acumulado'][23])}",
    ]
    for frase in frases:
        assert frase in textos


def test_nomes_e_slugs(d):
    assert d["clubes"]["Sao Paulo"]["nome"] == "São Paulo"
    assert d["clubes"]["Sao Paulo"]["slug"] == "sao-paulo"
    assert d["clubes"]["Botafogo-RJ"]["slug"] == "botafogo"
    assert len({c["slug"] for c in d["clubes"].values()}) == 47

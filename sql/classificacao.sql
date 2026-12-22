-- Classificação de uma temporada depois de uma rodada.
-- Cada jogo vira duas linhas: uma do ponto de vista do mandante, outra do visitante.
WITH jogos AS (
    SELECT mandante AS clube, gols_mandante AS feitos, gols_visitante AS sofridos
    FROM partidas
    WHERE temporada = :temporada AND rodada <= :rodada
    UNION ALL
    SELECT visitante, gols_visitante, gols_mandante
    FROM partidas
    WHERE temporada = :temporada AND rodada <= :rodada
)
SELECT
    clube,
    SUM(CASE WHEN feitos > sofridos THEN 3 WHEN feitos = sofridos THEN 1 ELSE 0 END) AS pontos,
    SUM(feitos > sofridos) AS vitorias,
    SUM(feitos - sofridos) AS saldo,
    SUM(feitos)            AS gols,
    COUNT(*)               AS jogos
FROM jogos
GROUP BY clube
ORDER BY pontos DESC, vitorias DESC, saldo DESC, gols DESC, clube;

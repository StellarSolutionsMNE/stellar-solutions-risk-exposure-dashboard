-- Rješenja. Radi u DBeaveru, po jedan iskaz. Zadaci na štoperici su u vodiču.

-- 1a. Uporedi tri računa. Filter u WHERE zadržava samo A-101.
SELECT a.account_id, COUNT(t.transaction_id) AS posted_count
FROM risk_demo.accounts AS a
LEFT JOIN risk_demo.transactions AS t ON t.account_id = a.account_id
WHERE a.account_id IN ('A-101', 'A-102', 'A-103') AND t.status = 'posted'
GROUP BY a.account_id ORDER BY a.account_id;

-- 1b. Filter desne strane pri spajanju. Očekuj 2, 0, 0.
SELECT a.account_id, COUNT(t.transaction_id) AS posted_count,
       COALESCE(SUM(t.amount_eur), 0.00) AS posted_eur
FROM risk_demo.accounts AS a
LEFT JOIN risk_demo.transactions AS t
    ON t.account_id = a.account_id AND t.status = 'posted'
WHERE a.account_id IN ('A-101', 'A-102', 'A-103')
GROUP BY a.account_id ORDER BY a.account_id;

-- 2a. Jedan red poslije ovog spajanja predstavlja transakciju i jednu oznaku.
SELECT t.transaction_id, t.amount_eur, g.tag
FROM risk_demo.transactions AS t
JOIN risk_demo.account_tags AS g ON g.account_id = t.account_id
WHERE t.account_id = 'A-101' AND t.status = 'posted'
ORDER BY t.transaction_id, g.tag;

-- 2b. Svaka od dvije transakcije ima po dva para. Zbir cijelog spoja je 200.
SELECT t.transaction_id, COUNT(*) AS matches, SUM(t.amount_eur) AS joined_eur
FROM risk_demo.transactions AS t
JOIN risk_demo.account_tags AS g ON g.account_id = t.account_id
WHERE t.account_id = 'A-101' AND t.status = 'posted'
GROUP BY t.transaction_id ORDER BY t.transaction_id;

-- 2c. Ako treba samo prisustvo oznake, EXISTS čuva svaki originalni red.
SELECT t.account_id, SUM(t.amount_eur) AS posted_eur
FROM risk_demo.transactions AS t
WHERE t.status = 'posted'
  AND EXISTS (
      SELECT 1 FROM risk_demo.account_tags AS g WHERE g.account_id = t.account_id
  )
GROUP BY t.account_id ORDER BY t.account_id;

-- 2d. Ako su potrebni i zbir i oznake, obje strane dovedi na nivo računa.
WITH totals AS (
    SELECT account_id, SUM(amount_eur) AS posted_eur
    FROM risk_demo.transactions WHERE status = 'posted' GROUP BY account_id
), tags AS (
    SELECT account_id, STRING_AGG(tag, ', ' ORDER BY tag) AS labels
    FROM risk_demo.account_tags GROUP BY account_id
)
SELECT t.account_id, t.posted_eur, g.labels
FROM totals AS t LEFT JOIN tags AS g ON g.account_id = t.account_id
ORDER BY t.account_id;

-- 3. Upit iz dashboarda sa literalima za DBeaver. U planu prati rows i loops.
EXPLAIN (ANALYZE, BUFFERS)
WITH ranked AS (
    SELECT s.*, ROW_NUMBER() OVER (
        PARTITION BY account_id ORDER BY observed_on DESC, snapshot_id DESC
    ) AS rn
    FROM risk_demo.exposure_snapshots AS s WHERE observed_on <= DATE '2026-12-06'
)
SELECT a.account_id, a.account_name, r.observed_on AS snapshot_date,
       r.risk_score, r.exposure_eur
FROM ranked AS r JOIN risk_demo.accounts AS a ON a.account_id = r.account_id
WHERE rn = 1 AND risk_score >= 70
ORDER BY risk_score DESC, a.account_id;

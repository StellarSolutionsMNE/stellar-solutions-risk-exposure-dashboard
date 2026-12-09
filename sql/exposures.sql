WITH ranked AS (
    SELECT s.*,
           ROW_NUMBER() OVER (
               PARTITION BY s.account_id
               ORDER BY s.observed_on DESC, s.snapshot_id DESC
           ) AS rn
    FROM risk_demo.exposure_snapshots AS s
    WHERE s.observed_on <= %(as_of)s
)
SELECT a.account_id, a.account_name, r.observed_on AS snapshot_date,
       r.risk_score, r.exposure_eur
FROM ranked AS r
JOIN risk_demo.accounts AS a ON a.account_id = r.account_id
WHERE r.rn = 1 AND r.risk_score >= %(min_score)s
ORDER BY r.risk_score DESC, a.account_id;

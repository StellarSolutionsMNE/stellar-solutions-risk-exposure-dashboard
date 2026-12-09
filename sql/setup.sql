-- Run this script in a dedicated local database called risk_lab.
-- The fixtures have fixed IDs so a second run on the demo data is safe.
BEGIN;
CREATE SCHEMA IF NOT EXISTS risk_demo;

CREATE TABLE IF NOT EXISTS risk_demo.accounts (
    account_id text PRIMARY KEY,
    account_name text NOT NULL
);
CREATE TABLE IF NOT EXISTS risk_demo.exposure_snapshots (
    snapshot_id integer PRIMARY KEY,
    account_id text NOT NULL REFERENCES risk_demo.accounts,
    observed_on date NOT NULL,
    risk_score smallint NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
    exposure_eur numeric(14, 2) NOT NULL CHECK (exposure_eur >= 0)
);
CREATE INDEX IF NOT EXISTS snapshot_account_date_idx
    ON risk_demo.exposure_snapshots (account_id, observed_on DESC, snapshot_id DESC);

CREATE TABLE IF NOT EXISTS risk_demo.transactions (
    transaction_id integer PRIMARY KEY,
    account_id text NOT NULL REFERENCES risk_demo.accounts,
    amount_eur numeric(14, 2) NOT NULL,
    status text NOT NULL CHECK (status IN ('posted', 'pending'))
);
CREATE TABLE IF NOT EXISTS risk_demo.account_tags (
    account_id text NOT NULL REFERENCES risk_demo.accounts,
    tag text NOT NULL,
    PRIMARY KEY (account_id, tag)
);

INSERT INTO risk_demo.accounts (account_id, account_name) VALUES
    ('A-101', 'Adriatic Cold Chain'), ('A-102', 'Boka Machinery'),
    ('A-103', 'Cedar Trade'),         ('A-104', 'Dunav Packaging'),
    ('A-105', 'Elm Energy'),          ('A-106', 'Fjord Freight'),
    ('A-107', 'Granite Supply'),      ('A-108', 'Harbor Textiles'),
    ('A-109', 'Iris Materials')
ON CONFLICT (account_id) DO NOTHING;

-- A larger snapshot_id is the later revision on the same business date.
INSERT INTO risk_demo.exposure_snapshots
    (snapshot_id, account_id, observed_on, risk_score, exposure_eur) VALUES
    (101, 'A-101', '2026-12-03', 92, 12500.00),
    (102, 'A-101', '2026-12-05', 61, 11350.00),
    (201, 'A-102', '2026-12-05', 85, 15800.00),
    (202, 'A-102', '2026-12-05', 88, 15420.50),
    (301, 'A-103', '2026-12-04', 94, 36750.25),
    (401, 'A-104', '2026-12-02', 75, 12100.10),
    (501, 'A-105', '2026-12-02', 70,  8000.00),
    (601, 'A-106', '2026-12-04', 55,  4999.99),
    (701, 'A-107', '2026-12-05', 80,  9600.00),
    (801, 'A-108', '2026-12-02', 43,  1900.00),
    (901, 'A-109', '2026-12-07', 98, 18500.00)
ON CONFLICT (snapshot_id) DO NOTHING;

INSERT INTO risk_demo.transactions (transaction_id, account_id, amount_eur, status) VALUES
    (1, 'A-101', 50.00, 'posted'), (2, 'A-101', 50.00, 'posted'),
    (3, 'A-102', 25.00, 'pending')
ON CONFLICT (transaction_id) DO NOTHING;
INSERT INTO risk_demo.account_tags (account_id, tag) VALUES
    ('A-101', 'logistics'), ('A-101', 'priority')
ON CONFLICT (account_id, tag) DO NOTHING;
COMMIT;

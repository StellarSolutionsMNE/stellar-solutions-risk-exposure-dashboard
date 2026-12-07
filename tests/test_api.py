import unittest
from unittest.mock import patch

import psycopg
from fastapi.testclient import TestClient

from risk_api.app import app


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def fetch(self, day="2026-12-06", score=70):
        return self.client.get("/risk/exposures", params={"as_of": day, "min_score": score})

    def test_order_threshold_and_latest_revision(self):
        response = self.fetch()
        self.assertEqual(response.status_code, 200, response.text)
        rows = response.json()
        self.assertEqual([r["account_id"] for r in rows],
                         ["A-103", "A-102", "A-107", "A-104", "A-105"])
        self.assertEqual(rows[1], {
            "account_id": "A-102", "account_name": "Boka Machinery",
            "snapshot_date": "2026-12-05", "risk_score": 88, "exposure_eur": "15420.50",
        })

    def test_score_drop_and_inclusive_as_of(self):
        earlier = self.fetch("2026-12-03", 90).json()
        self.assertEqual([r["account_id"] for r in earlier], ["A-101"])
        later = self.fetch(score=90).json()
        self.assertEqual([r["account_id"] for r in later], ["A-103"])

    def test_future_snapshot_and_default_threshold(self):
        def ids(day):
            rows = self.client.get("/risk/exposures", params={"as_of": day}).json()
            return [r["account_id"] for r in rows]
        self.assertNotIn("A-109", ids("2026-12-06"))
        self.assertIn("A-109", ids("2026-12-07"))
        self.assertEqual(len(ids("2026-12-06")), 8)

    def test_empty_results(self):
        for day, score in [("2026-12-06", 100), ("2026-12-01", 0)]:
            with self.subTest(day=day, score=score):
                response = self.fetch(day, score)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json(), [])

    def test_invalid_parameters(self):
        invalid = [{}, {"as_of": "2026-02-30"}, {"as_of": "bad"},
                   *[{"as_of": "2026-12-06", "min_score": s} for s in (-1, 101, "x")]]
        for params in invalid:
            with self.subTest(params=params):
                response = self.client.get("/risk/exposures", params=params)
                self.assertEqual(response.status_code, 422)

    def test_database_unavailable(self):
        with patch("risk_api.app.psycopg.connect", side_effect=psycopg.OperationalError), \
             self.assertLogs("risk_api.app", level="WARNING"):
            response = self.fetch()
        self.assertEqual(response.status_code, 503)

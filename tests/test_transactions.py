import unittest
from decimal import Decimal

from risk_api.transactions import totals_by_account


class TransactionTests(unittest.TestCase):
    def test_empty(self):
        self.assertEqual(totals_by_account([]), {})

    def test_groups_signed_amounts_exactly(self):
        rows = [
            {"account_id": " A-101 ", "amount": "0.10"},
            {"account_id": "A-101", "amount": Decimal("0.20")},
            {"account_id": "A-102", "amount": "10"},
            {"account_id": "A-102", "amount": "-1.25"},
        ]
        self.assertEqual(totals_by_account(rows), {
            "A-101": Decimal("0.30"), "A-102": Decimal("8.75"),
        })

    def test_equal_transactions_are_both_counted(self):
        rows = [{"account_id": "A-101", "amount": "50.00"}] * 2
        self.assertEqual(totals_by_account(rows), {"A-101": Decimal("100.00")})

    def test_invalid_rows_identify_the_position(self):
        bad_rows = [
            {}, {"account_id": " ", "amount": "2"},
            {"account_id": "A-101"}, None,
            *[{"account_id": "A-101", "amount": x} for x in
              (0.1, "abc", "NaN", "Infinity", "1.005", "1000000000000.00")],
        ]
        for bad_row in bad_rows:
            with self.subTest(bad_row=bad_row), self.assertRaisesRegex(ValueError, "Row 2"):
                totals_by_account([{"account_id": "A-101", "amount": "1"}, bad_row])

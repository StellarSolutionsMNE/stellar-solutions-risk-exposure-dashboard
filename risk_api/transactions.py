from collections.abc import Iterable, Mapping
from decimal import Context, Decimal, Inexact, InvalidOperation, localcontext


CENT = Decimal("0.01")
ZERO = Decimal("0.00")
MAX_AMOUNT = Decimal("999999999999.99")  # NUMERIC(14, 2) in the demo database.


def _amount_in_euros(raw: object, row: int) -> Decimal:
    if not isinstance(raw, (str, Decimal)):
        raise ValueError(f"Row {row}: amount must be text or Decimal")
    try:
        value = Decimal(raw)
        if not value.is_finite() or value.copy_abs() > MAX_AMOUNT:
            raise ValueError(f"Row {row}: amount must be finite and within range")
        return value.quantize(CENT)
    except (InvalidOperation, Inexact) as exc:
        raise ValueError(f"Row {row}: expected a valid amount in whole cents") from exc


def totals_by_account(transactions: Iterable[Mapping[str, object]]) -> dict[str, Decimal]:
    """Sum signed EUR amounts by account. Report the first invalid row."""
    totals: dict[str, Decimal] = {}
    with localcontext(Context(prec=38)) as ctx:
        ctx.traps[Inexact] = True  # Reject fractional cents instead of rounding them.
        for index, row in enumerate(transactions, start=1):
            if not isinstance(row, Mapping):
                raise ValueError(f"Row {index}: expected a mapping")
            account_id = row.get("account_id")
            if not isinstance(account_id, str) or not account_id.strip():
                raise ValueError(f"Row {index}: account_id must be a non-empty string")
            account_id = account_id.strip()
            amount = _amount_in_euros(row.get("amount"), index)
            totals[account_id] = totals.get(account_id, ZERO) + amount
    return totals

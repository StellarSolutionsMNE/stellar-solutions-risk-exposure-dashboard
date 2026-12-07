import logging
import os
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Annotated

import psycopg
from fastapi import FastAPI, HTTPException, Query
from psycopg.rows import dict_row
from pydantic import BaseModel


EXPOSURES_SQL = (Path(__file__).resolve().parents[1] / "sql" / "exposures.sql").read_text(
    encoding="utf-8"
)
app = FastAPI(title="Risk Exposure Dashboard")
logger = logging.getLogger(__name__)


class Exposure(BaseModel):
    account_id: str
    account_name: str
    snapshot_date: date
    risk_score: int
    exposure_eur: Decimal


@app.get("/risk/exposures", response_model=list[Exposure])
def get_exposures(as_of: date, min_score: Annotated[int, Query(ge=0, le=100)] = 0):
    """Return the latest snapshot per account up to and including as_of."""
    params = {"as_of": as_of, "min_score": min_score}
    try:
        with psycopg.connect(
            dbname=os.getenv("PGDATABASE", "risk_lab"),
            connect_timeout=5,
            autocommit=True,
            row_factory=dict_row,
        ) as conn:
            return conn.execute(EXPOSURES_SQL, params).fetchall()
    except psycopg.OperationalError as exc:
        logger.warning("Database connection or query interrupted", exc_info=True)
        raise HTTPException(status_code=503, detail="Database unavailable") from exc

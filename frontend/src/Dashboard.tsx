import { useEffect, useState } from "react";

export type Exposure = {
  account_id: string;
  account_name: string;
  snapshot_date: string;
  risk_score: number;
  exposure_eur: string;
};

type Result =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; rows: Exposure[] };

const pageSize = 4;
const euroIntegers = new Intl.NumberFormat("en-IE");

function euroText(value: string): string {
  const [whole, cents = ""] = value.split(".");
  return euroIntegers.format(BigInt(whole)) + "." + cents.padEnd(2, "0");
}

function Results({ query }: { query: string }) {
  const [result, setResult] = useState<Result>({ kind: "loading" });
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      try {
        const response = await fetch("/risk/exposures?" + query, { signal });
        if (!response.ok) throw new Error("HTTP " + response.status);
        const rows: Exposure[] = await response.json();
        if (!signal.aborted) setResult({ kind: "ready", rows });
      } catch (error) {
        if (!signal.aborted) {
          const message = error instanceof Error ? error.message : "Request failed";
          setResult({ kind: "error", message });
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [query, attempt]);

  if (result.kind === "loading") return <p className="notice" role="status">Loading exposures…</p>;
  if (result.kind === "error") {
    return (
      <div className="notice" role="alert">
        <strong>Could not load exposures.</strong>
        <p>{result.message}. Check the API connection and try again.</p>
        <button onClick={() => { setResult({ kind: "loading" }); setAttempt(attempt + 1); }}>Retry</button>
      </div>
    );
  }
  if (result.rows.length === 0) {
    return <p className="notice" role="status">No accounts match this date and score. Try a lower score or a later date.</p>;
  }

  const start = (page - 1) * pageSize;
  const visible = result.rows.slice(start, start + pageSize);
  const pages = Math.ceil(result.rows.length / pageSize);
  const range = visible.length === 1 ? String(start + 1) : (start + 1) + "–" + (start + visible.length);
  const unit = result.rows.length === 1 ? "account" : "accounts";
  return (
    <section className="results" aria-label="Exposure results">
      <div className="table-scroll" role="region" aria-label="Account table" tabIndex={0}>
        <table>
          <caption className="sr-only">Latest exposure for each matching account</caption>
          <thead><tr>
            <th scope="col">Account</th><th scope="col">Snapshot date</th>
            <th scope="col">Risk score</th><th scope="col" className="money">Exposure (EUR)</th>
          </tr></thead>
          <tbody>{visible.map(row => (
            <tr key={row.account_id}>
              <th scope="row"><span>{row.account_name}</span><small>{row.account_id}</small></th>
              <td><time dateTime={row.snapshot_date}>{row.snapshot_date}</time></td>
              <td><div className="score"><span>{row.risk_score}</span>
                <i aria-hidden="true"><b style={{ width: row.risk_score + "%" }} /></i>
              </div></td>
              <td className="money">{euroText(row.exposure_eur)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <nav aria-label="Account pages">
        <span aria-live="polite">{range} of {result.rows.length} {unit}</span>
        <div><button disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</button>
        <button disabled={page === pages} onClick={() => setPage(p => p + 1)}>Next</button></div>
      </nav>
    </section>
  );
}

export function Dashboard() {
  const [asOf, setAsOf] = useState("2026-12-06");
  const [score, setScore] = useState("70");
  const validScore = /^\d{1,3}$/.test(score) && Number(score) <= 100;
  const query = new URLSearchParams({ as_of: asOf, min_score: score }).toString();
  return (
    <main>
      <header>
        <h1>Risk Exposure Dashboard</h1>
        <p>Account exposures in EUR, using each account’s latest snapshot on or before the selected date.</p>
      </header>
      <fieldset>
        <legend className="sr-only">Exposure filters</legend>
        <label>As of<input type="date" value={asOf} required onChange={e => setAsOf(e.target.value)} /></label>
        <label>Minimum risk score<input type="number" min="0" max="100" step="1" value={score}
          aria-invalid={!validScore} onChange={e => setScore(e.target.value)} /></label>
      </fieldset>
      {!asOf ? <p className="notice" role="status">Choose an as-of date.</p> :
       !validScore ? <p className="notice" role="status">Enter a whole score from 0 to 100.</p> :
       <Results key={query} query={query} />}
    </main>
  );
}

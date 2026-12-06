import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Dashboard, type Exposure } from "./Dashboard";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function row(id: string, name: string): Exposure {
  return { account_id: id, account_name: name, snapshot_date: "2026-12-05",
    risk_score: 90, exposure_eur: "15420.50" };
}
function response(rows: Exposure[]): Response {
  return new Response(JSON.stringify(rows), { headers: { "Content-Type": "application/json" } });
}
function pending<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function changeScore(score: string) {
  fireEvent.change(screen.getByRole("spinbutton", { name: "Minimum risk score" }), {
    target: { value: score },
  });
}

it("keeps the newest result when older requests finish after two score changes", async () => {
  const first = pending<Response>(), second = pending<Response>(), third = pending<Response>();
  // The mock deliberately ignores abort and completes the old requests anyway.
  const fetcher = vi.fn<typeof fetch>()
    .mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise).mockReturnValueOnce(third.promise);
  vi.stubGlobal("fetch", fetcher);
  render(<Dashboard />);
  expect(screen.getByText("Loading exposures…")).toBeTruthy();
  changeScore("80");
  changeScore("90");
  const calls = fetcher.mock.calls;
  expect(calls.map(([url]) => String(url))).toEqual(["70", "80", "90"].map(
    s => "/risk/exposures?as_of=2026-12-06&min_score=" + s
  ));
  expect(calls.map(([, init]) => init?.signal?.aborted)).toEqual([true, true, false]);
  await act(async () => third.resolve(response([row("A-103", "Newest account")])));
  expect(screen.getByText("Newest account")).toBeTruthy();
  await act(async () => second.resolve(response([row("A-102", "Stale account")])));
  await act(async () => first.reject(new Error("Late failure")));
  expect(screen.getByText("Newest account")).toBeTruthy();
  expect(screen.queryByText("Stale account")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("paginates locally and resets to page one when the filter changes", async () => {
  const rows = Array.from({ length: 5 }, (_, i) => row("A-" + i, "Account " + i));
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => response(rows));
  vi.stubGlobal("fetch", fetcher);
  render(<Dashboard />);
  await screen.findByText("Account 0");
  expect(screen.getAllByText("15,420.50")).toHaveLength(4);
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByText("5 of 5 accounts")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Next" }) as HTMLButtonElement).disabled).toBe(true);
  expect(fetcher).toHaveBeenCalledTimes(1);
  changeScore("80");
  await screen.findByText("Account 0");
  expect(screen.getByText("1–4 of 5 accounts")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement).disabled).toBe(true);
});

it("shows an HTTP error and retries into an empty result", async () => {
  const fetcher = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(response([]));
  vi.stubGlobal("fetch", fetcher);
  render(<Dashboard />);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByText(/No accounts match/);
  expect(screen.queryByRole("table")).toBeNull();
});

it("sends a changed date and holds requests while a filter is invalid", async () => {
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => response([]));
  vi.stubGlobal("fetch", fetcher);
  render(<Dashboard />);
  await screen.findByText(/No accounts match/);
  changeScore("101");
  expect(screen.getByText(/whole score/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("As of"), { target: { value: "2026-12-03" } });
  expect(fetcher).toHaveBeenCalledTimes(1);
  changeScore("90");
  await screen.findByText(/No accounts match/);
  expect(fetcher.mock.calls[1][0]).toBe("/risk/exposures?as_of=2026-12-03&min_score=90");
});

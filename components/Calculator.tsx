"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AddressForm } from "@/components/AddressForm";
import { BonusTable } from "@/components/BonusTable";
import { Hero, TopBar } from "@/components/Hero";
import { KeyFacts } from "@/components/KeyFacts";
import { QuickEstimate } from "@/components/QuickEstimate";
import { RecentWallets } from "@/components/RecentWallets";
import { LearnModal } from "@/components/LearnModal";
import { LoanDetailModal } from "@/components/LoanDetailModal";
import { Notice } from "@/components/Notice";
import { type LoanView, ResultsView } from "@/components/ResultsView";
import { analyze, summarize } from "@/lib/analysis";
import type { Market, MarketsResponse, PositionsResponse } from "@/lib/data/types";
import { type Draft, draftToUserMarket, exampleDraft, fromWallet } from "@/lib/draft";
import { healthFactor } from "@/lib/engine/liquidation";
import { clockTime, shortAddress } from "@/lib/format";
import { userMarketToPosition } from "@/lib/position";
import { type QuickInput, quickDraftCopy } from "@/lib/quick";
import { type RecentWallet, readRecent, removeRecent, saveRecent } from "@/lib/recent";

/*
 * Routes live in the URL hash so they can be shared and the back button closes windows:
 *   #learn                  the Learn walkthrough over the landing page
 *   #0x…                    results for a wallet
 *   #0x…/learn, #0x…/<key>  the Learn walkthrough, or one loan's walkthrough, over those results
 *   #mine, #mine/<key>      the same for numbers typed in by hand
 */
interface Route {
  base: "landing" | "wallet" | "mine";
  address?: string;
  modal?: "learn" | { loan: string };
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

function parse(hash: string): Route {
  const [a = "", b = ""] = hash.replace(/^#/, "").split("/");
  const modal = b === "learn" ? "learn" : b ? { loan: decodeURIComponent(b) } : undefined;
  if (a === "learn") return { base: "landing", modal: "learn" };
  if (a === "mine") return { base: "mine", modal };
  if (ADDRESS.test(a)) return { base: "wallet", address: a, modal };
  return { base: "landing" };
}

const baseHash = (r: Route) => (r.base === "wallet" ? `#${r.address}` : r.base === "mine" ? "#mine" : "");

const TRY_AGAIN = "We couldn't reach Neverland's markets right now. Try again in a minute.";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof body.error === "string" ? body.error : TRY_AGAIN);
  return body as T;
}

type Wallet =
  | { address: string; status: "loading" }
  | { address: string; status: "error"; message: string }
  | {
      address: string;
      status: "ready";
      drafts: Draft[];
      original: Draft[];
      failed: string[];
      lendingOnly: string[];
      /** When the chain was last read, for the "Checked at" line. */
      checkedAt: number;
      /** Reading again in place: the results stay up, dimmed. */
      refreshing: boolean;
      refreshFailed: boolean;
    };

export function Calculator() {
  const [route, setRoute] = useState<Route>({ base: "landing" });
  const [markets, setMarkets] = useState<Market[] | null>(null);
  const [marketsError, setMarketsError] = useState(false);
  const [mode, setMode] = useState<"live" | "mock" | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [mine, setMine] = useState<Draft[]>([]);
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const [recent, setRecent] = useState<RecentWallet[]>([]);

  // Read on the client only: storage doesn't exist during the server render.
  useEffect(() => setRecent(readRecent()), []);
  const resultsRef = useRef<HTMLDivElement>(null);
  const request = useRef(0);

  /* ---------- Routing ---------- */

  useEffect(() => {
    const sync = () => setRoute(parse(window.location.hash));
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  /**
   * Opening a window marks its history entry, so closing it can step back to the page it was
   * opened from. A window reached any other way (a shared link, typing the URL) closes by
   * replacing its entry with the page underneath.
   */
  const go = (hash: string, opensModal = false) => {
    if (window.location.hash === hash || (!hash && !window.location.hash)) return;
    history.pushState({ openedHere: opensModal }, "", hash || window.location.pathname);
    setRoute(parse(hash));
  };

  const closeModal = () => {
    if ((history.state as { openedHere?: boolean } | null)?.openedHere) {
      history.back();
    } else {
      const h = baseHash(route);
      history.replaceState(null, "", h || window.location.pathname);
      setRoute(parse(h));
    }
  };

  /** Swap the open window for another one in place, so closing still lands on the page underneath. */
  const swapModal = (hash: string) => {
    history.replaceState(history.state, "", hash);
    setRoute(parse(hash));
  };

  const scrollToResults = () =>
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));

  /* ---------- Data ---------- */

  const loadMarkets = useCallback(async () => {
    setMarketsError(false);
    try {
      const r = await getJson<MarketsResponse>("/api/markets");
      setMarkets(r.markets);
      setMode(r.mode);
      return r.markets;
    } catch {
      setMarketsError(true);
      return null;
    }
  }, []);

  useEffect(() => {
    loadMarkets();
  }, [loadMarkets]);

  const loadWallet = useCallback(
    async (address: string, again = false) => {
      const id = ++request.current;
      if (again) setWallet((w) => (w?.status === "ready" ? { ...w, refreshing: true, refreshFailed: false } : w));
      else setWallet({ address, status: "loading" });
      try {
        const ms = markets ?? (await loadMarkets());
        if (!ms) throw new Error(TRY_AGAIN);
        // A short minimum, as in Wisdom of the Wind, so the loading state never just flickers.
        const [r] = await Promise.all([
          getJson<PositionsResponse>(`/api/positions?address=${encodeURIComponent(address)}`),
          new Promise((done) => setTimeout(done, 600)),
        ]);
        if (id !== request.current) return;
        // Only loans get a card: lending alone can't be liquidated.
        const drafts: Draft[] = [];
        const lendingOnly: string[] = [];
        for (const u of r.positions) {
          const m = ms.find((x) => x.id === u.marketId);
          if (!m) continue;
          const d = fromWallet(u, m);
          if (d.borrows.length) drafts.push(d);
          else if (d.collateral.length || d.idle.length) lendingOnly.push(m.name);
        }
        setWallet((w) => {
          // Checking again keeps any loan the person has edited; everything else takes the fresh numbers.
          const edited = again && w?.status === "ready" ? w.drafts.filter((d) => d.edited) : [];
          const merged = drafts.map((d) => edited.find((e) => e.key === d.key) ?? d);
          return {
            address,
            status: "ready",
            drafts: merged,
            original: drafts,
            failed: r.failedMarkets,
            lendingOnly,
            checkedAt: Date.now(),
            refreshing: false,
            refreshFailed: false,
          };
        });
        // Remember it on this device, with the lowest health factor across its loans.
        const hfs = drafts.flatMap((d) => {
          const m = ms.find((x) => x.id === d.marketId);
          const hf = m ? healthFactor(userMarketToPosition(draftToUserMarket(d), m)) : Infinity;
          return Number.isFinite(hf) ? [hf] : [];
        });
        setRecent(saveRecent({ address, hf: hfs.length ? Math.min(...hfs) : null, at: Date.now() }));
        if (!again) scrollToResults();
      } catch (e) {
        if (id !== request.current) return;
        if (again) setWallet((w) => (w?.status === "ready" ? { ...w, refreshing: false, refreshFailed: true } : w));
        else setWallet({ address, status: "error", message: e instanceof Error ? e.message : TRY_AGAIN });
      }
    },
    [markets, loadMarkets],
  );

  // Load whichever wallet the URL names.
  useEffect(() => {
    if (route.base === "wallet" && route.address && route.address.toLowerCase() !== wallet?.address.toLowerCase()) {
      loadWallet(route.address);
    }
  }, [route, wallet, loadWallet]);

  /* ---------- Views of the loans ---------- */

  const toView = useCallback(
    (d: Draft): LoanView | null => {
      const market = markets?.find((m) => m.id === d.marketId);
      if (!market) return null;
      const pos = userMarketToPosition(draftToUserMarket(d), market);
      return { draft: d, market, pos, a: analyze(pos) };
    },
    [markets],
  );

  const walletLoans = useMemo(
    () => (wallet?.status === "ready" ? wallet.drafts.map(toView).filter((v): v is LoanView => !!v) : []),
    [wallet, toView],
  );
  const mineLoans = useMemo(() => mine.map(toView).filter((v): v is LoanView => !!v), [mine, toView]);
  const loans = route.base === "wallet" ? walletLoans : route.base === "mine" ? mineLoans : [];
  const summary = useMemo(() => summarize(loans.map((l) => l.a)), [loans]);

  const updateDraft = (next: Draft) => {
    if (route.base === "wallet") {
      setWallet((w) => (w?.status === "ready" ? { ...w, drafts: w.drafts.map((d) => (d.key === next.key ? next : d)) } : w));
    } else {
      setMine((all) => all.map((d) => (d.key === next.key ? next : d)));
    }
  };

  const resetDraft = (key: string) =>
    setWallet((w) =>
      w?.status === "ready" ? { ...w, drafts: w.drafts.map((d) => (d.key === key ? (w.original.find((o) => o.key === key) ?? d) : d)) } : w,
    );

  /** Numbers typed in by hand: start with an example and open it on its number boxes. */
  function addOwnNumbers() {
    if (!markets) return;
    const used = new Set(mine.map((d) => d.marketId));
    const market = markets.find((m) => !used.has(m.id)) ?? markets[0];
    const d = exampleDraft(market);
    setMine((all) => [...all, d]);
    setFreshKey(d.key);
    // Put the "your own numbers" page underneath, so closing the window lands there.
    if (route.base !== "mine") history.pushState({ openedHere: false }, "", "#mine");
    go(`#mine/${encodeURIComponent(d.key)}`, true);
  }

  /** The landing page's quick estimate, opened as a full walkthrough of its own. */
  function openQuick(q: QuickInput) {
    const market = markets?.find((m) => m.id === "main") ?? markets?.[0];
    if (!market) return;
    const d = quickDraftCopy(market, q);
    setMine((all) => [...all, d]);
    history.pushState({ openedHere: false }, "", "#mine");
    go(`#mine/${encodeURIComponent(d.key)}`, true);
  }

  const openLoan = (key: string) => go(`${baseHash(route)}/${encodeURIComponent(key)}`, true);
  const openLearn = () => go(route.base === "landing" ? "#learn" : `${baseHash(route)}/learn`, true);

  const activeLoan = route.modal && route.modal !== "learn" ? loans.find((l) => l.draft.key === (route.modal as { loan: string }).loan) : undefined;
  // The loan after this one, in the same riskiest-first order as the cards. Only loans with a loan count.
  const ordered = [...loans].filter((l) => l.a.debtUsd > 0).sort((x, y) => x.a.hf - y.a.hf);
  const activeIndex = activeLoan ? ordered.findIndex((l) => l.draft.key === activeLoan.draft.key) : -1;
  const nextLoan = activeIndex >= 0 && activeIndex < ordered.length - 1 ? ordered[activeIndex + 1] : undefined;

  /* ---------- Page ---------- */

  return (
    <>
      {route.base === "landing" ? (
        <>
          <section className="pt-20 sm:pt-28">
            <Hero />
            <div className="mx-auto mt-10 max-w-2xl">
              <AddressForm initial="" busy={wallet?.status === "loading"} onSubmit={(addr) => go(`#${addr}`)} />
              <RecentWallets wallets={recent} onPick={(addr) => go(`#${addr}`)} onRemove={(addr) => setRecent(removeRecent(addr))} />
              {marketsError && <MarketsError onRetry={loadMarkets} />}
            </div>
          </section>

          <div className="rise mx-auto mt-14 max-w-3xl space-y-8" style={{ "--d": "360ms" } as React.CSSProperties}>
            {markets ? (
              <QuickEstimate market={markets.find((m) => m.id === "main") ?? markets[0]} onOpen={openQuick} />
            ) : (
              !marketsError && <div className="panel skeleton h-64" aria-hidden />
            )}
            <KeyFacts markets={markets} onLearn={openLearn} />
            {markets && <BonusTable markets={markets} />}
          </div>
        </>
      ) : (
        <TopBar
          onHome={() => go("")}
          actions={
            <button type="button" className="btn-ghost h-9 shrink-0 whitespace-nowrap px-3 text-sm sm:h-11 sm:px-4" onClick={openLearn}>
              Liquidation basics
            </button>
          }
        >
          <AddressForm
            key={route.address ?? route.base}
            compact
            initial={route.base === "wallet" ? (route.address ?? "") : ""}
            busy={wallet?.status === "loading"}
            onSubmit={(addr) => go(`#${addr}`)}
          />
        </TopBar>
      )}

      <div ref={resultsRef} className={`mx-auto max-w-3xl scroll-mt-6 ${route.base === "landing" ? "" : "mt-8"}`}>
        {route.base === "wallet" && wallet?.status === "loading" && <LoadingResults />}

        {route.base === "wallet" && wallet?.status === "error" && (
          <div className="panel p-8 text-center">
            <p className="text-sm text-ink-secondary">{wallet.message}</p>
            <button type="button" className="btn-ghost mt-4" onClick={() => loadWallet(wallet.address)}>
              Try again
            </button>
          </div>
        )}

        {route.base === "wallet" && wallet?.status === "ready" && (
          <ResultsView
            title={shortAddress(wallet.address)}
            subtitle={
              wallet.refreshing ? "Checking…" : wallet.refreshFailed ? "Couldn't check again just now" : `Checked at ${clockTime(wallet.checkedAt)}`
            }
            busy={wallet.refreshing}
            actions={
              <button type="button" className="btn-ghost" onClick={() => loadWallet(wallet.address, true)} disabled={wallet.refreshing}>
                <span className={wallet.refreshing ? "animate-spin" : ""} aria-hidden>
                  ↻
                </span>
                Refresh
              </button>
            }
            loans={walletLoans}
            summary={summary}
            onOpen={openLoan}
            notes={
              <>
                {mode === "mock" && <Notice>Sample data, not read from the chain.</Notice>}
                {wallet.failed.length > 0 && (
                  <Notice>
                    We couldn&apos;t read {wallet.failed.map((id) => markets?.find((m) => m.id === id)?.name ?? id).join(", ")} just now, so it
                    isn&apos;t shown. Try again in a minute.
                  </Notice>
                )}
                {walletLoans.length === 0 && (
                  <div className="panel p-8 text-center">
                    <p className="text-lg font-semibold">
                      {wallet.lendingOnly.length ? "Nothing here can be liquidated" : "This wallet has no loans on Neverland"}
                    </p>
                    <p className="mt-2 text-sm text-ink-secondary">
                      {wallet.lendingOnly.length
                        ? "This wallet only lends, and liquidation only ever happens to loans."
                        : "You can still see how liquidation works, or try it with your own numbers."}
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                      <button type="button" className="btn-primary" onClick={openLearn}>
                        Liquidation basics
                      </button>
                      <button type="button" className="btn-ghost h-12" onClick={addOwnNumbers}>
                        Try your own numbers
                      </button>
                    </div>
                  </div>
                )}
                {walletLoans.length > 0 && wallet.lendingOnly.length > 0 && (
                  <p className="px-1 text-sm text-ink-secondary">
                    You also lend in {wallet.lendingOnly.join(", ")} with no loan there, so nothing in{" "}
                    {wallet.lendingOnly.length === 1 ? "that market" : "those markets"} can be liquidated.
                  </p>
                )}
              </>
            }
          />
        )}

        {route.base === "mine" && (
          <ResultsView
            title="Your own numbers"
            subtitle={mode === "mock" ? "Prices and rates are sample data." : "Using today's prices and rates."}
            loans={mineLoans}
            summary={summary}
            onOpen={openLoan}
            actions={
              <>
                <button type="button" className="btn-ghost" onClick={addOwnNumbers} disabled={!markets}>
                  Add another loan
                </button>
                {mine.length > 0 && (
                  <button type="button" className="btn-ghost" onClick={() => setMine([])}>
                    Clear
                  </button>
                )}
              </>
            }
            notes={
              mineLoans.length === 0 && (
                <div className="panel p-8 text-center">
                  <p className="text-lg font-semibold">No loans yet</p>
                  <button type="button" className="btn-primary mt-5" onClick={addOwnNumbers} disabled={!markets}>
                    Add a loan
                  </button>
                </div>
              )
            }
          />
        )}
      </div>

      {route.modal === "learn" && (
        <LearnModal
          onClose={closeModal}
          doneLabel={route.base === "landing" ? "Check my wallet" : "Back to my results"}
          onDone={() => {
            closeModal();
            if (route.base === "landing") setTimeout(() => document.getElementById("address")?.focus(), 50);
          }}
        />
      )}

      {activeLoan && markets && (
        <LoanDetailModal
          key={activeLoan.draft.key}
          loan={activeLoan}
          markets={markets}
          startEditing={freshKey === activeLoan.draft.key}
          onChange={(d) => {
            setFreshKey(null);
            updateDraft(d);
          }}
          onReset={route.base === "wallet" ? () => resetDraft(activeLoan.draft.key) : undefined}
          next={
            nextLoan
              ? {
                  name: nextLoan.market.name,
                  open: () => {
                    setFreshKey(null);
                    swapModal(`${baseHash(route)}/${encodeURIComponent(nextLoan.draft.key)}`);
                  },
                }
              : undefined
          }
          onClose={() => {
            setFreshKey(null);
            closeModal();
          }}
        />
      )}
    </>
  );
}

function MarketsError({ onRetry }: { onRetry: () => void }) {
  return (
    <Notice
      className="mt-3"
      action={
        <button type="button" className="btn-ghost h-9" onClick={onRetry}>
          Try again
        </button>
      }
    >
      {TRY_AGAIN}
    </Notice>
  );
}

function LoadingResults() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Reading your loans">
      <div className="panel p-5 sm:p-6">
        <div className="skeleton h-3 w-28" />
        <div className="skeleton mt-3 h-8 w-4/5" />
        <div className="skeleton mt-3 h-4 w-2/3" />
      </div>
      <div className="panel p-5 sm:p-6">
        <div className="skeleton h-5 w-40" />
        <div className="skeleton mt-5 h-10" />
        <div className="skeleton mt-4 h-16" />
      </div>
    </div>
  );
}

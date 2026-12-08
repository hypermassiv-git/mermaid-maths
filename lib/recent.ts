/**
 * Wallets checked recently on this device, with the health factor seen last time. Kept in this
 * browser only, never sent anywhere. Reads and writes never throw: storage can be blocked.
 */
export interface RecentWallet {
  address: string;
  /** The lowest health factor across the wallet's loans, or null when it had none. */
  hf: number | null;
  /** When it was last checked, in milliseconds since 1970. */
  at: number;
}

export const RECENT_KEY = "liquidation-calc:recent";
export const MAX_RECENT = 3;

type Store = Pick<Storage, "getItem" | "setItem">;

function storage(): Store | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isRecent(v: unknown): v is RecentWallet {
  const r = v as RecentWallet;
  return (
    !!r &&
    typeof r.address === "string" &&
    /^0x[0-9a-fA-F]{40}$/.test(r.address) &&
    (r.hf === null || Number.isFinite(r.hf)) &&
    Number.isFinite(r.at)
  );
}

export function readRecent(store: Store | null = storage()): RecentWallet[] {
  try {
    const parsed = JSON.parse(store?.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isRecent).slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

function write(list: RecentWallet[], store: Store | null): RecentWallet[] {
  try {
    store?.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // Private windows can block storage. Remembering wallets is only a convenience.
  }
  return list;
}

/** Puts a wallet first, replacing any earlier entry for it whatever the letter case. */
export function saveRecent(entry: RecentWallet, store: Store | null = storage()): RecentWallet[] {
  const rest = readRecent(store).filter((r) => r.address.toLowerCase() !== entry.address.toLowerCase());
  return write([entry, ...rest].slice(0, MAX_RECENT), store);
}

export function removeRecent(address: string, store: Store | null = storage()): RecentWallet[] {
  return write(readRecent(store).filter((r) => r.address.toLowerCase() !== address.toLowerCase()), store);
}

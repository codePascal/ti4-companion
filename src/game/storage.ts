import { EDITIONS } from '../data/editions';
import { emptyHistory, HISTORY_LIMIT, type History, type HistoryEntry } from './history';
import type { LogEntry } from './log';
import type { GameState, Phase } from './types';

/**
 * Save format version. 1 = game state only; 2 = game state plus undo/redo history;
 * 3 = also the log; 4 = also Twilight's Fall (edition, tyrant and benediction phase).
 * Older saves still load, with an empty history (1) and an empty log (1 and 2).
 */
const VERSION = 4;
export const STORAGE_KEY = 'ti4-companion:game';

const PHASES: Phase[] = ['strategy', 'action', 'status', 'agenda', 'benediction'];

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStore(): KeyValueStore | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    // Access can throw, e.g. when storage is disabled by the browser.
    return undefined;
  }
}

function looksLikeGame(value: unknown): value is GameState {
  const g = value as GameState;
  return (
    !!g &&
    typeof g === 'object' &&
    g.edition in EDITIONS &&
    typeof g.round === 'number' &&
    PHASES.includes(g.phase) &&
    Array.isArray(g.players) &&
    g.players.length >= 3 &&
    g.players.some((p) => p.id === g.speakerId) &&
    Array.isArray(g.picks) &&
    Array.isArray(g.used) &&
    Array.isArray(g.passed) &&
    Array.isArray(g.checklist) &&
    typeof g.tradeGoods === 'object'
  );
}

function looksLikeEntries(value: unknown): value is HistoryEntry[] {
  return Array.isArray(value) && value.every((e) => e && typeof e.label === 'string' && looksLikeGame(e.state));
}

function looksLikeLog(value: unknown): value is LogEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (e) =>
        e &&
        typeof e.at === 'number' &&
        // Also rejects numbers outside the range of dates, which cannot be shown.
        !Number.isNaN(new Date(e.at).getTime()) &&
        typeof e.round === 'number' &&
        PHASES.includes(e.phase) &&
        typeof e.text === 'string',
    )
  );
}

/** Saved game with its history and log, or an empty history when there is none or it cannot be read. */
export function loadSession(store: KeyValueStore | undefined = defaultStore()): History {
  try {
    const raw = store?.getItem(STORAGE_KEY);
    if (!raw) return emptyHistory();
    const saved = JSON.parse(raw) as {
      version?: number;
      state?: unknown;
      past?: unknown;
      future?: unknown;
      log?: unknown;
    };
    if (![1, 2, 3, VERSION].includes(saved.version ?? 0) || !looksLikeGame(saved.state)) return emptyHistory();
    // Damaged parts must not cost the game itself: drop only the history or only the log.
    const log = looksLikeLog(saved.log) ? saved.log : [];
    if (looksLikeEntries(saved.past) && looksLikeEntries(saved.future)) {
      return { past: saved.past.slice(-HISTORY_LIMIT), present: saved.state, future: saved.future, log };
    }
    return { ...emptyHistory(saved.state), log };
  } catch {
    return emptyHistory();
  }
}

/** Saves the game with its history and log, or removes the save when there is no game. Storage errors are ignored. */
export function saveSession(history: History, store: KeyValueStore | undefined = defaultStore()): void {
  try {
    if (!history.present) {
      store?.removeItem(STORAGE_KEY);
      return;
    }
    const { present: state, past, future, log } = history;
    const full = { version: VERSION, state, past, future, log };
    const withoutHistory = { ...full, past: [], future: [] };
    // When out of space, give up the undo history first (by far the largest part), then the log.
    for (const record of [full, withoutHistory, { ...withoutHistory, log: [] }]) {
      try {
        store?.setItem(STORAGE_KEY, JSON.stringify(record));
        return;
      } catch {
        // Try again with less.
      }
    }
  } catch {
    // Storage disabled: the game keeps running, just unsaved.
  }
}

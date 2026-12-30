import { EDITIONS } from '../data/editions';
import { type Clock, newClock } from './clock';
import { emptyHistory, HISTORY_LIMIT, type History, type HistoryEntry } from './history';
import type { LogEntry } from './log';
import type { GameState, Phase } from './types';

/**
 * Save format version. 1 = game state only; 2 = game state plus undo/redo history;
 * 3 = also the log; 4 = also Twilight's Fall (edition, tyrant and benediction phase) and the clock.
 * Older saves still load, with an empty history (1), an empty log (1 and 2) and all times at zero (1 to 3).
 */
const VERSION = 4;
export const STORAGE_KEY = 'ti4-companion:game';
/** When the app was last active. Kept apart, so that the whole game is not rewritten each time. */
export const LAST_ACTIVE_KEY = 'ti4-companion:last-active';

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
        looksLikeTime(e.at) &&
        typeof e.round === 'number' &&
        PHASES.includes(e.phase) &&
        typeof e.text === 'string',
    )
  );
}

/** Whether this is a point in time that can be shown as a date. */
const looksLikeTime = (value: unknown): value is number => typeof value === 'number' && !Number.isNaN(new Date(value).getTime());

const looksLikeDuration = (value: unknown) => Number.isFinite(value) && (value as number) >= 0;

function looksLikeClock(value: unknown): value is Clock {
  const c = value as Clock;
  return (
    !!c?.times?.players &&
    typeof c.times.players === 'object' &&
    Object.values(c.times.players).every((p) => p && looksLikeDuration(p.strategy) && looksLikeDuration(p.action)) &&
    [c.times.status, c.times.agenda, c.times.benediction, c.times.other].every(looksLikeDuration) &&
    (c.since === null || looksLikeTime(c.since))
  );
}

/**
 * Saved game with its history, log and clock, or an empty history when there is none or it cannot be read.
 * Without a usable clock, the times start at zero and count from `now`.
 */
export function loadSession(store: KeyValueStore | undefined = defaultStore(), now = Date.now()): History {
  try {
    const raw = store?.getItem(STORAGE_KEY);
    if (!raw) return emptyHistory();
    const saved = JSON.parse(raw) as {
      version?: number;
      state?: unknown;
      past?: unknown;
      future?: unknown;
      log?: unknown;
      clock?: unknown;
    };
    if (![1, 2, 3, VERSION].includes(saved.version ?? 0) || !looksLikeGame(saved.state)) return emptyHistory();
    // Damaged parts must not cost the game itself: drop only the history, the log or the times.
    const log = looksLikeLog(saved.log) ? saved.log : [];
    const clock = looksLikeClock(saved.clock) ? saved.clock : newClock(now);
    if (looksLikeEntries(saved.past) && looksLikeEntries(saved.future)) {
      return { past: saved.past.slice(-HISTORY_LIMIT), present: saved.state, future: saved.future, log, clock };
    }
    return { ...emptyHistory(saved.state), log, clock };
  } catch {
    return emptyHistory();
  }
}

/** Saves the game with its history, log and clock, or removes the save when there is no game. Storage errors are ignored. */
export function saveSession(history: History, store: KeyValueStore | undefined = defaultStore()): void {
  try {
    if (!history.present) {
      store?.removeItem(STORAGE_KEY);
      store?.removeItem(LAST_ACTIVE_KEY);
      return;
    }
    const { present: state, past, future, log, clock } = history;
    const full = { version: VERSION, state, past, future, log, clock };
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

/** When the app was last active, or null when that is not known. */
export function loadLastActive(store: KeyValueStore | undefined = defaultStore()): number | null {
  try {
    const at = JSON.parse(store?.getItem(LAST_ACTIVE_KEY) ?? 'null') as unknown;
    return looksLikeTime(at) ? at : null;
  } catch {
    return null;
  }
}

/** Notes that the app is active. Storage errors are ignored. */
export function saveLastActive(at: number, store: KeyValueStore | undefined = defaultStore()): void {
  try {
    store?.setItem(LAST_ACTIVE_KEY, String(at));
  } catch {
    // Without it, a break is measured from the last change of the game.
  }
}

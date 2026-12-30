import { describe, expect, it } from 'vitest';
import { newClock } from './clock';
import { emptyHistory, historyReducer, type History, type HistoryAction } from './history';
import { createGame } from './reducer';
import { LAST_ACTIVE_KEY, loadLastActive, loadSession, saveLastActive, saveSession, STORAGE_KEY } from './storage';

function memoryStore() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

const newGame = () =>
  createGame({
    edition: 'pok',
    players: ['a', 'b', 'c'].map((id) => ({ id, name: id, factionId: 'sol', colorId: 'red' })),
    speakerId: 'b',
    custodiansRemoved: false,
  });

/** A game with two picks made and one of them undone: both past and future are non-empty. */
const session = (): History => {
  const actions: HistoryAction[] = [{ type: 'PICK_CARD', cardId: 3 }, { type: 'PICK_CARD', cardId: 5 }, { type: 'UNDO' }];
  return actions.reduce<History>((h, action, i) => historyReducer(h, { ...action, at: 1000 * i }), emptyHistory(newGame()));
};

describe('storage', () => {
  it('round-trips the game with its undo and redo history, log and clock', () => {
    const store = memoryStore();
    const h = session();
    expect(h.past).toHaveLength(1);
    expect(h.future).toHaveLength(1);
    expect(h.log).toHaveLength(3);
    expect(h.clock.times.players).toEqual({
      b: { strategy: 0, action: 0 },
      c: { strategy: 1000, action: 0 },
      a: { strategy: 1000, action: 0 },
    });
    saveSession(h, store);
    expect(loadSession(store)).toEqual(h);
    const paused = historyReducer(h, { type: 'PAUSE', at: 9000 });
    saveSession(paused, store);
    expect(loadSession(store)).toEqual(paused);
  });

  it('removes the save when there is no game', () => {
    const store = memoryStore();
    saveSession(session(), store);
    saveLastActive(5, store);
    saveSession(emptyHistory(), store);
    expect(store.data.size).toBe(0);
    expect(loadSession(store)).toEqual(emptyHistory());
  });

  it('loads version 1 saves (game only) with an empty history', () => {
    const store = memoryStore();
    const state = newGame();
    store.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state }));
    expect(loadSession(store, 777)).toEqual(emptyHistory(state, 777));
  });

  it('loads version 2 saves (no log) with their history and an empty log', () => {
    const store = memoryStore();
    const { present, past, future } = session();
    store.setItem(STORAGE_KEY, JSON.stringify({ version: 2, state: present, past, future }));
    expect(loadSession(store, 777)).toEqual({ present, past, future, log: [], clock: newClock(777) });
  });

  it('loads version 3 saves (no tyrant) with times starting at zero', () => {
    const store = memoryStore();
    const { present, past, future, log } = session();
    const { tyrantId, tyrantPrompt, ...state } = present!;
    store.setItem(STORAGE_KEY, JSON.stringify({ version: 3, state, past, future, log }));
    expect(loadSession(store, 777)).toEqual({ present: state, past, future, log, clock: newClock(777) });
  });

  it('keeps the game, its history and its log but drops damaged times', () => {
    const h = session();
    const { present: state, past, future, log, clock } = h;
    const { times } = clock;
    const damaged = [
      undefined,
      null,
      'x',
      {},
      { since: 1 },
      { times },
      { times, since: '1' },
      { times, since: 1e300 },
      { times: { ...times, other: null }, since: 1 },
      { times: { ...times, status: -1 }, since: 1 },
      { times: { ...times, players: null }, since: 1 },
      { times: { ...times, players: { a: null } }, since: 1 },
      { times: { ...times, players: { a: { strategy: 1 } } }, since: 1 },
    ];
    for (const value of damaged) {
      const store = memoryStore();
      store.setItem(STORAGE_KEY, JSON.stringify({ version: 4, state, past, future, log, clock: value }));
      expect(loadSession(store, 777)).toEqual({ ...h, clock: newClock(777) });
    }
  });

  it("round-trips a Twilight's Fall game in the benediction phase", () => {
    const store = memoryStore();
    const game = createGame({ edition: 'tf', players: newGame().players, speakerId: 'a', custodiansRemoved: false });
    const h = historyReducer(emptyHistory({ ...game, tyrantId: 'b', phase: 'status' }), { type: 'END_STATUS', at: 1 });
    const done = historyReducer(h, { type: 'TOGGLE_STEP', stepId: 'drawEdicts', at: 2 });
    expect(done.log.map((e) => [e.phase, e.text])).toEqual([
      ['status', 'Start benediction phase'],
      ['benediction', 'Checked "Draw edicts"'],
    ]);
    saveSession(done, store);
    expect(loadSession(store)).toEqual(done);
  });

  it('keeps the game and its history but drops a damaged log', () => {
    const h = session();
    const [entry] = h.log;
    for (const log of [undefined, 'x', [null], [{ ...entry, at: 1e300 }], [{ ...entry, phase: 'x' }], [{ ...entry, text: 1 }]]) {
      const store = memoryStore();
      store.setItem(STORAGE_KEY, JSON.stringify({ version: 3, state: h.present, past: h.past, future: h.future, log, clock: h.clock }));
      expect(loadSession(store)).toEqual({ ...h, log: [] });
    }
  });

  it('keeps the game and its log but drops a damaged history', () => {
    const store = memoryStore();
    const h = session();
    store.setItem(STORAGE_KEY, JSON.stringify({ version: 3, state: h.present, past: [{ label: 'x', state: { round: 1 } }], future: [], log: h.log, clock: h.clock }));
    expect(loadSession(store)).toEqual({ ...emptyHistory(h.present), log: h.log, clock: h.clock });
  });

  it('ignores corrupt, unknown-version or malformed saves', () => {
    const store = memoryStore();
    store.setItem(STORAGE_KEY, '{not json');
    expect(loadSession(store)).toEqual(emptyHistory());
    store.setItem(STORAGE_KEY, JSON.stringify({ version: 999, state: newGame() }));
    expect(loadSession(store)).toEqual(emptyHistory());
    store.setItem(STORAGE_KEY, JSON.stringify({ version: 2, state: { round: 2 }, past: [], future: [] }));
    expect(loadSession(store)).toEqual(emptyHistory());
  });

  it('gives up first the history, then the log, when the save does not fit', () => {
    const store = memoryStore();
    const setItem = store.setItem;
    let quota = Infinity;
    store.setItem = (k, v) => {
      if (v.length > quota) throw new Error('quota');
      setItem(k, v);
    };
    const h = session();
    const size = (part: Partial<History>) => {
      const { present, past, future, log, clock } = { ...h, ...part };
      return JSON.stringify({ version: 4, state: present, past, future, log, clock }).length;
    };
    quota = size({}) - 1;
    saveSession(h, store);
    expect(loadSession(store)).toEqual({ ...emptyHistory(h.present), log: h.log, clock: h.clock });
    quota = size({ past: [], future: [] }) - 1;
    saveSession(h, store);
    expect(loadSession(store)).toEqual({ ...emptyHistory(h.present), clock: h.clock });
  });

  it('remembers when the app was last active, and ignores damaged values', () => {
    const store = memoryStore();
    expect(loadLastActive(store)).toBeNull();
    saveLastActive(12_345, store);
    expect(loadLastActive(store)).toBe(12_345);
    for (const value of ['', 'x', '"5"', '1e300', '{}']) {
      store.setItem(LAST_ACTIVE_KEY, value);
      expect(loadLastActive(store)).toBeNull();
    }
  });

  it('survives storage that throws', () => {
    const broken = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('quota'); },
      removeItem: () => { throw new Error('denied'); },
    };
    expect(loadSession(broken)).toEqual(emptyHistory());
    expect(() => saveSession(session(), broken)).not.toThrow();
    expect(loadLastActive(broken)).toBeNull();
    expect(() => saveLastActive(1, broken)).not.toThrow();
  });
});

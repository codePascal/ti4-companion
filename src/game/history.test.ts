import { describe, expect, it } from 'vitest';
import { emptyHistory, HISTORY_LIMIT, historyReducer, isPaused, type History, type HistoryAction, type TimedAction } from './history';
import { createGame } from './reducer';
import { currentPicker } from './selectors';
import type { StartGamePayload } from './types';

const payload: StartGamePayload = {
  edition: 'pok',
  players: ['Ann', 'Ben', 'Cid', 'Dee', 'Eve'].map((name, i) => ({ id: `p${i + 1}`, name, factionId: `f${i}`, colorId: `c${i}` })),
  speakerId: 'p1',
  custodiansRemoved: false,
};

/** Runs the actions one second apart, continuing from the last log entry. */
const run = (h: History, ...actions: HistoryAction[]) =>
  actions.reduce<History>((acc, action) => historyReducer(acc, { ...action, at: (acc.log.at(-1)?.at ?? 0) + 1000 }), h);
const started = () => run(emptyHistory(), { type: 'START_GAME', payload });

describe('undo/redo history', () => {
  it('starts a game with an empty history', () => {
    const h = started();
    expect(h.present).toEqual(createGame(payload));
    expect(h.past).toEqual([]);
    expect(h.future).toEqual([]);
  });

  it('undo restores the previous state, including trade goods taken from a card', () => {
    let h = started();
    // Round 1: nobody picks 6, so it gets a trade good.
    h = run(h, ...[1, 2, 3, 4, 5].map((cardId) => ({ type: 'PICK_CARD', cardId }) as const), { type: 'START_ACTION_PHASE' });
    expect(h.present!.tradeGoods[6]).toBe(1);
    // Fast-forward to round 2 through the reducer, then pick card 6 and undo it.
    for (const id of ['p1', 'p2', 'p3', 'p4', 'p5']) {
      const card = h.present!.picks.find((p) => p.playerId === id)!.cardId;
      h = run(h, { type: 'TOGGLE_CARD_USED', cardId: card }, { type: 'DISMISS_SPEAKER_PROMPT' }, { type: 'PASS' });
    }
    h = run(h, { type: 'END_STATUS' }, { type: 'PICK_CARD', cardId: 6 });
    expect(h.present!.tradeGoods[6]).toBe(0);
    h = run(h, { type: 'UNDO' });
    expect(h.present!.tradeGoods[6]).toBe(1);
    expect(h.present!.picks).toEqual([]);
  });

  it('labels steps and moves them between undo and redo', () => {
    let h = run(started(), { type: 'PICK_CARD', cardId: 3 }, { type: 'PICK_CARD', cardId: 8 });
    expect(h.past.map((e) => e.label)).toEqual(['Ann picked Politics', 'Ben picked Imperial']);
    h = run(h, { type: 'UNDO' });
    expect(currentPicker(h.present!)?.name).toBe('Ben');
    expect(h.past.at(-1)?.label).toBe('Ann picked Politics');
    expect(h.future[0].label).toBe('Ben picked Imperial');
    h = run(h, { type: 'REDO' });
    expect(h.present!.picks.map((p) => p.cardId)).toEqual([3, 8]);
    expect(h.future).toEqual([]);
    expect(h.past.at(-1)?.label).toBe('Ben picked Imperial');
  });

  it('a new action after undo clears the redo steps', () => {
    const h = run(started(), { type: 'PICK_CARD', cardId: 3 }, { type: 'UNDO' }, { type: 'PICK_CARD', cardId: 4 });
    expect(h.future).toEqual([]);
    expect(h.present!.picks).toEqual([{ playerId: 'p1', cardId: 4 }]);
  });

  it('ignored actions add no undo step and keep redo', () => {
    const base = run(started(), { type: 'PICK_CARD', cardId: 3 }, { type: 'UNDO' });
    // PASS is meaningless in the strategy phase, so the reducer returns the same state.
    const h = run(base, { type: 'PASS' });
    expect(h).toBe(base);
  });

  it('undo and redo at the ends of the history do nothing', () => {
    const h = started();
    expect(run(h, { type: 'UNDO' })).toBe(h);
    expect(run(h, { type: 'REDO' })).toBe(h);
  });

  it(`keeps at most ${HISTORY_LIMIT} undo steps`, () => {
    let h = started();
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) h = run(h, { type: 'TOGGLE_CUSTODIANS' });
    expect(h.past).toHaveLength(HISTORY_LIMIT);
  });

  it('new game clears everything', () => {
    const h = run(started(), { type: 'PICK_CARD', cardId: 3 }, { type: 'NEW_GAME' });
    expect(h).toEqual(emptyHistory());
  });
});

describe('log', () => {
  const texts = (h: History) => h.log.map((e) => e.text);

  it('starts with the start of the game', () => {
    expect(started().log).toEqual([{ at: 1000, round: 1, phase: 'strategy', text: 'Start game' }]);
  });

  it('adds an entry for every action, undo and redo, and never removes one', () => {
    const h = run(started(), { type: 'PICK_CARD', cardId: 3 }, { type: 'UNDO' }, { type: 'REDO' }, { type: 'UNDO' }, { type: 'PICK_CARD', cardId: 5 });
    expect(texts(h)).toEqual([
      'Start game',
      'Ann picked Politics',
      'Undo: Ann picked Politics',
      'Redo: Ann picked Politics',
      'Undo: Ann picked Politics',
      'Ann picked Trade',
    ]);
    expect(h.log.map((e) => e.at)).toEqual([1000, 2000, 3000, 4000, 5000, 6000]);
  });

  it('records the round and phase the action was made in', () => {
    const h = run(
      started(),
      ...[1, 2, 3, 4, 5].map((cardId) => ({ type: 'PICK_CARD', cardId }) as const),
      { type: 'START_ACTION_PHASE' },
      { type: 'ADVANCE' },
      { type: 'UNDO' },
      { type: 'UNDO' },
    );
    expect(h.log.slice(-4).map((e) => [e.phase, e.text])).toEqual([
      ['strategy', 'Start action phase'],
      ['action', "End of Ann's turn"],
      ['action', "Undo: End of Ann's turn"],
      ['action', 'Undo: Start action phase'],
    ]);
  });

  it('does not log actions that change nothing', () => {
    const h = started();
    // Not possible in this phase, nothing to undo or redo, and a speaker dialog closed without a change.
    const ignored: HistoryAction[] = [
      { type: 'PASS' },
      { type: 'UNDO' },
      { type: 'REDO' },
      { type: 'DISMISS_SPEAKER_PROMPT' },
      { type: 'SET_SPEAKER', playerId: 'p1' },
    ];
    expect(run(h, ...ignored)).toBe(h);
  });

  it('keeps more entries than there are undo steps', () => {
    let h = started();
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) h = run(h, { type: 'TOGGLE_CUSTODIANS' });
    expect(h.log).toHaveLength(HISTORY_LIMIT + 21);
  });
});

describe('clock', () => {
  /** Runs actions at the given seconds, starting the game at 0. */
  const at = (...actions: [number, HistoryAction][]) =>
    actions.reduce<History>(
      (h, [s, action]) => historyReducer(h, { ...action, at: s * 1000 } as TimedAction),
      historyReducer(emptyHistory(), { type: 'START_GAME', payload, at: 0 }),
    );
  /** Strategy phase seconds by player. */
  const strategy = (h: History) =>
    Object.fromEntries(Object.entries(h.clock.times.players).map(([id, t]) => [id, t.strategy / 1000]));
  const pick = (cardId: number): HistoryAction => ({ type: 'PICK_CARD', cardId });

  it('starts with the game and switches with the player on the clock', () => {
    expect(at().clock.since).toBe(0);
    expect(strategy(at([10, pick(3)], [25, pick(4)]))).toEqual({ p1: 10, p2: 15 });
  });

  it('undo and redo keep the time already counted', () => {
    // p2 is shown on the clock for 3 s after a wrong tap, then again after the redo.
    const h = at([10, pick(3)], [13, { type: 'UNDO' }], [20, { type: 'REDO' }], [24, pick(4)]);
    expect(strategy(h)).toEqual({ p1: 17, p2: 7 });
  });

  it('ignored actions change nothing', () => {
    const h = at([10, pick(3)]);
    expect(historyReducer(h, { type: 'PASS', at: 99_000 })).toBe(h);
  });

  it('does not count a pause, logs it, and leaves undo and redo alone', () => {
    const before = at([10, pick(3)], [12, pick(4)], [14, { type: 'UNDO' }]);
    const paused = historyReducer(before, { type: 'PAUSE', at: 20_000 });
    expect(isPaused(paused)).toBe(true);
    const h = historyReducer(paused, { type: 'RESUME', at: 5_000_000 });
    expect(isPaused(h)).toBe(false);
    expect([h.past, h.future, h.present]).toEqual([before.past, before.future, before.present]);
    expect(h.log.slice(-2)).toEqual([
      { at: 20_000, round: 1, phase: 'strategy', text: 'Paused' },
      { at: 5_000_000, round: 1, phase: 'strategy', text: 'Resumed' },
    ]);
    expect(strategy(historyReducer(h, { ...pick(5), at: 5_001_000 } as TimedAction))).toEqual({ p1: 10, p2: 9, p3: 2 });
  });

  it('ignores everything but resuming and a new game while paused', () => {
    const h = at([10, pick(3)], [12, pick(4)], [14, { type: 'UNDO' }], [20, { type: 'PAUSE' }]);
    const ignored: HistoryAction[] = [pick(5), { type: 'UNDO' }, { type: 'REDO' }, { type: 'PAUSE' }, { type: 'LEAVE_OUT_BREAK', from: 0 }];
    for (const action of ignored) expect(historyReducer(h, { ...action, at: 30_000 })).toBe(h);
    expect(historyReducer(h, { type: 'NEW_GAME', at: 30_000 })).toEqual(emptyHistory());
  });

  it('resuming a running game and pausing without a game do nothing', () => {
    const h = at();
    expect(historyReducer(h, { type: 'RESUME', at: 1000 })).toBe(h);
    const none = emptyHistory();
    expect(isPaused(none)).toBe(false);
    expect(historyReducer(none, { type: 'PAUSE', at: 1000 })).toBe(none);
  });

  it('leaves out a break, or counts it when nothing is done about it', () => {
    expect(strategy(at([4000, pick(3)]))).toEqual({ p1: 4000 });
    const h = at([3900, { type: 'LEAVE_OUT_BREAK', from: 30_000 }], [4000, pick(3)]);
    expect(strategy(h)).toEqual({ p1: 130 });
    expect(h.log).toHaveLength(2);
  });
});

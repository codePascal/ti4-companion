import { currentPicker, isTwilightsFall } from './selectors';
import type { GameState } from './types';

/** Time a player was on the clock, in milliseconds. */
export interface PlayerTimes {
  strategy: number;
  action: number;
}

/** Counted times in milliseconds. */
export interface Times {
  /** By player id. Players who were never on the clock may be missing. */
  players: Record<string, PlayerTimes>;
  status: number;
  agenda: number;
  benediction: number;
  /** Between the last strategy card pick and the start of the action phase. */
  other: number;
}

export interface Clock {
  times: Times;
  /** Start of the stretch not yet added to `times` (milliseconds since the epoch), or null while stopped. */
  since: number | null;
}

/** Longest time without a sign of life from the app that counts without asking. */
export const BREAK_LIMIT = 10 * 60_000;

/** A clock with all times at zero, running from `since`, or stopped. */
export const newClock = (since: number | null): Clock => ({
  times: { players: {}, status: 0, agenda: 0, benediction: 0, other: 0 },
  since,
});

function addTime(times: Times, state: GameState, ms: number): Times {
  if (state.phase !== 'strategy' && state.phase !== 'action') return { ...times, [state.phase]: times[state.phase] + ms };
  const id = state.phase === 'strategy' ? currentPicker(state)?.id : state.actionTurnId;
  if (!id) return { ...times, other: times.other + ms };
  const player = times.players[id] ?? { strategy: 0, action: 0 };
  return { ...times, players: { ...times.players, [id]: { ...player, [state.phase]: player[state.phase] + ms } } };
}

/**
 * Adds the time up to `at` to whatever `state` counts for, and keeps running from there.
 * A device clock that was set back adds nothing. A stopped clock stays as it is.
 */
export function settle(clock: Clock, state: GameState, at: number): Clock {
  if (clock.since === null) return clock;
  return { times: addTime(clock.times, state, Math.max(0, at - clock.since)), since: at };
}

/**
 * When the app was last active, if that is so long ago that the players must say whether the time
 * since then counts; otherwise null. Without a usable `lastActive`, the last change of the game is used.
 */
export function breakSince({ since }: Clock, lastActive: number | null, now: number): number | null {
  if (since === null) return null;
  const from = Math.max(since, lastActive ?? since);
  return now - from > BREAK_LIMIT ? from : null;
}

/** Times as shown, in whole seconds. */
export interface TimesTable {
  players: { id: string; name: string; strategy: number; action: number; total: number }[];
  /** Times that count for no player. */
  shared: { label: string; seconds: number }[];
  total: number;
}

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** All times up to `now`. The totals add up the rounded times, so that they match what is shown. */
export function timesTable(clock: Clock, state: GameState, now: number): TimesTable {
  const { times } = settle(clock, state, now);
  const seconds = (ms = 0) => Math.floor(ms / 1000);
  const players = state.players.map(({ id, name }) => {
    const strategy = seconds(times.players[id]?.strategy);
    const action = seconds(times.players[id]?.action);
    return { id, name, strategy, action, total: strategy + action };
  });
  const shared = [
    // A game has either agenda or benediction phases, never both.
    isTwilightsFall(state)
      ? { label: 'Benediction', seconds: seconds(times.benediction) }
      : { label: 'Agenda', seconds: seconds(times.agenda) },
    { label: 'Status', seconds: seconds(times.status) },
    { label: 'Other', seconds: seconds(times.other) },
  ];
  return { players, shared, total: sum(players.map((p) => p.total)) + sum(shared.map((s) => s.seconds)) };
}

/** Seconds as h:mm:ss. */
export function formatDuration(seconds: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(seconds / 3600)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
}

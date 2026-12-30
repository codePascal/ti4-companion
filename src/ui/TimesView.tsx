import { useEffect, useState } from 'preact/hooks';
import { type Clock, formatDuration, timesTable } from '../game/clock';
import type { GameState } from '../game/types';
import { colorVars, playerById } from './util';

/** How long each player was on the clock, and the times that count for nobody. Updates while shown. */
export function TimesView({ clock, state }: { clock: Clock; state: GameState }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const times = timesTable(clock, state, Date.now());
  return (
    <table class="times">
      <thead>
        <tr>
          <th scope="col">Player</th>
          <th scope="col">Strategy</th>
          <th scope="col">Action</th>
          <th scope="col">Total</th>
        </tr>
      </thead>
      <tbody>
        {times.players.map((p) => (
          <tr key={p.id}>
            <th scope="row" class="times-player" style={colorVars(playerById(state, p.id)!)}>
              {p.name}
            </th>
            <td>{formatDuration(p.strategy)}</td>
            <td>{formatDuration(p.action)}</td>
            <td>{formatDuration(p.total)}</td>
          </tr>
        ))}
      </tbody>
      <tbody>
        {times.shared.map((s) => (
          <tr key={s.label}>
            <th scope="row" colSpan={3}>
              {s.label}
            </th>
            <td>{formatDuration(s.seconds)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" colSpan={3}>
            Total playing time
          </th>
          <td>{formatDuration(times.total)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

import type { Player } from '../game/types';
import { colorVars } from './util';

interface Props {
  title: string;
  reason: string;
  /** Players to choose from. */
  players: Player[];
  /** Player who has the role now, if any. */
  currentId?: string | null;
  cancelLabel: string;
  onChoose: (playerId: string) => void;
  onCancel: () => void;
}

/** Asks which player gets a role, such as speaker. */
export function PlayerDialog({ title, reason, players, currentId, cancelLabel, onChoose, onCancel }: Props) {
  return (
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="player-dialog-title">
      <div class="dialog">
        <h2 id="player-dialog-title">{title}</h2>
        <p>{reason}</p>
        <div class="player-choices">
          {players.map((p) => (
            <button key={p.id} class="player-choice" style={colorVars(p)} onClick={() => onChoose(p.id)}>
              {p.name}
              {p.id === currentId && <small> (current)</small>}
            </button>
          ))}
        </div>
        <button class="ghost" onClick={onCancel}>
          {cancelLabel}
        </button>
      </div>
    </div>
  );
}

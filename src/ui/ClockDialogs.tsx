import { useEffect, useRef } from 'preact/hooks';

/** Covers the game while it is paused, so that nobody plays on with the timing stopped. */
export function PausedScreen({ onResume }: { onResume: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="paused-title">
      <div class="dialog">
        <h2 id="paused-title">Paused</h2>
        <p>No time is counted until the game is resumed.</p>
        <button ref={button} class="primary big" onClick={onResume}>
          Resume
        </button>
      </div>
    </div>
  );
}

function describeLength(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

interface BreakQuestionProps {
  /** Length of the break in milliseconds. */
  length: number;
  onAnswer: (count: boolean) => void;
}

/** Asks whether the time the app was closed or the device asleep counts. */
export function BreakQuestion({ length, onAnswer }: BreakQuestionProps) {
  return (
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="break-title">
      <div class="dialog">
        <h2 id="break-title">Welcome back</h2>
        <p>The app was closed or the device asleep for {describeLength(length)}. Does this time count as playing time?</p>
        <button class="primary big" onClick={() => onAnswer(false)}>
          Leave it out
        </button>
        <button class="big" onClick={() => onAnswer(true)}>
          Count it
        </button>
      </div>
    </div>
  );
}

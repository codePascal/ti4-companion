import { useState } from 'preact/hooks';
import { type Clock, timesTable } from '../game/clock';
import { formatPhase, formatTime, logFileName, logSections, logToText, type LogEntry } from '../game/log';
import type { GameState } from '../game/types';
import { TimesView } from './TimesView';

function download(log: LogEntry[], clock: Clock, state: GameState) {
  const text = logToText(log, timesTable(clock, state, Date.now()));
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = logFileName(log);
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers read the file only after the click, so keep it available for a while.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

interface Props {
  log: LogEntry[];
  clock: Clock;
  state: GameState;
  onClose: () => void;
}

/** The log and the times of the current game, one at a time. */
export function LogView({ log, clock, state, onClose }: Props) {
  const [tab, setTab] = useState<'log' | 'times'>('log');
  return (
    <section class="panel log" aria-labelledby="log-title">
      <div class="phase-head">
        <h2 id="log-title">{tab === 'log' ? 'Game log' : 'Times'}</h2>
        <div class="log-actions">
          <button disabled={log.length === 0} onClick={() => download(log, clock, state)}>
            Download
          </button>
          <button class="primary" onClick={onClose}>
            Back to game
          </button>
        </div>
      </div>
      <div class="tabs" role="group" aria-label="Show">
        <button aria-pressed={tab === 'log'} onClick={() => setTab('log')}>
          Log
        </button>
        <button aria-pressed={tab === 'times'} onClick={() => setTab('times')}>
          Times
        </button>
      </div>
      {tab === 'log' ? <LogEntries log={log} /> : <TimesView clock={clock} state={state} />}
    </section>
  );
}

/** Every action with its time, newest first. */
function LogEntries({ log }: { log: LogEntry[] }) {
  const sections = logSections(log);
  return (
    <>
      {log.length === 0 && <p class="muted">Nothing logged yet. Actions appear here from now on.</p>}
      {sections.map((section, i) => (
        // Keyed from the oldest section, which never changes, since new ones are added on top.
        <div key={sections.length - i}>
          {section.date !== sections[i - 1]?.date && <p class="log-date">{section.date}</p>}
          <h3 class="panel-title">{formatPhase(section)}</h3>
          <ol class="log-entries">
            {section.entries.map((entry, j) => (
              <li key={section.entries.length - j}>
                <time dateTime={new Date(entry.at).toISOString()}>{formatTime(entry.at)}</time>
                <span>{entry.text}</span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </>
  );
}

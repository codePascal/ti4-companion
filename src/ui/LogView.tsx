import { formatPhase, formatTime, logFileName, logSections, logToText, type LogEntry } from '../game/log';

function download(log: LogEntry[]) {
  const url = URL.createObjectURL(new Blob([logToText(log)], { type: 'text/plain;charset=utf-8' }));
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
  onClose: () => void;
}

/** Every action of the current game with its time, newest first. */
export function LogView({ log, onClose }: Props) {
  const sections = logSections(log);
  return (
    <section class="panel log" aria-labelledby="log-title">
      <div class="phase-head">
        <h2 id="log-title">Game log</h2>
        <div class="log-actions">
          <button disabled={log.length === 0} onClick={() => download(log)}>
            Download
          </button>
          <button class="primary" onClick={onClose}>
            Back to game
          </button>
        </div>
      </div>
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
    </section>
  );
}

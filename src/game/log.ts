import { formatDuration, type TimesTable } from './clock';
import type { Phase } from './types';

/** One line of the game log. */
export interface LogEntry {
  /** When the action was made, in milliseconds since the epoch. */
  at: number;
  /** Round and phase the action was made in. */
  round: number;
  phase: Phase;
  text: string;
}

export interface LogSection {
  /** Local date of the entries, as YYYY-MM-DD. */
  date: string;
  round: number;
  phase: Phase;
  entries: LogEntry[];
}

export const PHASE_NAMES: Record<Phase, string> = {
  strategy: 'Strategy',
  action: 'Action',
  status: 'Status',
  agenda: 'Agenda',
  benediction: 'Benediction',
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Date in the device's time zone, as YYYY-MM-DD. */
export function formatDate(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Time in the device's time zone, as HH:MM:SS. */
export function formatTime(at: number): string {
  const d = new Date(at);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export const formatPhase = ({ round, phase }: Pick<LogEntry, 'round' | 'phase'>) => `Round ${round} · ${PHASE_NAMES[phase]}`;

/** The log newest first, split wherever the day, round or phase changes. */
export function logSections(log: LogEntry[]): LogSection[] {
  const sections: LogSection[] = [];
  for (const entry of [...log].reverse()) {
    const date = formatDate(entry.at);
    const last = sections.at(-1);
    if (last && last.date === date && last.round === entry.round && last.phase === entry.phase) {
      last.entries.push(entry);
    } else {
      sections.push({ date, round: entry.round, phase: entry.phase, entries: [entry] });
    }
  }
  return sections;
}

/** The complete log as plain text, oldest entry first, followed by the times. */
export function logToText(log: LogEntry[], times: TimesTable): string {
  const lines = log.map((e) => `${formatDate(e.at)} ${formatTime(e.at)}  ${formatPhase(e)}  ${e.text}`);
  const timeLines = [
    ...times.players.map(
      (p) => `${p.name}: ${formatDuration(p.total)} (strategy ${formatDuration(p.strategy)}, action ${formatDuration(p.action)})`,
    ),
    ...times.shared.map((s) => `${s.label}: ${formatDuration(s.seconds)}`),
    `Total playing time: ${formatDuration(times.total)}`,
  ];
  return ['TI4 Companion: game log', '', ...lines, '', 'Times', '', ...timeLines, ''].join('\n');
}

/** File name for the downloaded log, dated by its first entry. */
export const logFileName = (log: LogEntry[]) => (log.length > 0 ? `ti4-log-${formatDate(log[0].at)}.txt` : 'ti4-log.txt');

import { useEffect, useRef, useState } from 'preact/hooks';
import { factionById, searchFactions, type Faction } from '../data/factions';

interface Props {
  /** Prefix for element ids; must be unique on the page. */
  id: string;
  label: string;
  factions: Faction[];
  /** Id of the chosen faction, or '' for none. */
  value: string;
  isTaken: (factionId: string) => boolean;
  onChange: (factionId: string) => void;
}

/** Text field that filters the factions while typing. */
export function FactionPicker({ id, label, factions, value, isTaken, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const selectedName = factionById(value)?.name ?? '';
  const matches = searchFactions(factions, query).map((f) => ({ id: f.id, name: f.name, taken: isTaken(f.id) }));
  const options = value && !query.trim() ? [{ id: '', name: 'No faction', taken: false }, ...matches] : matches;
  const optionId = (factionId: string) => `${id}-${factionId || 'none'}`;

  useEffect(() => {
    if (open) list.current?.scrollIntoView({ block: 'nearest' });
    // Select the name, so that typing starts a new search instead of adding to it.
    else if (document.activeElement === input.current) input.current?.select();
  }, [open]);

  useEffect(() => {
    if (open && activeId !== null) document.getElementById(optionId(activeId))?.scrollIntoView({ block: 'nearest' });
  }, [open, activeId]);

  const show = () => {
    if (open) return;
    setQuery('');
    setActiveId(value || null);
    setOpen(true);
  };

  const search = (text: string) => {
    setQuery(text);
    setActiveId(text.trim() ? (searchFactions(factions, text).find((f) => !isTaken(f.id))?.id ?? null) : null);
    setOpen(true);
  };

  const choose = (factionId: string) => {
    onChange(factionId);
    setOpen(false);
  };

  const move = (step: 1 | -1) => {
    const ids = options.filter((o) => !o.taken).map((o) => o.id);
    if (!ids.length) return;
    const at = activeId === null ? -1 : ids.indexOf(activeId);
    const next = at < 0 ? (step > 0 ? 0 : ids.length - 1) : (at + step + ids.length) % ids.length;
    setActiveId(ids[next]);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (open) move(e.key === 'ArrowDown' ? 1 : -1);
      else show();
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (activeId !== null) choose(activeId);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div class="picker">
      <input
        ref={input}
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && activeId !== null ? optionId(activeId) : undefined}
        autocomplete="off"
        spellcheck={false}
        value={open ? query : selectedName}
        placeholder={open ? selectedName || 'Search factions…' : 'Choose faction…'}
        onFocus={show}
        onClick={show}
        onBlur={() => setOpen(false)}
        onInput={(e) => search(e.currentTarget.value)}
        onKeyDown={onKeyDown}
      />
      {open && (
        // Keep the focus in the text field while the list is used, since losing it closes the list.
        <ul ref={list} id={`${id}-list`} class="picker-list" role="listbox" aria-label={label} onMouseDown={(e) => e.preventDefault()}>
          {options.map((o) => (
            <li
              key={o.id}
              id={optionId(o.id)}
              role="option"
              aria-selected={o.id === value}
              aria-disabled={o.taken}
              class={`picker-option${o.id === activeId ? ' active' : ''}`}
              onClick={() => {
                if (o.taken) return;
                choose(o.id);
                // Also closes the on-screen keyboard.
                input.current?.blur();
              }}
            >
              {o.name}
              {o.taken && <small>taken</small>}
            </li>
          ))}
          {options.length === 0 && (
            <li class="picker-empty" role="presentation">
              No faction found
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

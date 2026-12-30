import { EDITIONS, type EditionId } from './editions';

export interface StrategyCard {
  /** Initiative number, 1–8. */
  id: number;
  name: string;
  hex: string;
}

const STANDARD_CARDS: StrategyCard[] = [
  { id: 1, name: 'Leadership', hex: '#c0392b' },
  { id: 2, name: 'Diplomacy', hex: '#e67e22' },
  { id: 3, name: 'Politics', hex: '#f1c40f' },
  { id: 4, name: 'Construction', hex: '#27ae60' },
  { id: 5, name: 'Trade', hex: '#16a085' },
  { id: 6, name: 'Warfare', hex: '#2980b9' },
  { id: 7, name: 'Technology', hex: '#1f4e9c' },
  { id: 8, name: 'Imperial', hex: '#8e44ad' },
];

const TWILIGHTS_FALL_CARDS: StrategyCard[] = [
  { id: 1, name: 'Lux', hex: '#c0392b' },
  { id: 2, name: 'Noctis', hex: '#e67e22' },
  { id: 3, name: 'Tyrannus', hex: '#f1c40f' },
  { id: 4, name: 'Civitas', hex: '#27ae60' },
  { id: 5, name: 'Amicus', hex: '#16a085' },
  { id: 6, name: 'Calamitas', hex: '#2980b9' },
  { id: 7, name: 'Magus', hex: '#8e44ad' },
  { id: 8, name: 'Aeterna', hex: '#d6338a' },
];

/** The card that changes the speaker: Politics, or Tyrannus in Twilight's Fall, which also names the tyrant. */
export const SPEAKER_CARD = 3;

/** The eight strategy cards of an edition, by initiative number. */
export function cardsFor(edition: EditionId): StrategyCard[] {
  return EDITIONS[edition].twilightsFall ? TWILIGHTS_FALL_CARDS : STANDARD_CARDS;
}

export function cardById(edition: EditionId, id: number): StrategyCard {
  const card = cardsFor(edition).find((c) => c.id === id);
  if (!card) throw new Error(`Unknown strategy card ${id}`);
  return card;
}

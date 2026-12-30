import { describe, expect, it } from 'vitest';
import { EDITIONS } from './editions';
import { FACTIONS, factionsForSets, searchFactions } from './factions';

const search = (query: string) => searchFactions(FACTIONS, query).map((f) => f.id);

describe("Twilight's Fall factions", () => {
  it('has one faction for each player color', () => {
    const colors = factionsForSets(EDITIONS.tf.factionSets).map((f) => f.colorId);
    expect(colors.sort()).toEqual(EDITIONS.tf.colors.map((c) => c.id).sort());
  });

  it('keeps its factions out of the other editions', () => {
    for (const id of ['base', 'pok', 'te'] as const) {
      expect(factionsForSets(EDITIONS[id].factionSets).some((f) => f.set === 'tf')).toBe(false);
    }
  });
});

describe('searchFactions', () => {
  it('returns all factions for an empty query', () => {
    expect(search('')).toHaveLength(FACTIONS.length);
    expect(search('  ')).toHaveLength(FACTIONS.length);
  });

  it('finds a faction by any part of its name, ignoring case', () => {
    expect(search('HACAN')).toEqual(['hacan']);
    expect(search('brother')).toEqual(['yin']);
    expect(search('obsidian')).toEqual(['firmament']);
  });

  it('ignores punctuation', () => {
    expect(search('jol nar')).toEqual(['jolnar']);
    expect(search('jolnar')).toEqual(['jolnar']);
    expect(search('norr')).toEqual(['sardakk']);
    expect(search("vuil'raith")).toEqual(['cabal']);
    expect(search('vuilraith')).toEqual(['cabal']);
  });

  it('matches words in any order', () => {
    expect(search('cabal vuil')).toEqual(['cabal']);
  });

  it('returns nothing when no name matches', () => {
    expect(search('zzz')).toEqual([]);
  });
});

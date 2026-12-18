/**
 * The rule deciding which tabs stay in the strip. The measuring and moving
 * around it need layout, so they are covered by the tabs' browser specs.
 */
import { describe, expect, it } from 'vitest';
import { fitTabs } from './tab-overflow';

const base = { moreWidth: 60, gap: 0, selected: -1 };
const widths = [100, 100, 100, 100, 100];

describe('fitTabs', () => {
  it('keeps every tab when they all fit, with no room set aside for More', () => {
    expect(fitTabs({ ...base, widths, available: 500 })).toEqual([0, 1, 2, 3, 4]);
  });

  it('sets aside room for More once they do not', () => {
    // 459 is too narrow for all five, and holds three beside the 60px button.
    expect(fitTabs({ ...base, widths, available: 459 })).toEqual([0, 1, 2]);
  });

  it('counts the gap between tabs', () => {
    // Three tabs and two gaps are 320 wide, beside the 60px button.
    expect(fitTabs({ ...base, widths, gap: 10, available: 379 })).toEqual([0, 1]);
    expect(fitTabs({ ...base, widths, gap: 10, available: 380 })).toEqual([0, 1, 2]);
  });

  it('caps the strip at max-visible, even when more would fit', () => {
    expect(fitTabs({ ...base, widths, available: Infinity, maxVisible: 2 })).toEqual([0, 1]);
    expect(fitTabs({ ...base, widths, available: 1000, maxVisible: 3 })).toEqual([0, 1, 2]);
  });

  it('ignores a max-visible below one, and one at or above the count', () => {
    expect(fitTabs({ ...base, widths, available: Infinity, maxVisible: 0 })).toHaveLength(5);
    expect(fitTabs({ ...base, widths, available: Infinity, maxVisible: 5 })).toHaveLength(5);
  });

  it('gives a selected tab in the menu the last place in the strip', () => {
    expect(fitTabs({ ...base, widths, available: 459, selected: 4 })).toEqual([0, 1, 4]);
    expect(fitTabs({ ...base, widths, available: Infinity, maxVisible: 2, selected: 3 })).toEqual([
      0, 3,
    ]);
  });

  it('gives up as many places as a wide selected tab needs', () => {
    const wide = [100, 100, 100, 100, 250];
    expect(fitTabs({ ...base, widths: wide, available: 459, selected: 4 })).toEqual([0, 4]);
  });

  it('leaves the strip alone when the selected tab is already in it', () => {
    expect(fitTabs({ ...base, widths, available: 459, selected: 1 })).toEqual([0, 1, 2]);
  });

  it('always keeps one tab, even in a strip narrower than the first', () => {
    expect(fitTabs({ ...base, widths, available: 50 })).toEqual([0]);
    expect(fitTabs({ ...base, widths, available: 50, selected: 3 })).toEqual([3]);
  });

  it('handles no tabs at all', () => {
    expect(fitTabs({ ...base, widths: [], available: 100 })).toEqual([]);
  });
});

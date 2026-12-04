import { describe, expect, it } from 'vitest';
import {
  MIN_ITEMS,
  WHEEL_PRESETS,
  buildSlices,
  pickSpinTarget,
  shuffleItems,
  winnerAtRotation,
} from './wheel';

describe('Lucky wheel engine', () => {
  it('provides valid bilingual/Vietnamese presets with at least MIN_ITEMS items', () => {
    expect(WHEEL_PRESETS).toHaveLength(4);
    for (const preset of WHEEL_PRESETS) {
      expect(preset.label.trim().length).toBeGreaterThan(0);
      expect(preset.items.length).toBeGreaterThanOrEqual(MIN_ITEMS);
      expect(preset.items.every((item) => item.trim().length > 0)).toBe(true);
    }
  });

  it('builds SVG slices with distinct adjacent colors and truncated display labels', () => {
    const nineItems = [
      'Một',
      'Hai',
      'Ba',
      'Bốn',
      'Năm',
      'Sáu',
      'Bảy',
      'Tám',
      'Một lựa chọn rất dài hơn mười sáu ký tự',
    ];
    const slices = buildSlices(nineItems);
    expect(slices).toHaveLength(9);
    for (let i = 0; i < slices.length; i++) {
      expect(slices[i].path).toMatch(/^M 150 150 L /);
      expect(slices[i].color).not.toBe(slices[(i + 1) % slices.length].color);
    }
    expect(slices[8].shortLabel.length).toBeLessThanOrEqual(16);
    expect(slices[8].shortLabel.endsWith('…')).toBe(true);
    expect(slices[8].label).toBe(nineItems[8]);
  });

  it('aligns pickSpinTarget and winnerAtRotation across slice counts and chained spins', () => {
    for (let count = 2; count <= 16; count++) {
      let rotation = 0;
      for (let step = 0; step < 5; step++) {
        const randomFloat = ((step * 7 + count) % 100) / 100;
        const jitterFloat = step / 4;
        const { index, nextRotation } = pickSpinTarget(
          rotation,
          count,
          randomFloat,
          jitterFloat,
        );
        expect(nextRotation).toBeGreaterThan(rotation);
        expect(winnerAtRotation(nextRotation, count)).toBe(index);
        rotation = nextRotation;
      }
    }
  });

  it('shuffles items without mutating the source array', () => {
    const source = ['A', 'B', 'C', 'D', 'E'];
    const snapshot = [...source];
    const shuffled = shuffleItems(source, () => 0.25);
    expect(source).toEqual(snapshot);
    expect([...shuffled].sort()).toEqual([...source].sort());
  });
});

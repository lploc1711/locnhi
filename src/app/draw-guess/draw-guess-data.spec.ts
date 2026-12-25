import { describe, expect, it } from 'vitest';
import {
  DRAW_TOPICS,
  PUNISHMENT_CARDS,
  determineWinner,
  drawTopicFromDeck,
  getTopicsForPack,
  pickRandomPunishment,
} from './draw-guess-data';

describe('Draw & Guess data and helpers', () => {
  it('provides at least 40 unique bilingual proverbs with meanings across all categories', () => {
    expect(DRAW_TOPICS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(DRAW_TOPICS.map((t) => t.id)).size).toBe(DRAW_TOPICS.length);
    for (const topic of DRAW_TOPICS) {
      expect(topic.id.length).toBeLessThanOrEqual(60);
      expect(topic.text.vi.trim().length).toBeGreaterThan(0);
      expect(topic.text.en.trim().length).toBeGreaterThan(0);
      expect(topic.meaning?.vi.trim().length).toBeGreaterThan(0);
      expect(topic.meaning?.en.trim().length).toBeGreaterThan(0);
    }
    expect(getTopicsForPack('romantic').length).toBeGreaterThanOrEqual(12);
    expect(getTopicsForPack('funny').length).toBeGreaterThanOrEqual(12);
    expect(getTopicsForPack('daily').length).toBeGreaterThanOrEqual(12);
    expect(getTopicsForPack('all').length).toBe(DRAW_TOPICS.length);
  });

  it('draws unused topics first and falls back cleanly when exhausted', () => {
    const romantic = getTopicsForPack('romantic');
    const used = new Set(romantic.slice(0, romantic.length - 1).map((t) => t.id));
    const lastRemaining = drawTopicFromDeck('romantic', used, () => 0);
    expect(lastRemaining.id).toBe(romantic[romantic.length - 1].id);

    used.add(lastRemaining.id);
    const recycled = drawTopicFromDeck('romantic', used, () => 0);
    expect(romantic.some((t) => t.id === recycled.id)).toBe(true);
  });

  it('provides bilingual punishment cards and avoids immediate repeats', () => {
    expect(PUNISHMENT_CARDS.length).toBeGreaterThanOrEqual(8);
    for (const card of PUNISHMENT_CARDS) {
      expect(card.text.vi.trim().length).toBeGreaterThan(0);
      expect(card.text.en.trim().length).toBeGreaterThan(0);
    }
    const first = PUNISHMENT_CARDS[0];
    const next = pickRandomPunishment(first.id, () => 0);
    expect(next.id).not.toBe(first.id);
  });

  it('computes match winner or tie accurately', () => {
    expect(determineWinner([3, 1])).toBe(0);
    expect(determineWinner([2, 4])).toBe(1);
    expect(determineWinner([2, 2])).toBe('tie');
  });
});

import { describe, expect, it } from 'vitest';
import {
  IELTS_VOCAB,
  SPEAKING_PROMPTS,
  WRITING_PROMPTS,
  buildVocabQuiz,
  calculateOverallBand,
  countWords,
  rawToAcademicReadingBand,
  rawToListeningBand,
} from './ielts-data';

describe('IELTS data and scoring helpers', () => {
  it('provides curated vocabulary, speaking cue cards, and writing tasks', () => {
    expect(IELTS_VOCAB.length).toBeGreaterThanOrEqual(25);
    expect(new Set(IELTS_VOCAB.map((item) => item.id)).size).toBe(IELTS_VOCAB.length);

    expect(SPEAKING_PROMPTS).toHaveLength(12);
    expect(SPEAKING_PROMPTS.filter((p) => p.part === 2).every((p) => (p.bullets?.length ?? 0) >= 4)).toBe(
      true,
    );

    expect(WRITING_PROMPTS).toHaveLength(6);
    expect(WRITING_PROMPTS.some((p) => p.task === 1 && p.minWords === 150)).toBe(true);
    expect(WRITING_PROMPTS.some((p) => p.task === 2 && p.minWords === 250)).toBe(true);
  });

  it('converts Listening and Academic Reading raw scores (/40) to IELTS bands', () => {
    expect(rawToListeningBand(40)).toBe(9.0);
    expect(rawToListeningBand(35)).toBe(8.0);
    expect(rawToListeningBand(30)).toBe(7.0);
    expect(rawToListeningBand(23)).toBe(6.0);
    expect(rawToListeningBand(0)).toBe(0.0);

    expect(rawToAcademicReadingBand(39)).toBe(9.0);
    expect(rawToAcademicReadingBand(33)).toBe(7.5);
    expect(rawToAcademicReadingBand(30)).toBe(7.0);
    expect(rawToAcademicReadingBand(27)).toBe(6.5);
    expect(rawToAcademicReadingBand(23)).toBe(6.0);
  });

  it('calculates Overall Band using official IELTS .25 and .75 rounding rules', () => {
    // 6.125 -> 6.0
    expect(calculateOverallBand(6.5, 6.0, 6.0, 6.0)).toBe(6.0);
    // 6.25 -> 6.5
    expect(calculateOverallBand(6.5, 6.5, 6.0, 6.0)).toBe(6.5);
    // 6.375 -> 6.5
    expect(calculateOverallBand(6.5, 6.5, 6.5, 6.0)).toBe(6.5);
    // 6.625 -> 6.5
    expect(calculateOverallBand(7.0, 6.5, 6.5, 6.5)).toBe(6.5);
    // 6.75 -> 7.0
    expect(calculateOverallBand(7.0, 7.0, 6.5, 6.5)).toBe(7.0);
    // 6.875 -> 7.0
    expect(calculateOverallBand(7.0, 7.0, 7.0, 6.5)).toBe(7.0);
  });

  it('counts words accurately and builds 4-option vocabulary quizzes', () => {
    expect(countWords('   ')).toBe(0);
    expect(countWords('Overall, renewable energy witnessed a substantial upward trend.')).toBe(8);

    const quiz = buildVocabQuiz(IELTS_VOCAB, 0, () => 0.4);
    expect(quiz).not.toBeNull();
    expect(quiz!.options).toHaveLength(4);
    expect(new Set(quiz!.options).size).toBe(4);
    expect(quiz!.options[quiz!.correctIndex]).toBe(IELTS_VOCAB[0].meaningVi);
  });
});

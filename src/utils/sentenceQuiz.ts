import { SENTENCES, type SentenceItem } from '../data/sentences';

export type SentenceDirection = 'ru-en' | 'en-ru';

/** Перемешивает массив (Fisher–Yates). Возвращает новый массив. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const a = result[i] as T;
    const b = result[j] as T;
    result[i] = b;
    result[j] = a;
  }
  return result;
}

/** Случайные N предложений из всех уровней (без повторов). */
export function pickRandomSentences(
  count = 6,
  random: () => number = Math.random,
): SentenceItem[] {
  const shuffled = shuffle(SENTENCES, random);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

/** Режет предложение на слова (убирает пунктуацию). */
export function splitWords(text: string): string[] {
  return text
    .replace(/[.,!?;:—–-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** Русские слова предложения в правильном порядке. */
export function ruWords(sentence: SentenceItem): string[] {
  return splitWords(sentence.ru);
}

/** Возвращает перемешанные слова для банка. */
export function shuffledWords(
  words: readonly string[],
  random: () => number = Math.random,
): string[] {
  return shuffle(words, random);
}

/** Сверяет порядок выбранных слов с правильным. */
export function isCorrectOrder(
  chosen: readonly string[],
  correct: readonly string[],
): boolean {
  if (chosen.length !== correct.length) return false;
  return chosen.every((word, index) => word === correct[index]);
}

/** Чередует направления: первое ru-en, второе en-ru, третье ru-en и т.д. */
export function directionForIndex(index: number): SentenceDirection {
  return index % 2 === 0 ? 'ru-en' : 'en-ru';
}
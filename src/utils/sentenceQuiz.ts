import { SENTENCES, type SentenceItem } from '../data/sentences';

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

/** Случайные 5 предложений из всех уровней (без повторов). */
export function pickRandomSentences(count = 5, random: () => number = Math.random): SentenceItem[] {
  const shuffled = shuffle(SENTENCES, random);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

/** Возвращает перемешанные слова предложения (в порядке для банка). */
export function shuffledWords(sentence: SentenceItem, random: () => number = Math.random): string[] {
  return shuffle(sentence.en, random);
}

/** Сверяет порядок выбранных слов с правильным. */
export function isCorrectOrder(chosen: readonly string[], correct: readonly string[]): boolean {
  if (chosen.length !== correct.length) return false;
  return chosen.every((word, index) => word === correct[index]);
}
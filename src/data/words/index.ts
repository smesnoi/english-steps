import type { Word } from '@/types';
import { A1_WORDS } from './a1';
import { A2_WORDS } from './a2';
import { B1_WORDS } from './b1';

/**
 * Стартовый набор слов (по уровням CEFR: a1.ts, a2.ts, b1.ts).
 *
 * При первом запуске он копируется в localStorage (см. hydrate в useWordStore),
 * дальше пользователь может удалять слова и добавлять свои.
 *
 * Правила для редактирования:
 * - id стабильны и привязаны к прогрессу: не меняйте и не переиспользуйте их,
 *   новые слова добавляйте со следующим свободным номером;
 * - у разных слов не должно быть одинаковых `en` или `ru`, иначе тест
 *   перевода (buildOptions) исключит такие слова из вариантов ответа;
 * - status, correctCount и wrongCount — значения по умолчанию, актуальный статус
 *   считается из srs (getStatus).
 */
export const STARTER_WORDS: Word[] = [...A1_WORDS, ...A2_WORDS, ...B1_WORDS];

export const getWordById = (id: string): Word | undefined =>
  STARTER_WORDS.find((word) => word.id === id);

export const byLevel = (level: Word['level']): Word[] =>
  STARTER_WORDS.filter((word) => word.level === level);

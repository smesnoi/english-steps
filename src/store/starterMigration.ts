import type { Word } from '@/types';

/** В первой версии приложения стартовый набор состоял из 100 слов: starter-001 … starter-100. */
export const LEGACY_STARTER_COUNT = 100;

/** id слов, которые были в стартовом наборе до появления журнала «виденных» id. */
export function legacyStarterIds(): string[] {
  return Array.from(
    { length: LEGACY_STARTER_COUNT },
    (_, index) => `starter-${String(index + 1).padStart(3, '0')}`,
  );
}

export interface StarterMerge {
  /** Слова пользователя плюс добавленные из стартового набора */
  words: Word[];
  /** Журнал «виденных» id: прежний плюс все id текущего стартового набора */
  knownIds: string[];
  /** Сколько слов добавлено */
  added: number;
}

/**
 * Добавляет в список пользователя слова стартового набора, которых он ещё не «видел».
 *
 * - Слово добавляется, только если его id нет в журнале knownIds и нет в списке пользователя.
 *   Поэтому слова, которые пользователь удалил, не воскресают, а слова, которые он изменил
 *   или выучил, не перезаписываются: существующие записи не трогаются вообще.
 * - knownIds === null — журнала ещё не было (данные до расширения набора): тогда «виденными»
 *   считаются первые 100 слов, а всё остальное — новое.
 * - Добавленные слова копируются: изменение слова пользователя не затронет константу набора.
 */
export function mergeStarterWords(
  words: readonly Word[],
  knownIds: readonly string[] | null,
  starterWords: readonly Word[],
): StarterMerge {
  const known = new Set(knownIds ?? legacyStarterIds());
  const present = new Set(words.map((word) => word.id));

  const missing = starterWords
    .filter((word) => !known.has(word.id) && !present.has(word.id))
    .map((word) => ({ ...word }));

  const nextKnown = new Set(known);
  for (const word of starterWords) nextKnown.add(word.id);

  return {
    words: missing.length > 0 ? [...words, ...missing] : [...words],
    knownIds: [...nextKnown],
    added: missing.length,
  };
}

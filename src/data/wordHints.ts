export type WordHintKind = 'article' | 'preposition' | 'pronoun' | 'verb' | 'other';

export interface WordHint {
  translation: string;
  kind: WordHintKind;
}

/** Переводы и роли для часто встречающихся английских слов. */
export const WORD_HINTS: Record<string, WordHint> = {
  // артикли
  a: { translation: 'неопределённый артикль', kind: 'article' },
  an: { translation: 'неопределённый артикль', kind: 'article' },
  the: { translation: 'определённый артикль', kind: 'article' },
  // предлоги
  in: { translation: 'в', kind: 'preposition' },
  on: { translation: 'на', kind: 'preposition' },
  at: { translation: 'в / у', kind: 'preposition' },
  to: { translation: 'к / в', kind: 'preposition' },
  of: { translation: 'из / от', kind: 'preposition' },
  for: { translation: 'для', kind: 'preposition' },
  with: { translation: 'с', kind: 'preposition' },
  from: { translation: 'из', kind: 'preposition' },
  by: { translation: 'у / к', kind: 'preposition' },
  about: { translation: 'о', kind: 'preposition' },
  into: { translation: 'в', kind: 'preposition' },
  over: { translation: 'над', kind: 'preposition' },
  under: { translation: 'под', kind: 'preposition' },
  // местоимения
  i: { translation: 'я', kind: 'pronoun' },
  you: { translation: 'ты / вы', kind: 'pronoun' },
  he: { translation: 'он', kind: 'pronoun' },
  she: { translation: 'она', kind: 'pronoun' },
  it: { translation: 'оно / это', kind: 'pronoun' },
  we: { translation: 'мы', kind: 'pronoun' },
  they: { translation: 'они', kind: 'pronoun' },
  my: { translation: 'мой', kind: 'pronoun' },
  your: { translation: 'твой / ваш', kind: 'pronoun' },
  his: { translation: 'его', kind: 'pronoun' },
  her: { translation: 'её', kind: 'pronoun' },
  our: { translation: 'наш', kind: 'pronoun' },
  their: { translation: 'их', kind: 'pronoun' },
  me: { translation: 'меня / мне', kind: 'pronoun' },
  him: { translation: 'его / ему', kind: 'pronoun' },
  us: { translation: 'нас / нам', kind: 'pronoun' },
  them: { translation: 'их / им', kind: 'pronoun' },
  // базовые глаголы
  is: { translation: 'быть (есть)', kind: 'verb' },
  are: { translation: 'быть (есть)', kind: 'verb' },
  am: { translation: 'быть (есть)', kind: 'verb' },
  was: { translation: 'был', kind: 'verb' },
  were: { translation: 'были', kind: 'verb' },
  have: { translation: 'иметь', kind: 'verb' },
  has: { translation: 'иметь (имеет)', kind: 'verb' },
  had: { translation: 'имел', kind: 'verb' },
  do: { translation: 'делать', kind: 'verb' },
  does: { translation: 'делать (делает)', kind: 'verb' },
  did: { translation: 'делал', kind: 'verb' },
  will: { translation: 'будет', kind: 'verb' },
  would: { translation: 'бы', kind: 'verb' },
  can: { translation: 'мочь', kind: 'verb' },
  could: { translation: 'мог', kind: 'verb' },
  not: { translation: 'не', kind: 'other' },
};

/** Возвращает подсказку для английского слова (без учёта регистра). */
export function getWordHint(word: string): WordHint | null {
  return WORD_HINTS[word.toLowerCase()] ?? null;
}
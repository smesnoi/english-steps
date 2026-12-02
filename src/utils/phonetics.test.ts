import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { STARTER_WORDS } from '../data/words';
import {
  HOMOPHONE_GROUPS,
  PRONUNCIATION_THRESHOLD,
  bestPronunciationMatch,
  comparePronunciation,
  isPronunciationAccepted,
  levenshteinDistance,
  normalizeText,
  phoneticKey,
} from './phonetics';

// Запуск: npm test  (tsx --test ...)
// Правило: засчитывается только то же ЗВУЧАНИЕ (точное совпадение, омофоны, одинаковая запись
// по звучанию). Допусков на «одну ошибку» нет.

const accepted = (target: string, spoken: string): boolean =>
  isPronunciationAccepted(comparePronunciation(target, spoken));

describe('нормализация', () => {
  it('регистр, знаки препинания и пробелы', () => {
    assert.equal(normalizeText('  Hello!  '), 'hello');
    assert.equal(normalizeText("Don't"), 'dont');
    assert.equal(normalizeText('ice-cream'), 'ice cream');
    assert.equal(normalizeText('Hello,   WORLD...'), 'hello world');
    assert.equal(normalizeText('Café'), 'cafe');
    assert.equal(normalizeText('?!'), '');
  });

  it('числа 0–20 записываются словами, остальные не трогаем', () => {
    assert.equal(normalizeText('2'), 'two');
    assert.equal(normalizeText('10 apples'), 'ten apples');
    assert.equal(normalizeText('21'), '21');
    assert.equal(normalizeText('constructor'), 'constructor', 'служебные имена не ломают таблицу');
  });
});

describe('что засчитывается: то же звучание', () => {
  it('точное совпадение — 1, регистр и пунктуация не важны', () => {
    assert.equal(comparePronunciation('cat', 'cat'), 1);
    assert.equal(comparePronunciation('cat', 'Cat.'), 1);
    assert.equal(comparePronunciation('Hello', '  HELLO!!! '), 1);
    assert.equal(comparePronunciation('goodbye', 'good bye'), 1);
    assert.equal(comparePronunciation('ice cream', 'icecream'), 1);
  });

  it('цифры вместо слов: «2» — это two', () => {
    assert.equal(comparePronunciation('two', '2'), 1);
    assert.equal(comparePronunciation('one', '1'), 1);
    assert.equal(comparePronunciation('three', '3.'), 1);
  });

  it('омофоны засчитываются: write / right, two / to / too и другие, в обе стороны', () => {
    assert.ok(accepted('write', 'right') && accepted('right', 'write'));
    assert.ok(accepted('two', 'to') && accepted('two', 'too') && accepted('to', 'too'));
    for (const [target, spoken] of [['no', 'know'], ['buy', 'by'], ['see', 'sea'], ['eye', 'I'],
      ['one', 'won'], ['here', 'hear'], ['blue', 'blew']] as const) {
      assert.ok(accepted(target, spoken), `${target} ← ${spoken}`);
      assert.ok(accepted(spoken, target), `${spoken} ← ${target}`);
    }
  });

  it('фонетические написания засчитываются: cat / kat, phone / fone и т. п.', () => {
    const score = comparePronunciation('cat', 'kat');
    assert.equal(score, 0.95);
    assert.ok(isPronunciationAccepted(score));
    assert.ok(score < 1, 'но это не точное совпадение');

    for (const [a, b] of [['phone', 'fone'], ['wrong', 'rong'], ['queen', 'kween'], ['knee', 'nee'],
      ['cold', 'kold'], ['city', 'sity'], ['back', 'bak']] as const) {
      assert.ok(accepted(a, b), `${a} ≈ ${b}`);
      assert.ok(accepted(b, a), `${b} ≈ ${a}`);
    }
    assert.equal(phoneticKey('cat'), 'kat');
    assert.equal(phoneticKey('cut'), 'kut');
    assert.equal(phoneticKey('knight'), 'nit');
  });

  it('двойные согласные — вариант записи, а не ошибка: tomorrow / tomorow', () => {
    assert.ok(accepted('tomorrow', 'tomorow'));
    assert.ok(accepted('beautiful', 'beautifull'));
  });
});

describe('что НЕ засчитывается: допусков на «одну ошибку» нет', () => {
  it('apples ≠ apple, hallo ≠ hello', () => {
    assert.ok(!accepted('apple', 'apples') && !accepted('apples', 'apple'));
    assert.ok(!accepted('hello', 'hallo') && !accepted('hallo', 'hello'));
  });

  it('skill ≠ still, apply ≠ apple', () => {
    assert.ok(!accepted('skill', 'still') && !accepted('still', 'skill'));
    assert.ok(!accepted('apply', 'apple') && !accepted('apple', 'apply'));
  });

  it('season ≠ reason и другие разные слова на расстоянии одной буквы', () => {
    const pairs: Array<[string, string]> = [
      ['season', 'reason'], ['change', 'chance'], ['table', 'tablet'], ['polite', 'police'],
      ['notice', 'noise'], ['employer', 'employee'], ['deadline', 'headline'], ['project', 'protect'],
      ['nature', 'mature'], ['equality', 'quality'], ['furious', 'curious'], ['please', 'peace'],
    ];
    for (const [a, b] of pairs) {
      assert.ok(!accepted(a, b), `${a} ← ${b}`);
      assert.ok(!accepted(b, a), `${b} ← ${a}`);
    }
  });

  it('длинные слова с двумя разными буквами тоже разные: grandmother ≠ grandfather', () => {
    assert.ok(!accepted('grandmother', 'grandfather'));
    assert.ok(!accepted('unfortunately', 'fortunately'));
  });

  it('cat ≠ cut: гласные сохраняются', () => {
    assert.ok(!accepted('cat', 'cut'));
    for (const other of ['cot', 'cart', 'bat', 'cap', 'kit']) {
      assert.ok(!accepted('cat', other), `cat ← ${other}`);
    }
  });

  it('пустые строки дают 0', () => {
    assert.equal(comparePronunciation('', 'cat'), 0);
    assert.equal(comparePronunciation('cat', ''), 0);
    assert.equal(comparePronunciation('', ''), 0);
    assert.equal(comparePronunciation('cat', '?!'), 0);
  });

  it('у разных слов сходство остаётся ниже порога (≤ 0,9): оно нужно только для выбора лучшего варианта', () => {
    for (const [a, b] of [['apple', 'apples'], ['hello', 'hallo'], ['skill', 'still'], ['season', 'reason'],
      ['x'.repeat(40), 'x'.repeat(39) + 'y']] as const) {
      const score = comparePronunciation(a, b);
      assert.ok(score > 0 && score <= 0.9, `${a}/${b} = ${score}`);
    }
    assert.ok(comparePronunciation('hello', 'water') < 0.5);
    assert.ok(comparePronunciation('cat', 'elephant') < 0.4);
  });

  it('симметрична и всегда в диапазоне 0–1', () => {
    const samples = ['cat', 'kat', 'cut', 'two', 'to', 'phone', 'fone', 'hello', 'apple', 'apples', 'a', 'zzzzzz', 'tomorrow'];
    for (const a of samples) {
      for (const b of samples) {
        const forward = comparePronunciation(a, b);
        assert.equal(forward, comparePronunciation(b, a), `${a}/${b}`);
        assert.ok(forward >= 0 && forward <= 1, `${a}/${b} = ${forward}`);
      }
    }
  });
});

describe('вспомогательные функции', () => {
  it('расстояние Левенштейна', () => {
    assert.equal(levenshteinDistance('kitten', 'sitting'), 3);
    assert.equal(levenshteinDistance('', 'abc'), 3);
    assert.equal(levenshteinDistance('abc', ''), 3);
    assert.equal(levenshteinDistance('same', 'same'), 0);
    assert.equal(levenshteinDistance('cat', 'cut'), 1);
  });

  it('порог: принимается только то же звучание (оценка не ниже 0,95)', () => {
    assert.equal(PRONUNCIATION_THRESHOLD, 0.95);
    assert.equal(isPronunciationAccepted(1), true);
    assert.equal(isPronunciationAccepted(0.95), true);
    assert.equal(isPronunciationAccepted(0.94), false);
    assert.equal(isPronunciationAccepted(0.9), false);
    assert.equal(isPronunciationAccepted(0.8), false);
    assert.equal(isPronunciationAccepted(0), false);
  });

  it('bestPronunciationMatch берёт лучший вариант распознавания', () => {
    assert.deepEqual(bestPronunciationMatch('cat', ['cut', 'kat', 'cart']), { similarity: 0.95, heard: 'kat' });
    assert.equal(bestPronunciationMatch('cat', ['cat', 'cut']).heard, 'cat');
    // подходящий вариант не обязан быть первым
    assert.ok(isPronunciationAccepted(bestPronunciationMatch('apple', ['apples', 'apple']).similarity));
    // ничего не подошло — показываем самый вероятный вариант, и он не принимается
    const none = bestPronunciationMatch('cat', ['water', 'house']);
    assert.equal(none.heard, 'water');
    assert.ok(!isPronunciationAccepted(none.similarity));
    const nearMiss = bestPronunciationMatch('apple', ['apples', 'water']);
    assert.equal(nearMiss.heard, 'apples', 'показываем самое похожее слово');
    assert.ok(!isPronunciationAccepted(nearMiss.similarity), 'но оно не засчитывается');
    assert.deepEqual(bestPronunciationMatch('cat', []), { similarity: 0, heard: '' });
  });

  it('таблица омофонов: ни одно слово не встречается в двух группах', () => {
    const seen = new Set<string>();
    for (const word of HOMOPHONE_GROUPS.flat()) {
      assert.ok(!seen.has(word), `«${word}» повторяется`);
      seen.add(word);
    }
  });
});

describe('словарь приложения', () => {
  const words = STARTER_WORDS.map((word) => word.en);
  const sameHomophoneGroup = (a: string, b: string): boolean =>
    HOMOPHONE_GROUPS.some((group) => group.includes(normalizeText(a)) && group.includes(normalizeText(b)));

  it('в базе есть слова', () => {
    assert.ok(words.length > 0);
  });

  it('каждое слово принимается, когда его произносят: как есть, ЗАГЛАВНЫМИ, с точкой', () => {
    for (const word of words) {
      assert.equal(comparePronunciation(word, word), 1, word);
      assert.equal(comparePronunciation(word, `${word.toUpperCase()}.`), 1, word);
    }
  });

  it('два разных слова словаря не принимаются друг за друга (исключение — омофоны, они звучат одинаково)', () => {
    const collisions: string[] = [];
    for (let i = 0; i < words.length; i += 1) {
      for (let j = i + 1; j < words.length; j += 1) {
        const a = words[i]!;
        const b = words[j]!;
        if (accepted(a, b) && !sameHomophoneGroup(a, b)) collisions.push(`${a} / ${b}`);
      }
    }
    assert.deepEqual(collisions, [], `слова принимаются друг за друга: ${collisions.join(', ')}`);
  });

  it('слова словаря, отличающиеся одной буквой, не принимаются друг за друга (кроме омофонов)', () => {
    const lower = words.map((word) => normalizeText(word));
    let checked = 0;
    for (let i = 0; i < words.length; i += 1) {
      for (let j = i + 1; j < words.length; j += 1) {
        const a = lower[i]!;
        const b = lower[j]!;
        if (Math.abs(a.length - b.length) > 1 || levenshteinDistance(a, b) !== 1) continue;
        checked += 1;
        if (sameHomophoneGroup(words[i]!, words[j]!)) continue;
        assert.ok(!accepted(words[i]!, words[j]!), `${words[i]} ← ${words[j]}`);
        assert.ok(!accepted(words[j]!, words[i]!), `${words[j]} ← ${words[i]}`);
      }
    }
    assert.ok(checked > 100, `проверено пар на расстоянии одной буквы: ${checked}`);
  });

  it('слова из задачи: skill / still, apply / apple, season / reason не считаются коллизией', () => {
    for (const [a, b] of [['skill', 'still'], ['apply', 'apple'], ['season', 'reason']] as const) {
      assert.ok(words.includes(a) && words.includes(b), `${a} и ${b} есть в словаре`);
      assert.ok(!accepted(a, b) && !accepted(b, a), `${a} / ${b}`);
    }
  });

  it('слово базы не принимается за слово, отличающееся одной гласной', () => {
    const swaps: Array<[string, string]> = [
      ['cat', 'cut'], ['bad', 'bed'], ['big', 'bag'], ['hot', 'hat'], ['man', 'men'],
      ['red', 'rid'], ['sell', 'sill'], ['wait', 'wet'],
    ];
    for (const [a, b] of swaps) {
      assert.ok(!accepted(a, b), `${a} ← ${b}`);
    }
  });
});

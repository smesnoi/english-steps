import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Word } from '@/types';
import { LEGACY_STARTER_COUNT, legacyStarterIds, mergeStarterWords } from './starterMigration';

// Запуск: npm test  (tsx --test ...)

const word = (id: string, en = id): Word => ({
  id,
  en,
  ru: `п-${id}`,
  transcription: '/x/',
  level: 'A1',
  example: 'Example.',
  exampleTranslation: 'Пример.',
  status: 'new',
  correctCount: 0,
  wrongCount: 0,
});

const starter = ['starter-001', 'starter-002', 'starter-101', 'starter-102', 'starter-103'].map((id) => word(id));
const ids = (words: readonly Word[]): string[] => words.map((item) => item.id);

describe('legacyStarterIds', () => {
  it('первые 100 слов: starter-001 … starter-100', () => {
    const legacy = legacyStarterIds();
    assert.equal(legacy.length, LEGACY_STARTER_COUNT);
    assert.equal(legacy[0], 'starter-001');
    assert.equal(legacy[99], 'starter-100');
    assert.equal(new Set(legacy).size, 100);
  });
});

describe('mergeStarterWords', () => {
  it('данные до появления журнала (null): первые 100 считаются виденными, остальные добавляются', () => {
    const mine = [word('starter-001'), word('starter-002')];
    const merge = mergeStarterWords(mine, null, starter);

    assert.deepEqual(ids(merge.words), ['starter-001', 'starter-002', 'starter-101', 'starter-102', 'starter-103']);
    assert.equal(merge.added, 3);
  });

  it('прогресс не трогается: существующие слова остаются теми же объектами и в том же порядке', () => {
    const learned = { ...word('starter-001'), status: 'learned' as const, correctCount: 7 };
    const merge = mergeStarterWords([learned], null, starter);

    assert.equal(merge.words[0], learned);
    assert.equal(merge.words[0]?.correctCount, 7);
  });

  it('удалённое пользователем старое слово не возвращается', () => {
    const merge = mergeStarterWords([word('starter-001')], null, starter); // starter-002 удалён
    assert.ok(!ids(merge.words).includes('starter-002'));
    assert.equal(merge.added, 3);
  });

  it('по журналу: слова, которые пользователь уже видел и удалил, не возвращаются, новые добавляются', () => {
    const known = ['starter-001', 'starter-002', 'starter-101', 'starter-102']; // 103 — новое слово набора
    const merge = mergeStarterWords([word('starter-001')], known, starter);

    assert.deepEqual(ids(merge.words), ['starter-001', 'starter-103']);
    assert.equal(merge.added, 1);
  });

  it('слово уже есть у пользователя — повторно не добавляется (никаких дублей)', () => {
    const mine = [word('starter-101'), word('starter-001')];
    const merge = mergeStarterWords(mine, null, starter);

    assert.equal(new Set(ids(merge.words)).size, merge.words.length);
    assert.equal(ids(merge.words).filter((id) => id === 'starter-101').length, 1);
    assert.equal(merge.added, 2);
  });

  it('журнал пополняется всеми id набора и сохраняет прежние', () => {
    const merge = mergeStarterWords([], ['old-id'], starter);

    assert.ok(merge.knownIds.includes('old-id'));
    for (const item of starter) assert.ok(merge.knownIds.includes(item.id));
    assert.equal(new Set(merge.knownIds).size, merge.knownIds.length);
  });

  it('второй запуск ничего не добавляет', () => {
    const first = mergeStarterWords([word('starter-001')], null, starter);
    const second = mergeStarterWords(first.words, first.knownIds, starter);

    assert.equal(second.added, 0);
    assert.deepEqual(ids(second.words), ids(first.words));
  });

  it('свои слова пользователя сохраняются', () => {
    const custom = word('custom-1', 'tree');
    const merge = mergeStarterWords([custom, word('starter-001')], null, starter);

    assert.ok(ids(merge.words).includes('custom-1'));
    assert.equal(merge.words[0], custom);
  });

  it('добавленные слова — копии: изменение не затрагивает набор', () => {
    const merge = mergeStarterWords([], null, starter);
    const added = merge.words.find((item) => item.id === 'starter-101');

    assert.ok(added);
    assert.notEqual(added, starter[2]);
    added.correctCount = 99;
    assert.equal(starter[2]?.correctCount, 0);
  });

  it('исходный массив слов не изменяется', () => {
    const mine = [word('starter-001')];
    mergeStarterWords(mine, null, starter);
    assert.deepEqual(ids(mine), ['starter-001']);
  });

  it('пустой журнал ([]) значит «ничего не видел»: добавляются все слова набора', () => {
    const merge = mergeStarterWords([], [], starter);
    assert.equal(merge.added, starter.length);
  });
});

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, RotateCcw, Volume2 } from 'lucide-react';
import { useSpeech } from '@/hooks/useSpeech';
import { getWordHint } from '@/data/wordHints';
import {
  directionForIndex,
  isCorrectOrder,
  pickRandomSentences,
  ruWords,
  shuffledWords,
  type SentenceDirection,
} from '@/utils/sentenceQuiz';
import type { SentenceItem } from '@/data/sentences';

type BankWord = { id: string; text: string };
type Feedback = 'idle' | 'wrong' | 'correct' | 'failed';

interface SentenceSessionState {
  index: number;
  sentence: SentenceItem;
  direction: SentenceDirection;
  bank: BankWord[];
  answer: string[];
  feedback: Feedback;
  attempts: number;
  finished: boolean;
}

interface HintState {
  word: string;
  target: 'bank' | 'answer';
  text: string;
}

const SESSION_SIZE = 6;
const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500';

function correctWordsFor(sentence: SentenceItem, direction: SentenceDirection): string[] {
  return direction === 'ru-en' ? sentence.en : ruWords(sentence);
}

function taskTextFor(sentence: SentenceItem, direction: SentenceDirection): string {
  return direction === 'ru-en' ? sentence.ru : sentence.enText;
}

function buildBank(
  sentence: SentenceItem,
  direction: SentenceDirection,
): BankWord[] {
  const correct = correctWordsFor(sentence, direction);
  return shuffledWords(correct).map((text, i) => ({
    id: `${sentence.id}-${direction}-w${i}`,
    text,
  }));
}

function createSession(
  sentences: SentenceItem[],
  index = 0,
): SentenceSessionState | null {
  const sentence = sentences[index];
  if (!sentence) return null;
  const direction = directionForIndex(index);
  return {
    index,
    sentence,
    direction,
    bank: buildBank(sentence, direction),
    answer: [],
    feedback: 'idle',
    attempts: 0,
    finished: false,
  };
}

export function SentenceQuiz() {
  const { speak } = useSpeech();
  const [sentences] = useState(() => pickRandomSentences(SESSION_SIZE));
  const [state, setState] = useState<SentenceSessionState | null>(() =>
    createSession(sentences),
  );
  const [hint, setHint] = useState<HintState | null>(null);
  const hintTimerRef = useRef<number | null>(null);

  const dragWordRef = useRef<{ from: 'bank' | 'answer'; id: string } | null>(null);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  const bankRemaining = useMemo(() => {
    if (!state) return [];
    const used = new Map<string, number>();
    for (const t of state.answer) used.set(t, (used.get(t) ?? 0) + 1);
    return state.bank.filter((w) => {
      const u = used.get(w.text) ?? 0;
      const total = state.bank.filter((b) => b.text === w.text).length;
      return u < total;
    });
  }, [state]);

  if (!state) {
    return null;
  }

  const { sentence, direction, answer, feedback } = state;
  const correctWords = correctWordsFor(sentence, direction);
  const taskText = taskTextFor(sentence, direction);
  const speakText = direction === 'ru-en' ? sentence.ru : sentence.enText;
  const allPlaced = answer.length === correctWords.length;

  const showHint = (word: string, target: 'bank' | 'answer') => {
    setHint({ word, target, text: word });
    if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setHint(null), 1500);
  };

  const handleBankClick = (word: BankWord) => {
    if (feedback === 'correct' || feedback === 'failed') return;
    if (answer.length >= correctWords.length) return;

    setState({
      ...state,
      answer: [...answer, word.text],
      feedback: feedback === 'wrong' ? 'idle' : feedback,
    });

    // Тултип показываем на последнем добавленном слове (в строке ответа)
    showHint(word.text, 'answer');
  };

  const handleAnswerClick = (index: number, word: string) => {
    if (feedback === 'correct' || feedback === 'failed') return;

    const nextAnswer = answer.filter((_, i) => i !== index);
    setState({
      ...state,
      answer: nextAnswer,
      feedback: feedback === 'wrong' ? 'idle' : feedback,
    });

    // Тултип показываем на этом слове в банке (оно вернулось)
    showHint(word, 'bank');
  };

  const handleCheck = () => {
    if (!allPlaced) return;
    const correct = isCorrectOrder(answer, correctWords);
    if (correct) {
      setState({ ...state, feedback: 'correct' });
      speak(direction === 'ru-en' ? sentence.enText : sentence.ru);
      return;
    }
    const attempts = state.attempts + 1;
    setState({
      ...state,
      attempts,
      feedback: attempts >= 2 ? 'failed' : 'wrong',
    });
  };

  const handleRetry = () => {
    setState({ ...state, answer: [], feedback: 'idle', attempts: 0 });
  };

  const handleNext = () => {
    const nextIndex = state.index + 1;
    const nextSentence = sentences[nextIndex];
    if (!nextSentence) {
      setState({ ...state, finished: true });
      return;
    }
    setHint(null);
    setState({
      index: nextIndex,
      sentence: nextSentence,
      direction: directionForIndex(nextIndex),
      bank: buildBank(nextSentence, directionForIndex(nextIndex)),
      answer: [],
      feedback: 'idle',
      attempts: 0,
      finished: false,
    });
  };

  if (state.finished) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center dark:border-stone-800 dark:bg-stone-900">
        <h2 className="text-xl font-semibold">Сессия завершена 🎉</h2>
        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
          Ты собрал {sentences.length} предложений.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 rounded-xl bg-teal-600 px-4 py-2 text-sm font-medium text-white"
        >
          Ещё раз
        </button>
      </div>
    );
  }

  const borderClass =
    feedback === 'correct'
      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30'
      : feedback === 'wrong'
        ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30'
        : feedback === 'failed'
          ? 'border-red-500 bg-red-50 dark:bg-red-950/30'
          : 'border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900';

  const correctText = direction === 'ru-en' ? sentence.enText : sentence.ru;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-stone-500 dark:text-stone-400">
        <span>
          Предложение {state.index + 1} из {sentences.length}
        </span>
        <button
          type="button"
          onClick={() => speak(speakText)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-stone-100 dark:hover:bg-stone-800 ${FOCUS_RING}`}
          aria-label="Прослушать предложение"
          title="Прослушать"
        >
          <Volume2 className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">Прослушать</span>
        </button>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
        <p className="text-base font-medium text-stone-900 dark:text-stone-100">
          {taskText}
        </p>
        <p className="mt-1 text-xs text-stone-400">
          {direction === 'ru-en'
            ? 'Составьте перевод на английском из слов ниже'
            : 'Составьте перевод на русском из слов ниже'}
        </p>
      </div>

      {/* Строка ответа */}
      <div
        className={`min-h-[3.25rem] rounded-2xl border-2 border-dashed p-2 transition-colors ${borderClass}`}
      >
        <div className="flex flex-wrap gap-2">
          {answer.length === 0 && (
            <span className="px-1 text-sm text-stone-400">
              Нажимайте на слова или перетаскивайте их сюда
            </span>
          )}

          {answer.map((word, idx) => {
            const isLast = idx === answer.length - 1;
            const showTooltip =
              hint?.target === 'answer' && isLast && hint.text === word;

            return (
              <button
                key={`${word}-${idx}`}
                type="button"
                draggable={feedback !== 'correct' && feedback !== 'failed'}
                onDragStart={() => {
                  dragWordRef.current = { from: 'answer', id: String(idx) };
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const drag = dragWordRef.current;
                  dragWordRef.current = null;
                  if (!drag || drag.from !== 'answer') return;
                  const fromIdx = Number(drag.id);
                  if (fromIdx === idx) return;
                  const next = [...answer];
                  const [moved] = next.splice(fromIdx, 1);
                  next.splice(idx, 0, moved as string);
                  setState({ ...state, answer: next });
                }}
                onClick={() => handleAnswerClick(idx, word)}
                className={`relative cursor-grab rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 shadow-sm active:cursor-grabbing dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 ${FOCUS_RING}`}
              >
                {word}
                {showTooltip && (
                  <WordTooltip word={hint.word} direction={direction} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {feedback === 'failed' && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm dark:border-red-900/60 dark:bg-red-950/30">
          <p className="text-xs font-medium text-red-700 dark:text-red-300">
            Правильный порядок:
          </p>
          <p className="mt-1 font-medium text-stone-900 dark:text-stone-100">
            {correctText}
          </p>
        </div>
      )}

      {/* Банк слов */}
      <div className="flex flex-wrap gap-2">
        {bankRemaining.map((word) => {
          const showTooltip =
            hint?.target === 'bank' && hint.text === word.text;

          return (
            <button
              key={word.id}
              type="button"
              draggable={feedback !== 'correct' && feedback !== 'failed'}
              onDragStart={() => {
                dragWordRef.current = { from: 'bank', id: word.id };
              }}
              onClick={() => handleBankClick(word)}
              className={`relative cursor-grab rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 shadow-sm active:cursor-grabbing dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 ${FOCUS_RING}`}
            >
              {word.text}
              {showTooltip && (
                <WordTooltip word={hint.word} direction={direction} />
              )}
            </button>
          );
        })}
      </div>

      {/* Кнопки */}
      <div className="flex items-center gap-2">
        {feedback === 'correct' ? (
          <button
            type="button"
            onClick={handleNext}
            className={`inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white ${FOCUS_RING}`}
          >
            <Check className="h-4 w-4" aria-hidden />
            Далее
          </button>
        ) : feedback === 'failed' ? (
          <>
            <button
              type="button"
              onClick={handleRetry}
              className={`inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium dark:border-stone-700 ${FOCUS_RING}`}
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
              Попробовать снова
            </button>
            <button
              type="button"
              onClick={handleNext}
              className={`inline-flex items-center gap-1.5 rounded-xl bg-stone-800 px-4 py-2 text-sm font-medium text-white dark:bg-stone-200 dark:text-stone-900 ${FOCUS_RING}`}
            >
              Пропустить
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={!allPlaced}
            onClick={handleCheck}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium text-white transition-colors ${
              allPlaced
                ? 'bg-teal-600 hover:bg-teal-700'
                : 'cursor-not-allowed bg-stone-300 dark:bg-stone-700'
            } ${FOCUS_RING}`}
          >
            <Check className="h-4 w-4" aria-hidden />
            Проверить
          </button>
        )}
      </div>
    </div>
  );
}

/** Тултип над словом: перевод/роль (для английских слов — из словаря). */
function WordTooltip({ word, direction }: { word: string; direction: SentenceDirection }) {
  const hint = direction === 'en-ru' ? getWordHint(word) : getWordHint(word);
  const isRussian = /[а-яё]/i.test(word);

  return (
    <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-normal text-white shadow-lg dark:bg-stone-100 dark:text-stone-900">
      {isRussian ? (
        <span>{word}</span>
      ) : hint ? (
        <span>
          <span className="font-semibold">{word}</span>
          {' — '}
          {hint.translation}
        </span>
      ) : (
        <span>{word}</span>
      )}
    </span>
  );
}
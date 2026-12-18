import { useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Lightbulb, RotateCcw, Volume2 } from 'lucide-react';
import { useSpeech } from '@/hooks/useSpeech';
import {
  isCorrectOrder,
  pickRandomSentences,
  shuffledWords,
} from '@/utils/sentenceQuiz';
import type { SentenceItem } from '@/data/sentences';

type BankWord = { id: string; text: string };
type Feedback = 'idle' | 'wrong' | 'correct' | 'failed';

interface SentenceSessionState {
  index: number;
  sentence: SentenceItem;
  bank: BankWord[];
  answer: string[];
  feedback: Feedback;
  attempts: number;
  finished: boolean;
}

const SESSION_SIZE = 5;
const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500';

function buildBank(sentence: SentenceItem): BankWord[] {
  return shuffledWords(sentence).map((text, i) => ({
    id: `${sentence.id}-w${i}`,
    text,
  }));
}

function createSession(sentences: SentenceItem[]): SentenceSessionState | null {
  const first = sentences[0];
  if (!first) return null;
  return {
    index: 0,
    sentence: first,
    bank: buildBank(first),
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
  const [showHint, setShowHint] = useState(false);

  const dragWordRef = useRef<{ from: 'bank' | 'answer'; id: string } | null>(null);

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

  const allPlaced = state.answer.length === state.sentence.en.length;

  const handleBankClick = (word: BankWord) => {
    if (state.feedback === 'correct' || state.feedback === 'failed') return;
    if (state.answer.length >= state.sentence.en.length) return;
    const next: SentenceSessionState = {
      ...state,
      answer: [...state.answer, word.text],
      feedback: state.feedback === 'wrong' ? 'idle' : state.feedback,
    };
    setState(next);
  };

  const handleAnswerClick = (index: number) => {
    if (state.feedback === 'correct' || state.feedback === 'failed') return;
    const nextAnswer = state.answer.filter((_, i) => i !== index);
    setState({
      ...state,
      answer: nextAnswer,
      feedback: state.feedback === 'wrong' ? 'idle' : state.feedback,
    });
  };

  const handleCheck = () => {
    if (!allPlaced) return;
    const correct = isCorrectOrder(state.answer, state.sentence.en);
    if (correct) {
      setState({ ...state, feedback: 'correct' });
      speak(state.sentence.enText);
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
    setState({
      ...state,
      answer: [],
      feedback: 'idle',
      attempts: 0,
    });
  };

  const handleNext = () => {
    if (!state) return;
    const nextIndex = state.index + 1;
    const nextSentence = sentences[nextIndex];
    if (!nextSentence) {
      setState({ ...state, finished: true });
      return;
    }
    setShowHint(false);
    setState({
      index: nextIndex,
      sentence: nextSentence,
      bank: buildBank(nextSentence),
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

  const { sentence, feedback, answer } = state;
  const borderClass =
    feedback === 'correct'
      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30'
      : feedback === 'wrong'
        ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30'
        : feedback === 'failed'
          ? 'border-red-500 bg-red-50 dark:bg-red-950/30'
          : 'border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900';

  const hintParts = sentence.en.map((word, i) => ({
    word,
    isArticle: ['a', 'an', 'the'].includes(word.toLowerCase()),
    isPreposition: ['in', 'on', 'at', 'to', 'of', 'for', 'with', 'from', 'by', 'about', 'into', 'over', 'under'].includes(word.toLowerCase()),
    index: i,
  }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-stone-500 dark:text-stone-400">
        <span>
          Предложение {state.index + 1} из {sentences.length}
        </span>
        <button
          type="button"
          onClick={() => speak(sentence.ru)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-stone-100 dark:hover:bg-stone-800 ${FOCUS_RING}`}
          aria-label="Прослушать русское предложение"
          title="Прослушать"
        >
          <Volume2 className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">Прослушать</span>
        </button>
      </div>

      {/* Карточка с заданием + подсказка */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
        <button
          type="button"
          onClick={() => setShowHint((v) => !v)}
          className={`flex w-full items-start justify-between gap-2 text-left ${FOCUS_RING}`}
          aria-expanded={showHint}
        >
          <span>
            <span className="block text-base font-medium text-stone-900 dark:text-stone-100">
              {sentence.ru}
            </span>
            <span className="mt-1 block text-xs text-stone-400">
              Составьте перевод из слов ниже
            </span>
          </span>
          <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-lg border border-stone-200 px-2 py-1 text-xs font-medium text-stone-600 dark:border-stone-700 dark:text-stone-300">
            <Lightbulb className="h-3.5 w-3.5" aria-hidden />
            Подсказка
            {showHint ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
            )}
          </span>
        </button>

        {showHint && (
          <div className="mt-3 rounded-xl bg-stone-50 p-3 text-sm dark:bg-stone-800/60">
            <p className="font-medium text-stone-800 dark:text-stone-100">
              {sentence.enText}
            </p>
            <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
              Структура:
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {hintParts.map(({ word, isArticle, isPreposition, index }) => (
                <span
                  key={`${word}-${index}`}
                  className={`rounded-md border px-1.5 py-0.5 text-xs ${
                    isArticle
                      ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950/40 dark:text-sky-200'
                      : isPreposition
                        ? 'border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-700 dark:bg-violet-950/40 dark:text-violet-200'
                        : 'border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200'
                  }`}
                  title={
                    isArticle
                      ? 'Артикль — ставится перед существительным'
                      : isPreposition
                        ? 'Предлог — ставится перед существительным/местоимением'
                        : undefined
                  }
                >
                  {word}
                </span>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-stone-400">
              Голубым — артикли, фиолетовым — предлоги. Они стоят перед словами, к которым относятся.
            </p>
          </div>
        )}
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
          {answer.map((word, idx) => (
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
                if (!drag) return;
                if (drag.from === 'answer') {
                  const fromIdx = Number(drag.id);
                  if (fromIdx === idx) return;
                  const next = [...answer];
                  const [moved] = next.splice(fromIdx, 1);
                  next.splice(idx, 0, moved as string);
                  setState({ ...state, answer: next });
                }
              }}
              onClick={() => handleAnswerClick(idx)}
              className={`cursor-grab rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 shadow-sm active:cursor-grabbing dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 ${FOCUS_RING}`}
            >
              {word}
            </button>
          ))}
        </div>
      </div>

      {/* Правильный порядок при провале (2-я ошибка) */}
      {feedback === 'failed' && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm dark:border-red-900/60 dark:bg-red-950/30">
          <p className="text-xs font-medium text-red-700 dark:text-red-300">
            Правильный порядок:
          </p>
          <p className="mt-1 font-medium text-stone-900 dark:text-stone-100">
            {sentence.enText}
          </p>
        </div>
      )}

      {/* Банк слов */}
      <div className="flex flex-wrap gap-2">
        {bankRemaining.map((word) => (
          <button
            key={word.id}
            type="button"
            draggable={feedback !== 'correct' && feedback !== 'failed'}
            onDragStart={() => {
              dragWordRef.current = { from: 'bank', id: word.id };
            }}
            onClick={() => handleBankClick(word)}
            className={`cursor-grab rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 shadow-sm active:cursor-grabbing dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 ${FOCUS_RING}`}
          >
            {word.text}
          </button>
        ))}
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
import React, { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  HelpCircle,
  Infinity as InfinityIcon,
  Loader2,
  Plus,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { CurriculumGrade } from '../services/storage';
import { GRADE6_CHAPTERS } from '../data/grade6Curriculum';
import { QUIZ_CHAPTER_NAMES } from '../data/quizzesAndProblems';
import { InfiniteGeneratedQuestion, generateInfiniteProblem } from '../data/infiniteProblemGenerator';

interface InfiniteQuestionsPanelProps {
  grade: CurriculumGrade;
  onAskTutor: (prompt: string, title: string, details: string) => void;
  onSolvedOne?: () => void;
}

function normVal(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/\s+/g, ' ');
}

export const InfiniteQuestionsPanel: React.FC<InfiniteQuestionsPanelProps> = ({
  grade,
  onAskTutor,
  onSolvedOne,
}) => {
  const [chapterChoice, setChapterChoice] = useState<number | 'all'>('all');
  const [aiType, setAiType] = useState<'mcq' | 'tf' | 'fill' | 'explain'>('mcq');
  const [current, setCurrent] = useState<InfiniteGeneratedQuestion>(() =>
    generateInfiniteProblem(grade, 'all')
  );
  const [userAnswer, setUserAnswer] = useState('');
  const [checked, setChecked] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [stats, setStats] = useState({ total: 0, correct: 0 });

  const chapters =
    grade === 'grade6'
      ? GRADE6_CHAPTERS.map((c) => ({ id: c.id, label: `فصل ${c.id}: ${c.shortTitle}` }))
      : Object.entries(QUIZ_CHAPTER_NAMES).map(([id, label]) => ({
          id: Number(id),
          label: `فصل ${id}: ${label}`,
        }));

  const isCorrect = (() => {
    const n = normVal(userAnswer);
    if (!n) return false;
    if (normVal(current.correctAnswer) === n) return true;
    return (current.acceptedAliases || []).some((a) => normVal(a) === n);
  })();

  const loadParametric = (nextCh: number | 'all' = chapterChoice) => {
    setAiError(null);
    setCurrent(generateInfiniteProblem(grade, nextCh));
    setUserAnswer('');
    setChecked(false);
    setShowHint(false);
  };

  const loadAiQuestion = async () => {
    setLoadingAi(true);
    setAiError(null);
    const chosenCh = chapterChoice === 'all' ? 1 : chapterChoice;
    const chosenName =
      chapters.find((c) => c.id === chosenCh)?.label ||
      (grade === 'grade6' ? 'فيزياء السادس العلمي' : 'فيزياء الثالث المتوسط');

    try {
      const res = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grade,
          chapterId: chosenCh,
          chapterName: chosenName,
          questionType: aiType,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        question?: InfiniteGeneratedQuestion;
        error?: string;
      };
      if (!res.ok || !data.question) {
        throw new Error(data.error || 'تعذّر توليد سؤال بالذكاء الاصطناعي.');
      }
      setCurrent(data.question);
      setUserAnswer('');
      setChecked(false);
      setShowHint(false);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'حدث خطأ أثناء توليد السؤال.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleCheck = () => {
    if (checked || current.type === 'explain') return;
    setChecked(true);
    const ok = isCorrect;
    setStats((s) => ({ total: s.total + 1, correct: s.correct + (ok ? 1 : 0) }));
    if (ok) onSolvedOne?.();
  };

  return (
    <div className="space-y-4">
      {/* Control Banner */}
      <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-[#0c1b30] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <InfinityIcon className="h-6 w-6 text-amber-400" />
            <div>
              <h2 className="text-base font-extrabold text-white">وضع الأسئلة اللانهائي</h2>
              <p className="text-[11px] text-slate-400">
                مسائل حسابية متجددة بلا حدود (دون إنترنت) + أسئلة جديدة مولّدة بالذكاء الاصطناعي
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-sky-500/20 bg-[#071120] px-3 py-1.5 text-xs font-bold text-sky-300">
            الإتقان: {stats.correct} / {stats.total}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={String(chapterChoice)}
            onChange={(e) => {
              const v = e.target.value === 'all' ? 'all' : Number(e.target.value);
              setChapterChoice(v);
              loadParametric(v);
            }}
            className="rounded-xl border border-sky-500/25 bg-[#071120] px-3 py-2 text-xs font-bold text-white"
          >
            <option value="all">جميع الفصول ({grade === 'grade6' ? 'السادس العلمي' : 'الثالث المتوسط'})</option>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <button
            onClick={() => loadParametric()}
            className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
          >
            <Plus className="h-3.5 w-3.5" />
            مسألة جديدة فوراً
          </button>

          <div className="flex items-center gap-1.5">
            <select
              value={aiType}
              onChange={(e) => setAiType(e.target.value as 'mcq' | 'tf' | 'fill' | 'explain')}
              className="rounded-xl border border-amber-500/30 bg-[#071120] px-2.5 py-2 text-xs font-bold text-amber-200"
            >
              <option value="mcq">اختيار من متعدد</option>
              <option value="tf">صح وخطأ</option>
              <option value="fill">فراغ</option>
              <option value="explain">تعليل</option>
            </select>
            <button
              onClick={() => void loadAiQuestion()}
              disabled={loadingAi}
              className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {loadingAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              سؤال ذكي جديد
            </button>
          </div>
        </div>

        {aiError && (
          <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            {aiError}
          </div>
        )}
      </div>

      {/* Active Infinite Question Card */}
      <article className="rounded-2xl border border-sky-500/25 bg-[#0c1b30] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-sky-500/15 px-2.5 py-1 font-bold text-sky-300">
              الفصل {current.chapterId}
            </span>
            {current.isAiGenerated && (
              <span className="rounded-md bg-amber-500/20 px-2.5 py-1 font-bold text-amber-300">
                مولّد بالذكاء الاصطناعي
              </span>
            )}
            {current.isInfiniteParametric && (
              <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-300">
                مسألة متجددة بأرقام عشوائية
              </span>
            )}
          </div>

          <button
            onClick={() =>
              onAskTutor(
                `أريد تلميحاً فقط (بدون الإجابة النهائية) لحل هذا السؤال:\n${current.prompt}`,
                `سؤال — الفصل ${current.chapterId}`,
                current.prompt
              )
            }
            className="flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 font-bold text-amber-200 hover:bg-amber-500/25"
          >
            <Bot className="h-3.5 w-3.5" />
            اسأل المساعد (تلميح بدون حل)
          </button>
        </div>

        <p className="text-base font-bold leading-relaxed text-white">{current.prompt}</p>

        {/* Answer Input */}
        {(current.type === 'mcq' || current.type === 'tf') && current.options && current.options.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {current.options.map((opt) => {
              const selected = userAnswer === opt;
              const isRightOpt = checked && normVal(opt) === normVal(current.correctAnswer);
              const isWrongSel = checked && selected && !isRightOpt;
              return (
                <button
                  key={opt}
                  onClick={() => !checked && setUserAnswer(opt)}
                  className={`rounded-xl border px-4 py-3 text-right text-sm font-bold transition ${
                    isRightOpt
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : isWrongSel
                        ? 'border-red-400 bg-red-500/20 text-red-200'
                        : selected
                          ? 'border-sky-400 bg-sky-500/20 text-white'
                          : 'border-sky-500/20 bg-[#071120] text-slate-200 hover:border-sky-400/50'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        ) : current.type === 'explain' ? (
          <textarea
            value={userAnswer}
            onChange={(e) => setUserAnswer(e.target.value)}
            rows={3}
            placeholder="اكتب تعليلك هنا ثم قارن بالإجابة النموذجية..."
            className="w-full rounded-xl border border-sky-500/25 bg-[#071120] p-3 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
          />
        ) : (
          <input
            type="text"
            value={userAnswer}
            onChange={(e) => setUserAnswer(e.target.value)}
            placeholder="اكتب إجابتك هنا (مثال: 12 أو 24.5)..."
            className="w-full max-w-sm rounded-xl border border-sky-500/25 bg-[#071120] px-4 py-2.5 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
          />
        )}

        {/* Hint */}
        {showHint && current.hint && (
          <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 p-3 text-xs text-sky-200">
            <strong>تلميح:</strong> {current.hint}
          </div>
        )}

        {/* Result */}
        {checked && (
          <div
            className={`rounded-xl border p-3.5 text-sm ${
              current.type === 'explain'
                ? 'border-sky-500/35 bg-sky-500/10 text-sky-100'
                : isCorrect
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-red-500/40 bg-red-500/15 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2 font-extrabold">
              {current.type === 'explain' ? (
                <span>الإجابة النموذجية:</span>
              ) : isCorrect ? (
                <>
                  <CheckCircle2 className="h-5 w-5" />
                  أحسنت! إجابة صحيحة
                </>
              ) : (
                <>
                  <XCircle className="h-5 w-5" />
                  الإجابة الصحيحة هي: {current.correctAnswer}
                </>
              )}
            </div>
            {current.type === 'explain' && <p className="mt-1.5 text-white">{current.correctAnswer}</p>}
            {current.explanation && <p className="mt-1.5 text-xs leading-relaxed opacity-95">{current.explanation}</p>}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {!checked ? (
            <button
              onClick={() => (current.type === 'explain' ? setChecked(true) : handleCheck())}
              disabled={current.type !== 'explain' && !userAnswer.trim()}
              className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40"
            >
              {current.type === 'explain' ? 'إظهار الإجابة النموذجية' : 'تحقق من إجابتي'}
            </button>
          ) : (
            <button
              onClick={() => loadParametric()}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400"
            >
              السؤال التالي ←
            </button>
          )}
          <button
            onClick={() => setShowHint((v) => !v)}
            className="flex items-center gap-1.5 rounded-xl border border-sky-500/25 bg-[#10243f] px-4 py-2.5 text-xs font-bold text-sky-200 hover:text-white"
          >
            <HelpCircle className="h-4 w-4" />
            {showHint ? 'إخفاء التلميح' : 'تلميح'}
          </button>
        </div>
      </article>
    </div>
  );
};

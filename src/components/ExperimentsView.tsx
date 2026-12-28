import React, { useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  Loader2,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { EXPERIMENTS_LIST, ExperimentCardData } from '../data/experiments';
import { GRADE6_ACTIVITIES, GRADE6_CHAPTERS } from '../data/grade6Curriculum';
import { CurriculumGrade } from '../services/storage';
import { useVoiceNarration } from '../hooks/useVoiceNarration';
import { DeviceMode } from './VirtualLabView';

interface ExperimentsViewProps {
  deviceMode: DeviceMode;
  grade: CurriculumGrade;
  completedIds: string[];
  selectedCard: ExperimentCardData | null;
  onSelectCard: (exp: ExperimentCardData | null) => void;
  onMarkComplete: (id: string) => void;
  onLaunchIn3D: (id: string) => void;
  onAskTutor: (prompt: string, title: string, details: string) => void;
}

const GRADE3_CHAPTER_LABELS: Record<number, string> = {
  1: 'الفصل 1: الكهربائية الساكنة',
  2: 'الفصل 2: المغناطيسية',
  3: 'الفصل 3: التيار الكهربائي',
  4: 'الفصل 4: البطارية و emf',
  5: 'الفصل 5: الطاقة والقدرة',
  6: 'الفصل 6: الكهربائية والمغناطيسية',
  7: 'الفصل 7: المحولة الكهربائية',
  8: 'الفصل 8: مصادر الطاقة',
  9: 'الفصل 9: فيزياء الجو والاتصالات',
};

export const ExperimentsView: React.FC<ExperimentsViewProps> = ({
  deviceMode,
  grade,
  completedIds,
  selectedCard,
  onSelectCard,
  onMarkComplete,
  onLaunchIn3D,
  onAskTutor,
}) => {
  const [filterMode, setFilterMode] = useState<'grouped' | 'extra' | number>('grouped');
  const [tryYourselfMode, setTryYourselfMode] = useState(true);
  const [revealedIds, setRevealedIds] = useState<string[]>([]);
  const voice = useVoiceNarration();

  const isSmart = deviceMode === 'smartboard';

  const sourceList = useMemo(
    () => (grade === 'grade6' ? GRADE6_ACTIVITIES : EXPERIMENTS_LIST),
    [grade]
  );

  const chapterIds = useMemo(
    () => [1, 2, 3, 4, 5, 6, 7, 8, 9],
    []
  );

  const chapterLabel = (ch: number) =>
    grade === 'grade6'
      ? GRADE6_CHAPTERS.find((c) => c.id === ch)?.title || `الفصل ${ch}`
      : GRADE3_CHAPTER_LABELS[ch] || `الفصل ${ch}`;

  const textbookExperiments = useMemo(
    () => sourceList.filter((e) => !e.isVisualReferenceExtra && e.chapterId >= 1),
    [sourceList]
  );
  const extraExperiments = useMemo(
    () =>
      grade === 'grade3'
        ? EXPERIMENTS_LIST.filter((e) => e.isVisualReferenceExtra || e.chapterId === 0)
        : [],
    [grade]
  );

  const groupedChapters = useMemo(() => {
    return chapterIds
      .map((ch) => ({
        chapterId: ch,
        title: chapterLabel(ch),
        items: textbookExperiments.filter((e) => e.chapterId === ch),
      }))
      .filter((g) => g.items.length > 0 && (filterMode === 'grouped' || filterMode === g.chapterId));
  }, [chapterIds, textbookExperiments, filterMode, grade]);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const resultsHidden = selectedCard ? tryYourselfMode && !revealedIds.includes(selectedCard.id) : false;

  const buildNarrationScript = (exp: ExperimentCardData) =>
    `${exp.title}. الهدف: ${exp.objective}. خطوات العمل: ${exp.steps.slice(0, 3).join(' ثم ')}. الاستنتاج: ${exp.conclusion}.`;

  const renderCard = (exp: ExperimentCardData) => {
    const done = completedIds.includes(exp.id);
    const isSpeaking = voice.speakingId === exp.id;
    const isLoading = voice.loadingId === exp.id;
    return (
      <article
        key={exp.id}
        className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 transition ${
          exp.isVisualReferenceExtra
            ? 'border-amber-500/35 bg-[#111c2d] hover:border-amber-400/60'
            : 'border-sky-500/20 bg-[#0c1b30] hover:border-sky-400/50'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span
              className={`font-bold ${
                exp.isVisualReferenceExtra
                  ? 'text-amber-400'
                  : exp.isAlternativeInteractive
                    ? 'text-teal-300'
                    : 'text-sky-400'
              }`}
            >
              {exp.isVisualReferenceExtra
                ? 'مرجع بصري (خارج الملزمة)'
                : exp.isAlternativeInteractive
                  ? `نشاط تفاعلي · فصل ${exp.chapterId}`
                  : `نشاط منهجي · فصل ${exp.chapterId}`}
            </span>
            <span className="text-slate-400">
              {exp.pageBook ? `ص ${exp.pageBook}` : grade === 'grade6' ? 'السادس العلمي' : 'إثرائي'}
            </span>
          </div>
          <h3 className="mt-1.5 text-base font-extrabold text-white">{exp.title}</h3>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-300">{exp.objective}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-sky-500/10 pt-2.5">
          <button
            type="button"
            onClick={() => onLaunchIn3D(exp.id)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-400 active:scale-[0.98] whitespace-nowrap"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            تشغيل 3D
          </button>
          <button
            type="button"
            onClick={() => onSelectCard(exp)}
            className="rounded-xl border border-sky-500/30 bg-[#10243f] px-3.5 py-2.5 text-xs font-bold text-sky-200 hover:bg-[#173358] active:scale-[0.98] whitespace-nowrap"
          >
            البطاقة
          </button>
          <button
            type="button"
            onClick={() =>
              isSpeaking ? voice.stop() : void voice.speakAi(exp.id, buildNarrationScript(exp))
            }
            disabled={isLoading}
            className={`rounded-xl border p-2.5 transition ${
              isSpeaking
                ? 'border-red-400/50 bg-red-500/20 text-red-200'
                : 'border-sky-500/30 bg-[#10243f] text-sky-300 hover:text-white'
            }`}
            title="شرح التجربة صوتياً"
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isSpeaking ? (
              <Square className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
          {done && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />}
        </div>
        {(isSpeaking || isLoading) && (
          <p className="text-[11px] font-semibold text-sky-300">
            {isLoading ? 'جارٍ تجهيز الشرح الصوتي...' : 'جارٍ تشغيل الشرح الصوتي... اضغط المربع للإيقاف'}
          </p>
        )}
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-5 animate-lab-enter">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-4">
        <div>
          <h1 className={`${isSmart ? 'text-2xl' : 'text-xl'} font-extrabold text-white`}>
            {grade === 'grade6'
              ? `أنشطة فيزياء السادس العلمي (${textbookExperiments.length} نشاطاً)`
              : 'تجارب الثالث المتوسط مفصولة حسب الفصول'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {grade === 'grade6'
              ? 'جميع الأنشطة العملية للفصول التسعة — الطبعة 11 (2025): المتسعات، الحث، AC، الموجات، البصريات، الحديثة والنسبية، الحالة الصلبة، الأطياف والليزر، النووية'
              : 'تجارب الملزمة المنهجية (الفصول 1–9) مفصولة تماماً عن المختبر الإثرائي (RC)'}
          </p>
        </div>

        <button
          onClick={() => setTryYourselfMode((v) => !v)}
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
            tryYourselfMode
              ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
              : 'border-sky-500/25 bg-[#071120] text-slate-300'
          }`}
        >
          {tryYourselfMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {tryYourselfMode ? 'وضع جرّب بنفسك: إخفاء النتائج' : 'إظهار النتائج مباشرة'}
        </button>
      </div>

      {(voice.error || voice.notice) && (
        <div
          className={`rounded-xl border px-4 py-2 text-xs ${
            voice.error
              ? 'border-red-500/35 bg-red-500/10 text-red-200'
              : 'border-sky-500/35 bg-sky-500/10 text-sky-200'
          }`}
        >
          {voice.error || voice.notice}
        </div>
      )}

      {/* Strict Separated Chapter Filter Strip */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setFilterMode('grouped')}
          className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
            filterMode === 'grouped' ? 'bg-sky-500 text-slate-950' : 'bg-[#0c1b30] text-slate-300'
          }`}
        >
          كل الفصول ({chapterIds.length})
        </button>
        {chapterIds.map((ch) => (
          <button
            key={ch}
            onClick={() => setFilterMode(ch)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
              filterMode === ch ? 'bg-sky-500 text-slate-950' : 'bg-[#0c1b30] text-slate-300'
            }`}
          >
            الفصل {ch}
          </button>
        ))}
        {grade === 'grade3' && (
          <button
            onClick={() => setFilterMode('extra')}
            className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
              filterMode === 'extra'
                ? 'border-amber-400 bg-amber-500 text-slate-950'
                : 'border-amber-500/30 bg-[#0c1b30] text-amber-300'
            }`}
          >
            إثرائي خارج الملزمة (RC)
          </button>
        )}
      </div>

      {filterMode !== 'extra' &&
        groupedChapters.map((group) => (
          <section key={group.chapterId} className="space-y-3">
            <div className="flex items-center justify-between border-b border-sky-500/20 pb-2">
              <h2 className="text-sm font-extrabold text-sky-300">{group.title}</h2>
              <span className="text-xs text-slate-400">
                {group.items.length} {group.items.length === 1 ? 'نشاط' : 'أنشطة'}
              </span>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{group.items.map(renderCard)}</div>
          </section>
        ))}

      {grade === 'grade3' && (filterMode === 'grouped' || filterMode === 'extra') && extraExperiments.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-amber-500/25 bg-[#091525] p-4">
          <div className="flex items-center justify-between border-b border-amber-500/20 pb-2">
            <h2 className="text-sm font-extrabold text-amber-300">
              مختبر إثرائي (مرجع بصري — خارج فهرس الملزمة)
            </h2>
            <span className="text-xs text-amber-400/80">غير محسوب ضمن تجارب الفصول</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{extraExperiments.map(renderCard)}</div>
        </section>
      )}

      {/* Experiment Detail Modal */}
      {selectedCard && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-sky-400/40 bg-[#0c1b30] p-4 sm:p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-sky-500/15 pb-3">
              <div>
                <p
                  className={`text-xs font-bold ${
                    selectedCard.isVisualReferenceExtra ? 'text-amber-400' : 'text-sky-400'
                  }`}
                >
                  {selectedCard.pageLabel}
                </p>
                <h2 className="mt-1 text-xl font-extrabold text-white">{selectedCard.title}</h2>
              </div>
              <button
                onClick={() => {
                  voice.stop();
                  onSelectCard(null);
                }}
                className="rounded-lg bg-[#10243f] p-2 text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Audio Narration + Ask AI Tutor bar */}
            <div className="mt-3 flex flex-wrap gap-2">
              {voice.speakingId === `modal-${selectedCard.id}` ? (
                <button
                  type="button"
                  onClick={voice.stop}
                  className="flex items-center gap-1.5 rounded-xl bg-red-500/20 px-3 py-1.5 text-xs font-bold text-red-200"
                >
                  <Square className="h-3.5 w-3.5" />
                  إيقاف الشرح الصوتي
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      void voice.speakAi(`modal-${selectedCard.id}`, buildNarrationScript(selectedCard))
                    }
                    disabled={voice.loadingId === `modal-${selectedCard.id}`}
                    className="flex items-center gap-1.5 rounded-xl bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/30"
                  >
                    {voice.loadingId === `modal-${selectedCard.id}` ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    شرح صوتي للتجربة
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      voice.speakBrowser(`modal-${selectedCard.id}`, buildNarrationScript(selectedCard))
                    }
                    className="rounded-xl bg-[#10243f] px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white"
                  >
                    قراءة سريعة (دون إنترنت)
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onAskTutor(
                    `ساعدني بفهم نشاط «${selectedCard.title}» دون إعطائي الاستنتاج النهائي مباشرة.`,
                    selectedCard.title,
                    selectedCard.objective
                  );
                }}
                className="flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
              >
                <Bot className="h-3.5 w-3.5" />
                اسأل المساعد الذكي
              </button>
            </div>
            {(voice.error || voice.notice) && (
              <div
                className={`mt-2 rounded-xl border px-3 py-1.5 text-xs ${
                  voice.error
                    ? 'border-red-500/35 bg-red-500/10 text-red-200'
                    : 'border-sky-500/35 bg-sky-500/10 text-sky-200'
                }`}
              >
                {voice.error || voice.notice}
              </div>
            )}

            <div className="mt-4 space-y-4 text-sm">
              <div>
                <h3 className="font-bold text-sky-400">الهدف من التجربة</h3>
                <p className="mt-1 text-slate-200">{selectedCard.objective}</p>
              </div>

              <div>
                <h3 className="font-bold text-sky-400">الأدوات والمواد</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedCard.tools.map((t, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg border border-sky-500/15 bg-[#071120] px-2.5 py-1 text-xs text-slate-200"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-bold text-sky-400">خطوات العمل</h3>
                <ol className="mt-1.5 list-decimal space-y-1.5 pr-5 text-slate-200">
                  {selectedCard.steps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              </div>

              {resultsHidden ? (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-center">
                  <Sparkles className="mx-auto h-6 w-6 text-amber-400" />
                  <p className="mt-2 text-sm font-bold text-amber-200">
                    جرّب التجربة في المختبر ثلاثي الأبعاد أولاً وتوقّع النتيجة!
                  </p>
                  <button
                    onClick={() => toggleReveal(selectedCard.id)}
                    className="mt-3 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    إظهار الملاحظة والاستنتاج والتفسير
                  </button>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-emerald-500/25 bg-[#071120] p-4">
                  <div>
                    <h4 className="text-xs font-bold text-emerald-400">الملاحظة</h4>
                    <p className="mt-1 text-slate-200">{selectedCard.observation}</p>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-amber-400">الاستنتاج</h4>
                    <p className="mt-1 text-slate-200">{selectedCard.conclusion}</p>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-sky-400">التفسير العلمي</h4>
                    <p className="mt-1 text-slate-300">{selectedCard.explanation}</p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  onClick={() => {
                    onLaunchIn3D(selectedCard.id);
                    onSelectCard(null);
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400"
                >
                  <FlaskConical className="h-4 w-4" />
                  نفّذها الآن في المختبر 3D
                </button>
                <button
                  onClick={() => onMarkComplete(selectedCard.id)}
                  className={`rounded-xl border px-4 py-2.5 text-sm font-bold ${
                    completedIds.includes(selectedCard.id)
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  {completedIds.includes(selectedCard.id) ? 'منجزة ✓' : 'تحديد كمنجزة'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

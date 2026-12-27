import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, FlaskConical, Sparkles, X } from 'lucide-react';
import { EXPERIMENTS_LIST, ExperimentCardData } from '../data/experiments';
import { DeviceMode } from './VirtualLabView';

interface ExperimentsViewProps {
  deviceMode: DeviceMode;
  completedIds: string[];
  selectedCard: ExperimentCardData | null;
  onSelectCard: (exp: ExperimentCardData | null) => void;
  onMarkComplete: (id: string) => void;
  onLaunchIn3D: (id: string) => void;
}

const CHAPTER_LABELS: Record<number, string> = {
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
  completedIds,
  selectedCard,
  onSelectCard,
  onMarkComplete,
  onLaunchIn3D,
}) => {
  const [filterMode, setFilterMode] = useState<'grouped' | 'extra' | number>('grouped');
  const [tryYourselfMode, setTryYourselfMode] = useState(true);
  const [revealedIds, setRevealedIds] = useState<string[]>([]);

  const isSmart = deviceMode === 'smartboard';

  const textbookExperiments = useMemo(
    () => EXPERIMENTS_LIST.filter((e) => !e.isVisualReferenceExtra && e.chapterId >= 1),
    []
  );
  const extraExperiments = useMemo(
    () => EXPERIMENTS_LIST.filter((e) => e.isVisualReferenceExtra || e.chapterId === 0),
    []
  );

  const groupedChapters = useMemo(() => {
    return [1, 2, 3, 4, 5, 6, 7, 8, 9]
      .map((ch) => ({
        chapterId: ch,
        title: CHAPTER_LABELS[ch],
        items: textbookExperiments.filter((e) => e.chapterId === ch),
      }))
      .filter((g) => g.items.length > 0 && (filterMode === 'grouped' || filterMode === g.chapterId));
  }, [textbookExperiments, filterMode]);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const resultsHidden = selectedCard ? tryYourselfMode && !revealedIds.includes(selectedCard.id) : false;

  const renderCard = (exp: ExperimentCardData) => {
    const done = completedIds.includes(exp.id);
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
                  ? `نشاط تفاعلي بديل · فصل ${exp.chapterId}`
                  : `تجربة منهجية · فصل ${exp.chapterId}`}
            </span>
            <span className="text-slate-400">{exp.pageBook ? `ص ${exp.pageBook}` : 'إثرائي'}</span>
          </div>
          <h3 className="mt-1.5 text-base font-extrabold text-white">{exp.title}</h3>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-300">{exp.objective}</p>
        </div>

        <div className="flex items-center gap-2 border-t border-sky-500/10 pt-2">
          <button
            onClick={() => onLaunchIn3D(exp.id)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            تشغيل 3D
          </button>
          <button
            onClick={() => onSelectCard(exp)}
            className="flex-1 rounded-xl border border-sky-500/25 bg-[#10243f] py-2 text-xs font-bold text-sky-200 hover:bg-[#173358]"
          >
            البطاقة الكاملة
          </button>
          {done && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />}
        </div>
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-5 animate-lab-enter">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-4">
        <div>
          <h1 className={`${isSmart ? 'text-2xl' : 'text-xl'} font-extrabold text-white`}>
            التجارب العملية مفصولة حسب الفصول
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            تجارب الملزمة المنهجية (الفصول 1–9) مفصولة تماماً عن المختبر الإثرائي (RC)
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

      {/* Strict Separated Chapter Filter Strip */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setFilterMode('grouped')}
          className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
            filterMode === 'grouped' ? 'bg-sky-500 text-slate-950' : 'bg-[#0c1b30] text-slate-300'
          }`}
        >
          كل الفصول (مرتّبة ومفصولة)
        </button>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((ch) => (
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
      </div>

      {/* Textbook Chapters — strictly separated sections */}
      {filterMode !== 'extra' &&
        groupedChapters.map((group) => (
          <section key={group.chapterId} className="space-y-3">
            <div className="flex items-center justify-between border-b border-sky-500/20 pb-2">
              <h2 className="text-sm font-extrabold text-sky-300">{group.title}</h2>
              <span className="text-xs text-slate-400">
                {group.items.length} {group.items.length === 1 ? 'تجربة' : 'تجارب'}
              </span>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{group.items.map(renderCard)}</div>
          </section>
        ))}

      {/* Enriching Visual Reference Section — completely separate */}
      {(filterMode === 'grouped' || filterMode === 'extra') && extraExperiments.length > 0 && (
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-sky-400/35 bg-[#0c1b30] p-5 shadow-2xl">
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
                onClick={() => onSelectCard(null)}
                className="rounded-lg bg-[#10243f] p-2 text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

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

import React, { useMemo, useState } from 'react';
import { Atom, Loader2, Search, Square, Volume2 } from 'lucide-react';
import {
  PHYSICISTS_LIST,
  PHYSICIST_CATEGORIES,
  PhysicistCategory,
} from '../data/physicists';
import { CurriculumGrade } from '../services/storage';
import { DeviceMode } from './VirtualLabView';
import { useVoiceNarration } from '../hooks/useVoiceNarration';

interface PhysicistsViewProps {
  deviceMode: DeviceMode;
  grade: CurriculumGrade;
}

export const PhysicistsView: React.FC<PhysicistsViewProps> = ({ deviceMode, grade }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<PhysicistCategory>('all');
  const [onlyCurrentGrade, setOnlyCurrentGrade] = useState(false);
  const voice = useVoiceNarration();
  const isSmart = deviceMode === 'smartboard';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PHYSICISTS_LIST.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (onlyCurrentGrade && !p.grades.includes(grade)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.englishName.toLowerCase().includes(q) ||
        p.unitOrLaw.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.contributions.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [search, category, onlyCurrentGrade, grade]);

  return (
    <div className="space-y-4">
      {/* Header & Search */}
      <div className="flex flex-col gap-3 rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className={`${isSmart ? 'text-2xl' : 'text-xl'} flex items-center gap-2 font-extrabold text-white`}>
            <Atom className="h-6 w-6 text-sky-400" />
            علماء الفيزياء وإسهاماتهم ({filtered.length})
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            تعرّف على العلماء الذين أسّسوا القوانين والوحدات في منهجي الثالث المتوسط والسادس العلمي
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute top-2.5 right-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن عالم أو قانون..."
              className="w-full rounded-xl border border-sky-500/25 bg-[#071120] py-2 pr-9 pl-3 text-xs text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
            />
          </div>
          <button
            onClick={() => setOnlyCurrentGrade((v) => !v)}
            className={`rounded-xl border px-3 py-2 text-xs font-bold whitespace-nowrap transition ${
              onlyCurrentGrade
                ? 'border-amber-400 bg-amber-500 text-slate-950'
                : 'border-sky-500/25 bg-[#071120] text-slate-300 hover:text-white'
            }`}
          >
            {grade === 'grade6' ? 'علماء السادس فقط' : 'علماء الثالث فقط'}
          </button>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {PHYSICIST_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setCategory(cat.id)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap ${
              category === cat.id
                ? 'bg-sky-500 text-slate-950'
                : 'border border-sky-500/15 bg-[#0c1b30] text-slate-300 hover:text-white'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {voice.error && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2 text-xs text-red-200">
          {voice.error}
        </div>
      )}

      {/* Physicists Grid */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((p) => {
          const narrationText = `${p.name}. ${p.summary} أبرز ما فعله: ${p.contributions.join(' ')} القانون أو الوحدة المرتبطة به: ${p.unitOrLaw}.`;
          const isSpeaking = voice.speakingId === p.id;
          const isLoading = voice.loadingId === p.id;
          return (
            <article
              key={p.id}
              className="flex flex-col justify-between rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-4 transition hover:border-sky-400/50"
            >
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-mono-num text-sm font-extrabold text-slate-950"
                    style={{ backgroundColor: p.accentColor }}
                  >
                    {p.englishName
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join('')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-extrabold text-white">{p.name}</h2>
                    <p className="text-[11px] text-slate-400">
                      {p.englishName} · {p.era}
                    </p>
                    <p className="text-[11px] text-sky-300">{p.nationality}</p>
                  </div>
                </div>

                <div className="rounded-xl border border-sky-500/15 bg-[#071120] px-3 py-2 text-xs font-bold text-amber-300">
                  {p.unitOrLaw}
                </div>

                <p className="text-xs leading-relaxed text-slate-200">{p.summary}</p>

                <ul className="list-disc space-y-1 pr-4 text-xs leading-relaxed text-slate-300">
                  {p.contributions.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-sky-500/15 pt-3">
                <div className="flex gap-1.5 text-[10px] font-bold">
                  {p.grades.includes('grade3') && (
                    <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-sky-300">الثالث المتوسط</span>
                  )}
                  {p.grades.includes('grade6') && (
                    <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-300">السادس العلمي</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {isSpeaking ? (
                    <button
                      onClick={voice.stop}
                      className="flex items-center gap-1 rounded-lg bg-red-500/20 px-2.5 py-1 text-[11px] font-bold text-red-200"
                    >
                      <Square className="h-3 w-3" />
                      إيقاف
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => void voice.speakAi(p.id, narrationText)}
                        disabled={isLoading}
                        className="flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/30"
                        title="شرح صوتي بالذكاء الاصطناعي"
                      >
                        {isLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Volume2 className="h-3 w-3" />}
                        صوت
                      </button>
                      <button
                        onClick={() => voice.speakBrowser(p.id, narrationText)}
                        className="rounded-lg bg-[#10243f] px-2 py-1 text-[10px] font-bold text-slate-300 hover:text-white"
                        title="قراءة سريعة دون إنترنت"
                      >
                        سريع
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

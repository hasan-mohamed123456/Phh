import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Calculator,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Loader2,
  PenTool,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  WifiOff,
} from 'lucide-react';
import {
  LawCalcTab,
  LawInputContext,
  buildLawBreakdown,
  generateLocalLawTutorReply,
} from '../engine/lawsTutorEngine';
import { PhysicsSolution } from '../engine/physicsEngine';
import { canCallBackendApi, resolveApiUrl } from '../services/api';
import { useVoiceNarration } from '../hooks/useVoiceNarration';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'ai' | 'local';
}

interface LawsMathTutorPanelProps {
  tab: LawCalcTab;
  solution: PhysicsSolution;
  inputs: Record<string, string | number | boolean | number[]>;
  onOpenWhiteboard?: () => void;
}

const QUICK_ACTIONS = [
  { id: 'math', label: 'اشرح خطوات الرياضيات ببساطة', prompt: 'اشرح لي خطوات الرياضيات والحساب (الأسس، القسمة، التربيع أو المقامات) لهذه المسألة ببساطة جداً لمستوى الثالث المتوسط.' },
  { id: 'units', label: 'ليش حوّلنا الوحدات؟', prompt: 'لماذا نحوّل الوحدات في هذا القانون وكيف أحوّلها بدون خطأ؟' },
  { id: 'physics', label: 'الفكرة الفيزيائية', prompt: 'شنو الفكرة الفيزيائية من هذا القانون بعبارة سهلة؟' },
  { id: 'mistakes', label: 'أخطاء شائعة بالوزاري', prompt: 'ما أكثر الأخطاء الشائعة التي يقع فيها الطلاب بالامتحان الوزاري في هذا القانون؟' },
  { id: 'practice', label: 'اعطني مسألة مشابهة', prompt: 'اعطني مسألة تدريبية مشابهة لمستوى الثالث المتوسط العراقي مع خطة الحل.' },
];

type GuideTab = 'chat' | 'math' | 'physics' | 'mistakes';

export const LawsMathTutorPanel: React.FC<LawsMathTutorPanelProps> = ({
  tab,
  solution,
  inputs,
  onOpenWhiteboard,
}) => {
  const [guideTab, setGuideTab] = useState<GuideTab>('chat');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCheckAnswer, setShowCheckAnswer] = useState(false);
  const [cloudNote, setCloudNote] = useState<string | null>(null);
  const voice = useVoiceNarration();
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const ctx: LawInputContext = useMemo(
    () => ({ tab, solution, inputs }),
    [tab, solution, inputs]
  );

  const breakdown = useMemo(() => buildLawBreakdown(ctx), [ctx]);

  useEffect(() => {
    setShowCheckAnswer(false);
    setCloudNote(null);
  }, [tab]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, loading]);

  const askAssistant = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || loading) return;

    setGuideTab('chat');
    setInput('');
    setCloudNote(null);

    const userMsg: ChatMsg = { id: `lu-${Date.now()}`, role: 'user', text: q };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    // Offline or packaged APK without remote API base -> instant local smart solver
    if (!canCallBackendApi()) {
      const localReply = generateLocalLawTutorReply(q, ctx);
      setMessages((prev) => [
        ...prev,
        { id: `la-${Date.now()}`, role: 'assistant', text: localReply, source: 'local' },
      ]);
      setCloudNote('يعمل المساعد الآن بالمحرك المحلي الذكي داخل التطبيق (دون حاجة للإنترنت).');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(resolveApiUrl('/api/laws/explain'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lawName: solution.lawName,
          lawFormula: solution.lawFormula,
          givens: solution.givens,
          conversions: solution.conversions,
          resultSummary: `${solution.resultValue} ${solution.resultUnit}`,
          question: q,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'تعذّر الوصول للمساعد السحابي');
      }

      setMessages((prev) => [
        ...prev,
        { id: `la-${Date.now()}`, role: 'assistant', text: data.reply!, source: 'ai' },
      ]);
    } catch (err) {
      const localReply = generateLocalLawTutorReply(q, ctx);
      setMessages((prev) => [
        ...prev,
        { id: `la-${Date.now()}`, role: 'assistant', text: localReply, source: 'local' },
      ]);
      setCloudNote(
        err instanceof Error
          ? `${err.message} — تم استخدام الشرح المحلي الذكي بدلاً منه.`
          : 'تم التحويل إلى الشرح المحلي الذكي تلقائياً.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="laws-smart-assistant"
      className="overflow-hidden rounded-2xl border border-amber-500/30 bg-[#0b192e] shadow-xl"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-500/15 bg-[#0f223d] px-4 py-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-md">
            <Bot className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold text-white sm:text-base">
              المساعد الذكي لقسم القوانين والمسائل
            </h2>
            <p className="truncate text-[11px] text-amber-300/90">
              يبسّط الخطوات الرياضية والفيزيائية لمستوى الثالث المتوسط (المنهج العراقي)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onOpenWhiteboard && (
            <button
              type="button"
              onClick={onOpenWhiteboard}
              className="flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25"
            >
              <PenTool className="h-3.5 w-3.5" />
              جرّب الحل على السبورة
            </button>
          )}
          {messages.length > 0 && guideTab === 'chat' && (
            <button
              type="button"
              onClick={() => {
                voice.stop();
                setMessages([]);
                setCloudNote(null);
              }}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/15 hover:text-red-300"
              title="مسح المحادثة"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-sky-500/15 bg-[#081526] px-3 py-2">
        {(
          [
            ['chat', 'اسأل المساعد', Sparkles],
            ['math', 'تبسيط الرياضيات', Calculator],
            ['physics', 'الفكرة والوحدات', Lightbulb],
            ['mistakes', 'أخطاء وزارية', AlertTriangle],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setGuideTab(id)}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
              guideTab === id
                ? 'bg-sky-500 text-slate-950'
                : 'bg-[#0c1b30] text-slate-300 hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="p-4">
        {guideTab === 'math' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-sky-500/20 bg-[#071120] p-3.5">
              <p className="text-xs font-extrabold text-sky-400">
                خدع وخطوات الرياضيات المبسطة لـ ({solution.lawName})
              </p>
              <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-200">
                {breakdown.mathTricks.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2 rounded-lg bg-[#0c1b30] p-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-sky-500/20 text-[11px] font-extrabold text-sky-300">
                      {idx + 1}
                    </span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <HelpCircle className="h-4 w-4" />
                تحدّي فهم سريع بأرقامك الحالية:
              </div>
              <p className="mt-1.5 text-xs font-semibold text-white">{breakdown.selfCheck.question}</p>
              {showCheckAnswer ? (
                <div className="mt-2 rounded-lg bg-[#071120]/80 p-2.5 text-xs text-emerald-200">
                  <p className="flex items-center gap-1 font-extrabold">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    الإجابة: {breakdown.selfCheck.answer}
                  </p>
                  <p className="mt-1 text-slate-300">{breakdown.selfCheck.reason}</p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCheckAnswer(true)}
                  className="mt-2 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  أظهر الجواب والتوضيح
                </button>
              )}
            </div>
          </div>
        )}

        {guideTab === 'physics' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-sky-500/20 bg-[#071120] p-3.5">
              <p className="text-xs font-extrabold text-amber-400">الفكرة الفيزيائية ببساطة</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{breakdown.physicalIdea}</p>
            </div>
            <div className="rounded-xl border border-sky-500/20 bg-[#071120] p-3.5">
              <p className="text-xs font-extrabold text-sky-400">لماذا نحوّل الوحدات بهذا الشكل؟</p>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-200 list-disc pr-4">
                {breakdown.unitWhy.map((u, i) => (
                  <li key={i}>{u}</li>
                ))}
              </ul>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
              {[
                ['m (ملي)', '× 10⁻³'],
                ['µ (مايكرو)', '× 10⁻⁶'],
                ['n (نانو)', '× 10⁻⁹'],
                ['cm ← m', '× 10⁻²'],
              ].map(([name, factor]) => (
                <div key={name} className="rounded-xl border border-sky-500/15 bg-[#0c1b30] p-2 text-center">
                  <p className="font-bold text-slate-300">{name}</p>
                  <p className="ltr-formula mt-0.5 font-bold text-amber-400">{factor}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {guideTab === 'mistakes' && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2.5">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
              <AlertTriangle className="h-4 w-4" />
              احذر من هذه الأخطاء الشائعة في الامتحان الوزاري:
            </p>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-100">
              {breakdown.commonMistakes.map((m, idx) => (
                <li key={idx} className="flex items-start gap-2 rounded-lg bg-[#071120]/70 p-2.5">
                  <span className="font-extrabold text-amber-400">!</span>
                  <span>{m}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {guideTab === 'chat' && (
          <div className="space-y-3">
            {/* Quick Action Buttons */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_ACTIONS.map((qa) => (
                <button
                  key={qa.id}
                  type="button"
                  disabled={loading}
                  onClick={() => void askAssistant(qa.prompt)}
                  className="rounded-xl border border-sky-500/25 bg-[#071120] px-3 py-1.5 text-[11px] font-bold text-sky-200 transition hover:border-amber-400/60 hover:bg-[#10243f] hover:text-white disabled:opacity-50"
                >
                  {qa.label}
                </button>
              ))}
            </div>

            {cloudNote && (
              <div className="flex items-center gap-2 rounded-xl border border-sky-500/25 bg-sky-500/10 px-3 py-2 text-[11px] text-sky-200">
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>{cloudNote}</span>
              </div>
            )}

            {/* Chat History */}
            <div className="max-h-[300px] space-y-2.5 overflow-y-auto rounded-xl border border-sky-500/15 bg-[#071120] p-3">
              {messages.length === 0 ? (
                <div className="space-y-2 py-2 text-xs leading-relaxed text-slate-300">
                  <p className="font-bold text-amber-300">
                    أهلاً بك! أنا مرتبط مباشرة بقانون «{solution.lawName}» وبأرقامك الحالية.
                  </p>
                  <p>
                    اسألني أي سؤال رياضياتي أو فيزيائي مثل: «شلون أوحّد المقامات؟»، «منين إجت 10⁻¹⁹ بالبسط؟»، «ليش حوّلنا الدقائق للثواني؟» أو اضغط أحد الأزرار أعلاه لأشرح لك فوراً.
                  </p>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.role === 'user' ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                        m.role === 'user'
                          ? 'bg-sky-500 font-bold text-slate-950'
                          : 'border border-sky-500/25 bg-[#0f223d] text-slate-100'
                      }`}
                    >
                      {m.text}
                      {m.role === 'assistant' && (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-sky-500/15 pt-1.5">
                          <div className="flex items-center gap-1.5">
                            {voice.speakingId === m.id ? (
                              <button
                                type="button"
                                onClick={voice.stop}
                                className="flex items-center gap-1 rounded-lg bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-200"
                              >
                                <Square className="h-3 w-3" />
                                إيقاف
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void voice.speakAi(m.id, m.text)}
                                className="flex items-center gap-1 rounded-lg bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/30"
                              >
                                {voice.loadingId === m.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Volume2 className="h-3 w-3" />
                                )}
                                استمع للشرح
                              </button>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400">
                            {m.source === 'ai' ? 'مساعد ذكي سحابي' : 'محرك محلي فوري'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-sky-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  يحضر المساعد شرحاً مبسطاً للخطوات...
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Free-text Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void askAssistant(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="اسأل عن أي خطوة رياضياتية أو فيزيائية..."
                className="flex-1 rounded-xl border border-sky-500/25 bg-[#071120] px-3 py-2.5 text-xs text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 transition hover:bg-amber-400 disabled:opacity-40"
                title="إرسال"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
};

import React, { useEffect, useState } from 'react';
import {
  Award,
  Calculator,
  Download,
  Eye,
  FlaskConical,
  Monitor,
  Presentation,
  Smartphone,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { DeviceMode, VirtualLabView } from './components/VirtualLabView';
import { ExperimentsView } from './components/ExperimentsView';
import { LawsCalculatorView } from './components/LawsCalculatorView';
import { DiagramsView } from './components/DiagramsView';
import { QuizzesView } from './components/QuizzesView';
import { ExperimentCardData } from './data/experiments';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  QuizAttempt,
  StudentProgress,
  loadProgress,
  saveProgress,
} from './services/storage';

type AppTab = 'lab' | 'experiments' | 'laws' | 'diagrams' | 'quizzes';

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'lab', label: 'المختبر', icon: FlaskConical },
  { id: 'experiments', label: 'التجارب', icon: Sparkles },
  { id: 'laws', label: 'القوانين', icon: Calculator },
  { id: 'diagrams', label: 'الرسومات', icon: Eye },
  { id: 'quizzes', label: 'الاختبارات', icon: Award },
];

function detectInitialDeviceMode(): DeviceMode {
  if (typeof window === 'undefined') return 'desktop';
  if (window.innerWidth < 768) return 'mobile';
  if (window.innerWidth >= 1600) return 'smartboard';
  return 'desktop';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('lab');
  const [deviceMode, setDeviceMode] = useState<DeviceMode>(detectInitialDeviceMode);
  const [activeExperimentId, setActiveExperimentId] = useState<string>('circuit_rc_visual');
  const [selectedExperimentCard, setSelectedExperimentCard] = useState<ExperimentCardData | null>(null);
  const [progress, setProgress] = useState<StudentProgress>({
    completedExperiments: [],
    viewedChapters: [1],
    quizAttempts: [],
    reports: [],
    solvedProblems: 0,
    streakDays: 1,
    lastActiveIso: new Date().toISOString(),
    studentName: 'طالب الثالث المتوسط',
  });
  const [loaded, setLoaded] = useState(false);

  const { canInstall, isOnline, installApp } = usePWAInstall();

  useEffect(() => {
    let active = true;
    loadProgress().then((data) => {
      if (active) {
        setProgress(data);
        setLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    void saveProgress(progress);
  }, [progress, loaded]);

  const markExperimentComplete = (id: string) => {
    setProgress((prev) =>
      prev.completedExperiments.includes(id)
        ? prev
        : { ...prev, completedExperiments: [...prev.completedExperiments, id] }
    );
  };

  const handleRecordQuizAttempt = (attempt: QuizAttempt) => {
    setProgress((prev) => ({
      ...prev,
      quizAttempts: [...prev.quizAttempts, attempt],
    }));
  };

  const handleProblemSolved = () => {
    setProgress((prev) => ({
      ...prev,
      solvedProblems: prev.solvedProblems + 1,
    }));
  };

  const handleLaunchLab = (experimentId: string) => {
    setActiveExperimentId(experimentId);
    setActiveTab('lab');
  };

  const handleOpenExperimentCard = (exp: ExperimentCardData) => {
    setSelectedExperimentCard(exp);
    setActiveTab('experiments');
  };

  const isMobile = deviceMode === 'mobile';
  const isSmart = deviceMode === 'smartboard';

  return (
    <div dir="rtl" className="flex min-h-screen flex-col bg-[#071120] text-slate-100">
      {/* Clean Single-Line Header (without الفهرس or إنجازاتي) */}
      <header className="sticky top-0 z-40 border-b border-sky-500/20 bg-[#081526]/95 no-print">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-3 py-2.5 md:px-5">
          <button
            onClick={() => setActiveTab('lab')}
            className="flex shrink-0 items-center gap-2.5 text-right whitespace-nowrap"
          >
            <img src="/icon.svg" alt="PHYSICS LAB 3" className="h-8 w-8 rounded-lg" />
            <div>
              <p className="font-mono-num text-sm font-extrabold tracking-wide text-white leading-none">
                PHYSICS LAB 3
              </p>
              <p className="text-[10px] font-semibold text-sky-400">فيزياء الثالث المتوسط</p>
            </div>
          </button>

          {!isMobile && (
            <nav className="hidden items-center gap-1 overflow-x-auto md:flex">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                      isSmart ? 'px-4 py-2.5 text-sm' : 'px-3.5 py-2 text-xs'
                    } ${
                      active
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 hover:bg-[#10243f] hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          <div className="flex shrink-0 items-center gap-2">
            {canInstall && (
              <button
                onClick={() => void installApp()}
                className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                تثبيت
              </button>
            )}

            <div
              className="flex items-center rounded-xl border border-sky-500/20 bg-[#071120] p-0.5"
              aria-label="وضع عرض الجهاز"
            >
              {(
                [
                  ['desktop', Monitor, 'وضع الكمبيوتر'],
                  ['smartboard', Presentation, 'وضع الشاشة الذكية'],
                  ['mobile', Smartphone, 'وضع الهاتف'],
                ] as const
              ).map(([mode, Icon, label]) => (
                <button
                  key={mode}
                  onClick={() => setDeviceMode(mode)}
                  title={label}
                  className={`rounded-lg p-1.5 transition ${
                    deviceMode === mode
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {!isOnline && (
        <div className="flex items-center justify-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs font-semibold text-amber-200 no-print">
          <WifiOff className="h-3.5 w-3.5" />
          وضع دون إنترنت — جميع التجارب والاختبارات محفوظة محلياً
        </div>
      )}

      <main
        className={`mx-auto w-full flex-1 px-3 py-4 md:px-5 md:py-5 ${
          isSmart ? 'max-w-[1720px]' : isMobile ? 'max-w-lg pb-24' : 'max-w-[1520px]'
        } ${isMobile ? '' : 'pb-20 md:pb-6'}`}
      >
        {activeTab === 'lab' && (
          <VirtualLabView
            activeExperimentId={activeExperimentId}
            onSelectExperiment={setActiveExperimentId}
            deviceMode={deviceMode}
            completedIds={progress.completedExperiments}
            onMarkComplete={markExperimentComplete}
            onOpenExperimentCard={handleOpenExperimentCard}
          />
        )}

        {activeTab === 'experiments' && (
          <ExperimentsView
            deviceMode={deviceMode}
            completedIds={progress.completedExperiments}
            selectedCard={selectedExperimentCard}
            onSelectCard={setSelectedExperimentCard}
            onMarkComplete={markExperimentComplete}
            onLaunchIn3D={handleLaunchLab}
          />
        )}

        {activeTab === 'laws' && (
          <LawsCalculatorView deviceMode={deviceMode} onProblemSolved={handleProblemSolved} />
        )}

        {activeTab === 'diagrams' && <DiagramsView deviceMode={deviceMode} />}

        {activeTab === 'quizzes' && (
          <QuizzesView
            deviceMode={deviceMode}
            recentAttempts={progress.quizAttempts}
            onRecordAttempt={handleRecordQuizAttempt}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className={`fixed right-0 bottom-0 left-0 z-40 border-t border-sky-500/20 bg-[#081526]/95 px-2 py-1.5 no-print ${
          isMobile ? 'flex' : 'flex md:hidden'
        }`}
      >
        <div className="flex w-full items-center justify-around gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex min-w-[54px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[10px] font-bold transition ${
                  active ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

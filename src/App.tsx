import React, { useCallback, useEffect, useState } from 'react';
import {
  Atom,
  Award,
  Bot,
  Calculator,
  Download,
  Eye,
  FlaskConical,
  Monitor,
  PenTool,
  Presentation,
  Settings,
  Smartphone,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { DeviceMode, VirtualLabView } from './components/VirtualLabView';
import { ExperimentsView } from './components/ExperimentsView';
import { LawsCalculatorView } from './components/LawsCalculatorView';
import { DiagramsView } from './components/DiagramsView';
import { QuizzesView } from './components/QuizzesView';
import { PhysicistsView } from './components/PhysicistsView';
import { SettingsModal } from './components/SettingsModal';
import { AITutorDrawer, TutorContextInfo } from './components/AITutorDrawer';
import { WhiteboardModal } from './components/WhiteboardModal';
import { ExperimentCardData } from './data/experiments';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  CurriculumGrade,
  QuizAttempt,
  StudentProgress,
  loadProgress,
  saveProgress,
} from './services/storage';

type AppTab = 'lab' | 'experiments' | 'laws' | 'diagrams' | 'physicists' | 'quizzes';

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'lab', label: 'المختبر', icon: FlaskConical },
  { id: 'experiments', label: 'التجارب', icon: Sparkles },
  { id: 'laws', label: 'القوانين', icon: Calculator },
  { id: 'diagrams', label: 'الرسومات', icon: Eye },
  { id: 'physicists', label: 'العلماء', icon: Atom },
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
  const [activeExperimentId, setActiveExperimentId] = useState<string>('circuit_ohms_law');
  const [labLaunchSeq, setLabLaunchSeq] = useState(0);
  const [selectedExperimentCard, setSelectedExperimentCard] = useState<ExperimentCardData | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [whiteboardOpen, setWhiteboardOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorPrefill, setTutorPrefill] = useState<string | null>(null);
  const [tutorContext, setTutorContext] = useState<TutorContextInfo>({
    title: 'المختبر الفيزيائي التفاعلي',
    details: 'فيزياء المنهج العراقي',
  });
  const [progress, setProgress] = useState<StudentProgress>({
    completedExperiments: [],
    viewedChapters: [1],
    quizAttempts: [],
    reports: [],
    solvedProblems: 0,
    streakDays: 1,
    lastActiveIso: new Date().toISOString(),
    studentName: 'طالب الثالث المتوسط',
    curriculumGrade: 'grade3',
  });
  const [loaded, setLoaded] = useState(false);

  const { canInstall, isOnline, installApp } = usePWAInstall();

  useEffect(() => {
    let active = true;
    loadProgress().then((data) => {
      if (active) {
        setProgress({
          ...data,
          curriculumGrade: data.curriculumGrade === 'grade6' ? 'grade6' : 'grade3',
        });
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

  const grade: CurriculumGrade = progress.curriculumGrade || 'grade3';

  const handleChangeGrade = (nextGrade: CurriculumGrade) => {
    setSelectedExperimentCard(null);
    setProgress((prev) => ({
      ...prev,
      curriculumGrade: nextGrade,
      studentName: nextGrade === 'grade6' ? 'طالب السادس العلمي' : 'طالب الثالث المتوسط',
    }));
  };

  const handleResetProgress = () => {
    setProgress((prev) => ({
      completedExperiments: [],
      viewedChapters: [1],
      quizAttempts: [],
      reports: [],
      solvedProblems: 0,
      streakDays: 1,
      lastActiveIso: new Date().toISOString(),
      studentName: prev.curriculumGrade === 'grade6' ? 'طالب السادس العلمي' : 'طالب الثالث المتوسط',
      curriculumGrade: prev.curriculumGrade,
    }));
  };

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
    setLabLaunchSeq((s) => s + 1);
    setActiveTab('lab');
  };

  const handleOpenExperimentCard = (exp: ExperimentCardData) => {
    setSelectedExperimentCard(exp);
    setActiveTab('experiments');
  };

  const handleAskTutor = useCallback((prompt: string, title: string, details: string) => {
    setTutorContext({ title, details });
    setTutorPrefill(prompt);
    setTutorOpen(true);
  }, []);

  const handleLabContextChange = useCallback((title: string, details: string) => {
    setTutorContext({ title, details });
  }, []);

  const isMobile = deviceMode === 'mobile';
  const isSmart = deviceMode === 'smartboard';

  return (
    <div dir="rtl" className="flex min-h-screen flex-col bg-[#071120] text-slate-100">
      {/* Clean Single-Line Header */}
      <header className="sticky top-0 z-40 border-b border-sky-500/20 bg-[#081526] shadow-md no-print">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-2.5 md:px-5">
          <button
            onClick={() => setActiveTab('lab')}
            className="flex shrink-0 items-center gap-2.5 text-right whitespace-nowrap"
          >
            <img src="/icon-192.png" alt="PHYSICS LAB" className="h-8 w-8 rounded-lg shadow-sm" />
            <div>
              <p className="font-mono-num text-sm font-extrabold tracking-wide text-white leading-none">
                PHYSICS LAB <span className="text-[10px] font-bold text-sky-400">v1.2</span>
              </p>
              <p className={`text-[10px] font-semibold ${grade === 'grade6' ? 'text-amber-400' : 'text-sky-400'}`}>
                {grade === 'grade6' ? 'فيزياء السادس العلمي' : 'فيزياء الثالث المتوسط'}
              </p>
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
                      isSmart ? 'px-4 py-2.5 text-sm' : 'px-3 py-2 text-xs'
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

          <div className="flex shrink-0 items-center gap-1.5">
            {canInstall && (
              <button
                onClick={() => void installApp()}
                className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-2.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                تثبيت
              </button>
            )}

            <button
              onClick={() => setWhiteboardOpen(true)}
              title="السبورة التفاعلية"
              className="flex items-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/15 px-2 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25 whitespace-nowrap"
            >
              <PenTool className="h-4 w-4 text-sky-400" />
              <span className="hidden lg:inline">السبورة</span>
            </button>

            <button
              onClick={() => setTutorOpen(true)}
              title="المساعد الذكي"
              className="flex md:hidden items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 px-2 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
            >
              <Bot className="h-4 w-4 text-amber-400" />
            </button>

            <button
              onClick={() => setSettingsOpen(true)}
              title="الإعدادات واختيار المنهج (الثالث / السادس)"
              className="flex items-center gap-1 rounded-xl border border-sky-500/25 bg-[#0c1b30] px-2 py-1.5 text-xs font-bold text-slate-200 hover:border-sky-400 hover:text-white whitespace-nowrap"
            >
              <Settings className="h-4 w-4 text-sky-400" />
              <span className="hidden sm:inline">{grade === 'grade6' ? 'السادس' : 'الثالث'}</span>
            </button>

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
          isSmart ? 'max-w-[1720px]' : isMobile ? 'max-w-lg pb-28' : 'max-w-[1520px]'
        } ${isMobile ? '' : 'pb-24 md:pb-6'}`}
      >
        {activeTab === 'lab' && (
          <VirtualLabView
            activeExperimentId={activeExperimentId}
            onSelectExperiment={setActiveExperimentId}
            launchSeq={labLaunchSeq}
            deviceMode={deviceMode}
            grade={grade}
            completedIds={progress.completedExperiments}
            onMarkComplete={markExperimentComplete}
            onOpenExperimentCard={handleOpenExperimentCard}
            onAskTutor={handleAskTutor}
            onContextChange={handleLabContextChange}
          />
        )}

        {activeTab === 'experiments' && (
          <ExperimentsView
            deviceMode={deviceMode}
            grade={grade}
            completedIds={progress.completedExperiments}
            selectedCard={selectedExperimentCard}
            onSelectCard={setSelectedExperimentCard}
            onMarkComplete={markExperimentComplete}
            onLaunchIn3D={handleLaunchLab}
            onAskTutor={handleAskTutor}
          />
        )}

        {activeTab === 'laws' && (
          <LawsCalculatorView
            deviceMode={deviceMode}
            onProblemSolved={handleProblemSolved}
            onOpenWhiteboard={() => setWhiteboardOpen(true)}
          />
        )}

        {activeTab === 'diagrams' && <DiagramsView deviceMode={deviceMode} />}

        {activeTab === 'physicists' && (
          <PhysicistsView deviceMode={deviceMode} grade={grade} />
        )}

        {activeTab === 'quizzes' && (
          <QuizzesView
            deviceMode={deviceMode}
            grade={grade}
            recentAttempts={progress.quizAttempts}
            onRecordAttempt={handleRecordQuizAttempt}
            onAskTutor={handleAskTutor}
            onProblemSolved={handleProblemSolved}
          />
        )}
      </main>

      {/* Floating AI Tutor Launch Button (desktop only so mobile 3D bench stays unobstructed) */}
      {!tutorOpen && (
        <button
          onClick={() => setTutorOpen(true)}
          title="المساعد الذكي (تلميحات وإرشادات بدون إعطاء الحل النهائي)"
          className="fixed bottom-5 left-5 z-40 hidden md:flex items-center gap-2 rounded-2xl border border-amber-400/50 bg-[#0b1f3a] px-3.5 py-2.5 text-xs font-extrabold text-amber-200 shadow-2xl transition hover:bg-[#13325c] no-print"
        >
          <Bot className="h-4 w-4 text-amber-400" />
          <span>المساعد الذكي</span>
        </button>
      )}

      {/* AI Socratic Tutor Drawer */}
      <AITutorDrawer
        open={tutorOpen}
        onClose={() => setTutorOpen(false)}
        grade={grade}
        context={tutorContext}
        prefillQuestion={tutorPrefill}
        onConsumePrefill={() => setTutorPrefill(null)}
      />

      {/* Settings Modal (Grade 3 / Grade 6 Switcher & Device Mode) */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        grade={grade}
        onChangeGrade={handleChangeGrade}
        deviceMode={deviceMode}
        onChangeDeviceMode={setDeviceMode}
        onResetProgress={handleResetProgress}
      />

      {/* Interactive Multi-color Whiteboard */}
      <WhiteboardModal
        open={whiteboardOpen}
        onClose={() => setWhiteboardOpen(false)}
        titleHint={tutorContext.title}
      />

      {/* Bottom Bar for Developers (الشريط اللي جوة) */}
      <div className="border-t border-sky-500/20 bg-[#060f1c] py-2 px-4 text-center text-xs text-slate-300 no-print pb-16 md:pb-2">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-center gap-2">
          <span className="text-slate-400">إعداد المطورين:</span>
          <span className="font-extrabold text-white">باقر احمد · مصطفى عبد موسى · حسن محمد</span>
          <span className="hidden sm:inline text-sky-500">|</span>
          <span className="text-slate-400">بإشراف:</span>
          <span className="font-extrabold text-amber-400">الأستاذ أحمد إبراهيم</span>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className={`fixed right-0 bottom-0 left-0 z-40 border-t border-sky-500/20 bg-[#081526] px-1 py-1.5 shadow-[0_-6px_20px_rgba(0,0,0,0.45)] no-print ${
          isMobile ? 'flex' : 'flex md:hidden'
        }`}
      >
        <div className="flex w-full items-center justify-around gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex min-w-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[10px] font-bold transition ${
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

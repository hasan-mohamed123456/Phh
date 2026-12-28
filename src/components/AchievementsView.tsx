import React, { useRef, useState } from 'react';
import { Award, Download, Monitor, RotateCcw, Smartphone, Upload } from 'lucide-react';
import { EXPERIMENTS_LIST } from '../data/experiments';
import { StudentProgress } from '../services/storage';
import { DeviceMode } from './VirtualLabView';

interface AchievementsViewProps {
  deviceMode: DeviceMode;
  progress: StudentProgress;
  onUpdateStudentName: (name: string) => void;
  onImportProgress: (data: StudentProgress) => void;
  onResetProgress: () => void;
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  deviceMode,
  progress,
  onUpdateStudentName,
  onImportProgress,
  onResetProgress,
}) => {
  const [nameInput, setNameInput] = useState(progress.studentName);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const isSmart = deviceMode === 'smartboard';

  const labPct = Math.round((progress.completedExperiments.length / EXPERIMENTS_LIST.length) * 100);
  const chapPct = Math.round((progress.viewedChapters.length / 9) * 100);

  const exportBackup = () => {
    try {
      const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `physics-lab-3-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice({ type: 'ok', text: 'تم تصدير ملف النسخة الاحتياطية بنجاح لنقله بين الأجهزة.' });
    } catch {
      setNotice({ type: 'err', text: 'تعذّر إنشاء ملف النسخة الاحتياطية.' });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<StudentProgress>;
      if (!Array.isArray(parsed.completedExperiments) || !Array.isArray(parsed.viewedChapters)) {
        throw new Error('invalid');
      }
      onImportProgress({
        completedExperiments: parsed.completedExperiments,
        viewedChapters: parsed.viewedChapters,
        quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
        solvedProblems: Number(parsed.solvedProblems) || 0,
        streakDays: Number(parsed.streakDays) || 1,
        lastActiveIso: new Date().toISOString(),
        studentName: typeof parsed.studentName === 'string' && parsed.studentName.trim() ? parsed.studentName : progress.studentName,
        curriculumGrade: parsed.curriculumGrade === 'grade6' ? 'grade6' : progress.curriculumGrade || 'grade3',
      });
      setNotice({ type: 'ok', text: 'تم استيراد تقدم الطالب بنجاح من الملف الاحتياطي.' });
    } catch {
      setNotice({ type: 'err', text: 'ملف النسخة الاحتياطية غير صالح.' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-5 animate-lab-enter">
      <div className="rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-4">
        <h1 className={`${isSmart ? 'text-2xl' : 'text-xl'} flex items-center gap-2 font-extrabold text-white`}>
          <Award className="h-6 w-6 text-amber-400" />
          إنجازاتي ومزامنة الأجهزة
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          تُحفظ بياناتك محلياً دون إنترنت (IndexedDB)، ويمكنك نقلها لأي جهاز آخر عبر ملف JSON
        </p>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-red-500/40 bg-red-500/10 text-red-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-4">
          <p className="text-xs text-slate-400">التجارب المنجزة</p>
          <p className="font-mono-num mt-1 text-2xl font-extrabold text-sky-400">
            {progress.completedExperiments.length} / {EXPERIMENTS_LIST.length}
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#071120]">
            <div className="h-full bg-sky-500" style={{ width: `${labPct}%` }} />
          </div>
        </div>
        <div className="rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-4">
          <p className="text-xs text-slate-400">الفصول التي تمت زيارتها</p>
          <p className="font-mono-num mt-1 text-2xl font-extrabold text-emerald-400">
            {progress.viewedChapters.length} / 9
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#071120]">
            <div className="h-full bg-emerald-500" style={{ width: `${chapPct}%` }} />
          </div>
        </div>
        <div className="rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-4">
          <p className="text-xs text-slate-400">المسائل المحلولة</p>
          <p className="font-mono-num mt-1 text-2xl font-extrabold text-amber-400">{progress.solvedProblems}</p>
        </div>
        <div className="rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-4">
          <p className="text-xs text-slate-400">محاولات الاختبارات</p>
          <p className="font-mono-num mt-1 text-2xl font-extrabold text-purple-400">{progress.quizAttempts.length}</p>
        </div>
      </div>

      {/* Student Profile & JSON Backup Sync */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-5">
          <h2 className="text-base font-bold text-white">بيانات الطالب والنسخ الاحتياطي</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="flex-1 rounded-xl border border-sky-500/25 bg-[#071120] px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
              placeholder="اسم الطالب"
            />
            <button
              onClick={() => {
                onUpdateStudentName(nameInput.trim() || 'طالب الثالث المتوسط');
                setNotice({ type: 'ok', text: 'تم حفظ اسم الطالب.' });
              }}
              className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
            >
              حفظ
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 pt-2">
            <button
              onClick={exportBackup}
              className="flex items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/15 py-2.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
            >
              <Download className="h-4 w-4" />
              تصدير نسخة احتياطية (JSON)
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 py-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Upload className="h-4 w-4" />
              استيراد تقدم من جهاز آخر
            </button>
            <input ref={fileRef} type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
          </div>

          <div className="pt-2 border-t border-sky-500/15">
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-1.5 text-xs text-red-300 hover:text-red-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                إعادة ضبط جميع البيانات المحلية
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-red-300">هل أنت متأكد؟</span>
                <button
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                    setNotice({ type: 'ok', text: 'تم تصفير سجل الإنجازات.' });
                  }}
                  className="rounded-lg bg-red-500 px-3 py-1 text-xs font-bold text-white"
                >
                  نعم، صفّر
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg bg-[#071120] px-3 py-1 text-xs text-slate-300"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Cross-Platform Android & Windows Summary */}
        <section className="space-y-3 rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-5">
          <h2 className="text-base font-bold text-white">تشغيل التطبيق على Android و Windows</h2>
          <p className="text-xs leading-relaxed text-slate-300">
            تم تجهيز ملفات الإعداد الكاملة لبناء حزم مستقلة تعمل دون إنترنت في ملف{' '}
            <span className="font-mono-num text-sky-300">BUILD_ANDROID_WINDOWS.md</span>.
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl bg-[#071120] p-3">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <Smartphone className="h-4 w-4" />
                Android (Capacitor)
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                الإعداد جاهز في capacitor.config.ts لتوليد APK عبر Android Studio.
              </p>
            </div>
            <div className="rounded-xl bg-[#071120] p-3">
              <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
                <Monitor className="h-4 w-4" />
                Windows (Tauri)
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                الإعداد جاهز في src-tauri/tauri.conf.json لتوليد EXE خفيف لنظام Windows.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Quiz History */}
      <section className="rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-5">
        <h2 className="text-base font-bold text-white">سجل الاختبارات الأخيرة</h2>
        {progress.quizAttempts.length === 0 ? (
          <p className="mt-2 text-xs text-slate-400">لم تُسجَّل محاولات اختبار بعد.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {progress.quizAttempts.slice(-6).reverse().map((att) => (
              <div
                key={att.id}
                className="flex items-center justify-between rounded-xl bg-[#071120] px-4 py-2.5 text-xs"
              >
                <span className="font-bold text-slate-200">
                  {att.chapterId === 'ministerial' ? 'التحدي الوزاري / شامل' : `الفصل ${att.chapterId}`}
                </span>
                <span className="font-mono-num font-bold text-sky-400">
                  {att.score} / {att.total}
                </span>
                <span className="text-slate-400">{new Date(att.dateIso).toLocaleDateString('ar-IQ')}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

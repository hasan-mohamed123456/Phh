import React, { useState } from 'react';
import {
  BookOpen,
  GraduationCap,
  Monitor,
  Presentation,
  RotateCcw,
  Settings,
  Smartphone,
  X,
} from 'lucide-react';
import { CurriculumGrade } from '../services/storage';
import { DeviceMode } from './VirtualLabView';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  grade: CurriculumGrade;
  onChangeGrade: (grade: CurriculumGrade) => void;
  deviceMode: DeviceMode;
  onChangeDeviceMode: (mode: DeviceMode) => void;
  onResetProgress: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  grade,
  onChangeGrade,
  deviceMode,
  onChangeDeviceMode,
  onResetProgress,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div
        dir="rtl"
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl border border-sky-500/30 bg-[#081526] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-sky-500/20 pb-3">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-sky-400" />
            <h2 className="text-lg font-extrabold text-white">الإعدادات</h2>
          </div>
          <button
            onClick={() => {
              setConfirmReset(false);
              onClose();
            }}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-sky-500/20 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Grade Curriculum Switcher */}
        <section className="space-y-2.5">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-sky-300">
            <GraduationCap className="h-4 w-4" />
            اختيار المنهج الدراسي (العراق)
          </h3>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              onClick={() => onChangeGrade('grade3')}
              className={`rounded-2xl border p-3.5 text-right transition ${
                grade === 'grade3'
                  ? 'border-sky-400 bg-sky-500/15 text-white'
                  : 'border-sky-500/20 bg-[#0c1b30] text-slate-300 hover:border-sky-400/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold">الثالث المتوسط</span>
                {grade === 'grade3' && (
                  <span className="rounded-md bg-sky-500 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                    مفعّل
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                9 فصول · 25 نشاط وتجربة + 3 محاكاة (الطبعة 14 / 2025)
              </p>
            </button>

            <button
              onClick={() => onChangeGrade('grade6')}
              className={`rounded-2xl border p-3.5 text-right transition ${
                grade === 'grade6'
                  ? 'border-amber-400 bg-amber-500/15 text-white'
                  : 'border-sky-500/20 bg-[#0c1b30] text-slate-300 hover:border-amber-400/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold">السادس العلمي</span>
                {grade === 'grade6' && (
                  <span className="rounded-md bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                    مفعّل
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                9 فصول · جميع أنشطة طبعة 2025 (المتسعات، الحث، AC، البصريات، الحديثة والنسبية، الحالة الصلبة، الأطياف، النووية)
              </p>
            </button>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-sky-500/15 bg-[#0c1b30] p-2.5 text-[11px] leading-relaxed text-slate-300">
            <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              تبديل المنهج يُحدّث تلقائياً قائمة التجارب والأنشطة، والمختبر ثلاثي الأبعاد، والعلماء، والمساعد الذكي، ومولّد الأسئلة اللانهائي.
            </span>
          </div>
        </section>

        {/* Device Mode */}
        <section className="mt-5 space-y-2.5 border-t border-sky-500/15 pt-4">
          <h3 className="text-sm font-bold text-sky-300">وضع عرض الشاشة</h3>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['desktop', Monitor, 'كمبيوتر'],
                ['smartboard', Presentation, 'شاشة ذكية'],
                ['mobile', Smartphone, 'هاتف'],
              ] as const
            ).map(([mode, Icon, label]) => (
              <button
                key={mode}
                onClick={() => onChangeDeviceMode(mode)}
                className={`flex flex-col items-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition ${
                  deviceMode === mode
                    ? 'border-sky-400 bg-sky-500 text-slate-950'
                    : 'border-sky-500/20 bg-[#0c1b30] text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* Reset Progress */}
        <section className="mt-5 border-t border-sky-500/15 pt-4">
          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-bold text-red-300 hover:bg-red-500/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              إعادة تعيين التقدم المحفوظ محلياً
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-500/15 p-3">
              <span className="text-xs font-bold text-red-200">هل أنت متأكد من مسح سجل التجارب والاختبارات؟</span>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="rounded-lg bg-red-500 px-3 py-1 text-xs font-bold text-white"
                >
                  نعم، امسح
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg bg-[#0c1b30] px-3 py-1 text-xs font-bold text-slate-300"
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};


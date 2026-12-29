import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { isPackagedNativeApp } from './services/api';

// Prevent stale service workers from interfering inside Capacitor APK / Tauri EXE WebViews
if (isPackagedNativeApp() && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => {
      regs.forEach((r) => {
        void r.unregister();
      });
    })
    .catch(() => {});
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'حدث خطأ غير متوقع في تشغيل التطبيق.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen flex-col items-center justify-center bg-[#071120] p-6 text-center text-slate-100"
        >
          <div className="max-w-md space-y-4 rounded-2xl border border-sky-500/30 bg-[#0c1b30] p-6 shadow-2xl">
            <h1 className="text-lg font-extrabold text-amber-400">تعذّر عرض الصفحة مؤقتاً</h1>
            <p className="text-xs leading-relaxed text-slate-300">
              واجه التطبيق خطأ أثناء تحميل أحد المكونات ({this.state.message}). اضغط أدناه لإعادة التشغيل.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400"
            >
              إعادة تحميل التطبيق
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);

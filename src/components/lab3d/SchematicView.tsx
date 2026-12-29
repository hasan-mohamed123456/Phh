import React from 'react';
import { SimulationMode } from '../../data/experiments';
import { LabSimState } from './LabWorkbench3D';

interface SchematicViewProps {
  simMode: SimulationMode;
  simState: LabSimState;
  rcHistory: { t: number; v: number }[];
}

export const SchematicView: React.FC<SchematicViewProps> = ({ simMode, simState, rcHistory }) => {
  // RC Capacitor live voltage vs time curve + schematic circuit
  if (simMode === 'circuit_rc_visual') {
    const maxT = Math.max(5, rcHistory.length > 0 ? rcHistory[rcHistory.length - 1].t : 5);
    const maxV = Math.max(10, simState.rcVoltage);
    const pts = rcHistory
      .map((p) => {
        const x = 50 + (p.t / maxT) * 510;
        const y = 210 - (p.v / maxV) * 165;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    return (
      <div className="flex h-full w-full flex-col gap-4 overflow-y-auto bg-[#081526] p-5">
        <div className="rounded-xl border border-sky-500/20 bg-[#0d1f36] p-4">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
            <span className="font-bold text-sky-400">منحنى جهد المتسعة Vc(t) مع الزمن</span>
            <span className="font-mono-num text-slate-400">
              τ = R×C = {((simState.rcResistanceKOhm * 1000 * simState.rcCapacitanceUf) / 1e6).toFixed(2)} s
            </span>
          </div>
          <svg viewBox="0 0 600 240" className="w-full max-h-60">
            <rect x="45" y="30" width="525" height="185" fill="#071120" stroke="#1e3a5f" strokeWidth="1.5" rx="6" />
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const y = 210 - f * 165;
              return (
                <g key={f}>
                  <line x1="50" y1={y} x2="565" y2={y} stroke="rgba(56,189,248,0.12)" strokeDasharray="4 4" />
                  <text x="40" y={y + 4} fill="#94a3b8" fontSize="11" textAnchor="end">
                    {(f * maxV).toFixed(1)}V
                  </text>
                </g>
              );
            })}
            {pts && <polyline points={pts} fill="none" stroke="#38bdf8" strokeWidth="3.5" strokeLinejoin="round" />}
            <text x="310" y="232" fill="#94a3b8" fontSize="12" textAnchor="middle">
              الزمن (ثانية) — {maxT.toFixed(1)} s
            </text>
          </svg>
        </div>

        <div className="rounded-xl border border-sky-500/20 bg-[#0d1f36] p-4">
          <p className="mb-2 text-xs font-bold text-amber-400">المخطط الرمزي لدارة RC (شحن / تفريغ)</p>
          <svg viewBox="0 0 560 150" className="w-full max-h-36">
            <path d="M80 120 L80 40 L210 40" stroke="#ef4444" strokeWidth="3" fill="none" />
            <path d="M270 40 L440 40 L440 70" stroke="#ef4444" strokeWidth="3" fill="none" />
            <path d="M440 96 L440 120 L80 120" stroke="#2563eb" strokeWidth="3" fill="none" />
            {/* DC Battery */}
            <rect x="60" y="65" width="40" height="28" fill="#0d1f36" />
            <line x1="65" y1="73" x2="95" y2="73" stroke="#f8fafc" strokeWidth="4" />
            <line x1="72" y1="84" x2="88" y2="84" stroke="#f8fafc" strokeWidth="2.5" />
            <text x="48" y="83" fill="#f8fafc" fontSize="12" textAnchor="end">{simState.rcVoltage}V</text>
            {/* Resistor */}
            <rect x="210" y="28" width="60" height="24" fill="#1e3a5f" stroke="#eab308" strokeWidth="2" rx="3" />
            <text x="240" y="44" fill="#fef08a" fontSize="12" textAnchor="middle">{simState.rcResistanceKOhm}kΩ</text>
            {/* Capacitor */}
            <line x1="418" y1="70" x2="462" y2="70" stroke="#38bdf8" strokeWidth="4" />
            <line x1="418" y1="96" x2="462" y2="96" stroke="#38bdf8" strokeWidth="4" />
            <text x="478" y="88" fill="#bae6fd" fontSize="13">{simState.rcCapacitanceUf}µF</text>
          </svg>
        </div>
      </div>
    );
  }

  // Ohm's law / Series / Parallel Schematic
  if (simMode === 'circuit_ohms_law') {
    const req =
      simState.circuitMode === 'series'
        ? simState.r1Ohm + simState.r2Ohm
        : simState.circuitMode === 'parallel'
          ? 1 / (1 / Math.max(0.1, simState.r1Ohm) + 1 / Math.max(0.1, simState.r2Ohm))
          : simState.circuitMode === 'short'
            ? 0.2
            : simState.r1Ohm;
    const I = simState.switchClosed ? simState.circuitVoltage / Math.max(0.1, req) : 0;

    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#081526] p-6">
        <p className="mb-3 text-sm font-bold text-sky-400">
          مخطط الدائرة الكهربائية — {simState.circuitMode === 'series' ? 'ربط التوالي' : simState.circuitMode === 'parallel' ? 'ربط التوازي' : simState.circuitMode === 'short' ? 'الدائرة القصيرة' : 'مقاومة مفردة'}
        </p>
        <svg viewBox="0 0 600 260" className="w-full max-w-2xl rounded-xl border border-sky-500/20 bg-[#0d1f36] p-2">
          <path d="M70 210 L70 50 L530 50" fill="none" stroke="#ef4444" strokeWidth="3" />
          <path d="M530 50 L530 210 L70 210" fill="none" stroke="#2563eb" strokeWidth="3" />
          {/* Battery bottom */}
          <rect x="275" y="196" width="50" height="28" fill="#0d1f36" />
          <line x1="290" y1="190" x2="290" y2="230" stroke="#ef4444" strokeWidth="4" />
          <line x1="308" y1="200" x2="308" y2="220" stroke="#2563eb" strokeWidth="2.5" />
          <text x="300" y="246" fill="#fef08a" fontSize="14" textAnchor="middle">{simState.circuitVoltage} V</text>
          {/* Ammeter left */}
          <circle cx="70" cy="130" r="24" fill="#071120" stroke={simState.wrongAmmeterParallel ? '#ef4444' : '#eab308'} strokeWidth="3" />
          <text x="70" y="135" fill="#f8fafc" fontSize="16" fontWeight="bold" textAnchor="middle">A</text>
          <text x="106" y="135" fill="#fde047" fontSize="13">{I.toFixed(2)} A</text>
          {/* Resistors top */}
          {simState.circuitMode === 'parallel' ? (
            <>
              <rect x="210" y="34" width="76" height="32" fill="#1e3a5f" stroke="#ef4444" strokeWidth="2.5" rx="4" />
              <text x="248" y="55" fill="#fff" fontSize="13" textAnchor="middle">R₁={simState.r1Ohm}Ω</text>
              <path d="M170 50 L170 105 L420 105 L420 50" stroke="#2563eb" strokeWidth="3" fill="none" />
              <rect x="210" y="89" width="76" height="32" fill="#1e3a5f" stroke="#ef4444" strokeWidth="2.5" rx="4" />
              <text x="248" y="110" fill="#fff" fontSize="13" textAnchor="middle">R₂={simState.r2Ohm}Ω</text>
            </>
          ) : (
            <>
              <rect x="190" y="34" width="84" height="32" fill="#1e3a5f" stroke="#f97316" strokeWidth="2.5" rx="4" />
              <text x="232" y="55" fill="#fff" fontSize="13" textAnchor="middle">R₁={simState.r1Ohm}Ω</text>
              {simState.circuitMode !== 'single' && (
                <>
                  <rect x="330" y="34" width="84" height="32" fill="#1e3a5f" stroke="#f97316" strokeWidth="2.5" rx="4" />
                  <text x="372" y="55" fill="#fff" fontSize="13" textAnchor="middle">R₂={simState.r2Ohm}Ω</text>
                </>
              )}
              {simState.circuitMode === 'short' && (
                <path d="M175 50 Q232 10 290 50" stroke="#ef4444" strokeWidth="4" fill="none" />
              )}
            </>
          )}
          {/* Voltmeter badge */}
          <circle cx="530" cy="130" r="24" fill="#071120" stroke="#38bdf8" strokeWidth="3" />
          <text x="530" y="135" fill="#f8fafc" fontSize="16" fontWeight="bold" textAnchor="middle">V</text>
        </svg>
        <p className="mt-3 text-xs text-slate-300">
          المقاومة المكافئة: <span className="font-mono-num font-bold text-sky-400">{req.toFixed(2)} Ω</span>
          {' · '}
          التيار الكلي: <span className="font-mono-num font-bold text-amber-400">{I.toFixed(2)} A</span>
        </p>
      </div>
    );
  }

  // Generic crisp scientific diagram for other chapters
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#081526] p-6 text-center">
      <div className="max-w-lg rounded-2xl border border-sky-500/20 bg-[#0d1f36] p-6">
        <p className="text-base font-bold text-sky-400">المخطط العلمي التوضيحي للتجربة</p>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          {simMode === 'electrostatics_charging' && 'الذرة المتعادلة تفقد إلكترونات (تشحن موجباً) أو تكتسب إلكترونات (تشحن سالباً). في الحث تتكون شحنة مقيدة وأخرى طليقة تُفرّغ بالتأريض.'}
          {simMode === 'electroscope_lab' && 'انفراج ورقتي الكشاف يتناسب مع مقدار التنافر بين الشحنات المتشابهة على الساق والورقتين.'}
          {simMode === 'coulomb_lab' && 'F = k · (|q₁| · |q₂|) / r² — حيث k = 9 × 10⁹ N·m²/C² والمسافة r بالمتر.'}
          {simMode === 'magnetism_field' && 'خطوط المجال المغناطيسي مقفلة تتجه من N إلى S خارج المغناطيس ومن S إلى N داخله، وتزدحم عند الأقطاب، ويمكنها النفاذ خلال جسم الإنسان والكارتون والزجاج والماء.'}
          {simMode === 'battery_lemon_cell' && 'Zn (−) يفقد إلكترونات ← سلك خارجي ← Cu (+) يكتسب إلكترونات داخل المحلول الحامضي.'}
          {simMode === 'power_safety_lab' && 'السلك الحي L (220V) ← الفاصم (توالي) ← الأجهزة المنزلية (توازي) ← السلك المتعادل N، والغلاف المعدني يُؤرّض عبر E.'}
          {simMode === 'electromagnetism_oersted' && 'قاعدة الكف اليمنى: الإبهام يشير لاتجاه التيار في السلك أو القطب الشمالي داخل الملف، ولف الأصابع لاتجاه المجال/التيار.'}
          {simMode === 'electromagnetic_induction' && 'مولد AC (حلقتان منزلقان): موجة جيبية متناوبة. مولد DC (المبادل - نصفي حلقة): موجة نبضية باتجاه واحد.'}
          {simMode === 'transformer_lab' && 'V₂ / V₁ = N₂ / N₁ — نسبة التحويل أكبر من 1 للرافعة وأقل من 1 للخافضة. لا تعمل على DC أبداً.'}
          {simMode === 'energy_sources_lab' && 'الشمسية (P-N فوسفور/بورون) · الرياح (≥ 5.4 m/s) · المائية (طاقة كامنة ← حركية ← كهربائية).'}
          {simMode === 'atmosphere_waves_lab' && 'التروبوسفير (0-14 km) · الستراتوسفير والأوزون (14-50 km) · الميزوسفير (50-90 km) · الثرموسفير/الأيونوسفير (90-500 km) · الإكسوسفير (>500 km).'}
        </p>
        <div className="mt-4 rounded-xl bg-[#071120] p-3 text-xs text-slate-400">
          بدّل إلى تبويب «الطاولة 3D» في الأعلى للتفاعل المباشر مع الأدوات والمجسمات ثلاثية الأبعاد.
        </div>
      </div>
    </div>
  );
};

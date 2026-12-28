export type InstrumentKind =
  // Power & Sources (8)
  | 'psu'
  | 'battery_1_5v'
  | 'battery_9v'
  | 'car_battery'
  | 'lemon_cell'
  | 'hand_generator'
  | 'ac_generator'
  | 'transformer'
  // Measuring Instruments (7)
  | 'ammeter'
  | 'voltmeter'
  | 'galvanometer'
  | 'ohmmeter'
  | 'multimeter'
  | 'oscilloscope'
  | 'lux_meter'
  // Circuit Elements & Loads (18)
  | 'resistor_box'
  | 'rheostat'
  | 'fixed_resistor'
  | 'capacitor'
  | 'parallel_plate_cap'
  | 'inductor_coil'
  | 'knife_switch'
  | 'switch_3way'
  | 'push_button'
  | 'fuse_holder'
  | 'circuit_breaker'
  | 'bulb'
  | 'led_diode'
  | 'pn_diode'
  | 'dc_motor'
  | 'fan_load'
  | 'buzzer'
  | 'heater_coil'
  // Electrostatics (6)
  | 'electroscope'
  | 'metal_sphere'
  | 'rubber_rod'
  | 'glass_rod'
  | 'silk_cloth'
  | 'van_de_graaff'
  // Magnetism & Induction (7)
  | 'bar_magnet'
  | 'horseshoe_magnet'
  | 'compass'
  | 'solenoid'
  | 'electromagnet'
  | 'iron_filings'
  | 'pickup_coil'
  // Optics & Renewable Energy (6)
  | 'prism'
  | 'convex_lens'
  | 'laser_pointer'
  | 'polarizer'
  | 'solar_panel'
  | 'wind_turbine';

export type InstrumentCategory =
  | 'power'
  | 'meters'
  | 'circuit'
  | 'electrostatics'
  | 'magnetism'
  | 'optics_energy';

export type WireTerminal = 'pos' | 'neg' | 'earth';

export interface WireColorOption {
  id: string;
  label: string;
  hex: string;
  terminal: WireTerminal;
}

export const WIRE_COLORS: WireColorOption[] = [
  { id: 'red', label: 'موجب (+) — أحمر', hex: '#ef4444', terminal: 'pos' },
  { id: 'blue', label: 'سالب (−) — أزرق', hex: '#2563eb', terminal: 'neg' },
  { id: 'green', label: 'تأريض (E) — أخضر', hex: '#10b981', terminal: 'earth' },
];

export interface CustomWire {
  id: string;
  fromId: string;
  toId: string;
  fromTerminal: WireTerminal;
  toTerminal: WireTerminal;
  color: string;
  animated: boolean;
}

export interface InstrumentCatalogItem {
  kind: InstrumentKind;
  name: string;
  shortLabel: string;
  category: InstrumentCategory;
  categoryLabel: string;
  chapterRef: string;
  accent: string;
  unitLabel: string;
  defaultValue: number;
  minValue: number;
  maxValue: number;
  stepValue: number;
  description: string;
  /** Offset of left (+) and right (-) terminal jacks in local instrument coordinates */
  posOffset?: [number, number, number];
  negOffset?: [number, number, number];
}

export interface PlacedInstrument {
  id: string;
  kind: InstrumentKind;
  slotIndex: number;
  rotationY: number;
  value: number;
}

export interface BenchSlot {
  index: number;
  col: number;
  row: number;
  x: number;
  z: number;
  label: string;
}

// 5 × 3 = 15 snapped slots on the cutting mat (plenty of breathing room for instruments + wires)
export const BENCH_SLOTS: BenchSlot[] = (() => {
  const cols = 5;
  const rows = 3;
  const spacingX = 2.02;
  const spacingZ = 1.72;
  const slots: BenchSlot[] = [];
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({
        index: idx,
        col: c,
        row: r,
        x: Number(((c - (cols - 1) / 2) * spacingX).toFixed(2)),
        z: Number(((r - (rows - 1) / 2) * spacingZ).toFixed(2)),
        label: `${String.fromCharCode(65 + r)}${c + 1}`,
      });
      idx++;
    }
  }
  return slots;
})();

export const INSTRUMENT_CATALOG: InstrumentCatalogItem[] = [
  // ───────── 1. Power & Sources (8) ─────────
  {
    kind: 'psu',
    name: 'مجهّز قدرة مستمر (DC Power)',
    shortLabel: 'مجهّز DC',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 3 و 4',
    accent: '#ef4444',
    unitLabel: 'V',
    defaultValue: 12,
    minValue: 0,
    maxValue: 24,
    stepValue: 1,
    description: 'مصدر تيار مستمر متغير الجهد لتغذية الدوائر الكهربائية.',
    posOffset: [-0.45, 0.25, 0.56],
    negOffset: [0.45, 0.25, 0.56],
  },
  {
    kind: 'battery_1_5v',
    name: 'بطارية جافة 1.5V (AA)',
    shortLabel: 'بطارية 1.5V',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 4',
    accent: '#f59e0b',
    unitLabel: 'V',
    defaultValue: 1.5,
    minValue: 1.5,
    maxValue: 1.5,
    stepValue: 0.5,
    description: 'خلية جافة قياسية بقوة دافعة كهربائية 1.5 فولط.',
    posOffset: [-0.48, 0.3, 0.05],
    negOffset: [0.48, 0.3, 0.05],
  },
  {
    kind: 'battery_9v',
    name: 'بطارية 9V (PP3)',
    shortLabel: 'بطارية 9V',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 3 و 4',
    accent: '#fb923c',
    unitLabel: 'V',
    defaultValue: 9,
    minValue: 3,
    maxValue: 9,
    stepValue: 1,
    description: 'بطارية مستطيلة 9 فولط مثالية لتجارب أوم والمصباح والحث الذاتي.',
    posOffset: [-0.22, 1.02, 0.12],
    negOffset: [0.22, 1.02, 0.12],
  },
  {
    kind: 'car_battery',
    name: 'بطارية سيارة (12V رصاص-حامض)',
    shortLabel: 'بطارية سيارة',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 4',
    accent: '#ef4444',
    unitLabel: 'V',
    defaultValue: 12,
    minValue: 6,
    maxValue: 24,
    stepValue: 1,
    description: 'بطارية عالية التيار بقدرة 12 فولط لتشغيل المحركات والملفات الكبيرة.',
    posOffset: [-0.45, 0.98, 0.25],
    negOffset: [0.45, 0.98, 0.25],
  },
  {
    kind: 'lemon_cell',
    name: 'خلية كلفانية بسيطة / ليمون',
    shortLabel: 'خلية بسيطة',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 4',
    accent: '#10b981',
    unitLabel: '%',
    defaultValue: 85,
    minValue: 30,
    maxValue: 100,
    stepValue: 5,
    description: 'تحوّل الطاقة الكيميائية إلى كهربائية بقطبي النحاس (+) والخارصين (−).',
    posOffset: [-0.24, 1.48, 0],
    negOffset: [0.24, 1.48, 0],
  },
  {
    kind: 'hand_generator',
    name: 'مولد كهربائي يدوي (Dynamo)',
    shortLabel: 'مولد يدوي',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 6',
    accent: '#f59e0b',
    unitLabel: 'V',
    defaultValue: 6,
    minValue: 0,
    maxValue: 18,
    stepValue: 1,
    description: 'مولد يُدار باليد لإنتاج جهد كهربائي يزداد مع سرعة التدوير.',
    posOffset: [-0.45, 0.24, 0.42],
    negOffset: [0.45, 0.24, 0.42],
  },
  {
    kind: 'ac_generator',
    name: 'مولد تيار متناوب (AC Generator)',
    shortLabel: 'مولد AC',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 6 والسادس ف3',
    accent: '#38bdf8',
    unitLabel: 'RPM',
    defaultValue: 120,
    minValue: 0,
    maxValue: 300,
    stepValue: 15,
    description: 'يحوّل الطاقة الميكانيكية إلى كهربائية متناوبة عبر دوران ملف في مجال مغناطيسي.',
    posOffset: [-0.45, 0.25, 0.45],
    negOffset: [0.45, 0.25, 0.45],
  },
  {
    kind: 'transformer',
    name: 'محولة كهربائية (قلب حديدي)',
    shortLabel: 'محولة',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 7',
    accent: '#a855f7',
    unitLabel: 'N₂/N₁',
    defaultValue: 2,
    minValue: 0.25,
    maxValue: 4,
    stepValue: 0.25,
    description: 'ترفع أو تخفض الفولطية المتناوبة (AC) بمبدأ الحث المتبادل.',
    posOffset: [-0.6, 0.25, 0.35],
    negOffset: [0.6, 0.25, 0.35],
  },

  // ───────── 2. Measuring Instruments (7) ─────────
  {
    kind: 'ammeter',
    name: 'أميتر رقمي (Ammeter)',
    shortLabel: 'أميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 3',
    accent: '#eab308',
    unitLabel: 'A',
    defaultValue: 0,
    minValue: 0,
    maxValue: 10,
    stepValue: 0.1,
    description: 'يقيس شدة التيار الكهربائي الفعلي المار في الدائرة المغلقة (يُربط على التوالي).',
    posOffset: [-0.44, 0.24, 0.54],
    negOffset: [0.44, 0.24, 0.54],
  },
  {
    kind: 'voltmeter',
    name: 'فولتميتر رقمي (DC Voltmeter)',
    shortLabel: 'فولتميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 3',
    accent: '#38bdf8',
    unitLabel: 'V',
    defaultValue: 0,
    minValue: 0,
    maxValue: 30,
    stepValue: 0.5,
    description: 'يقيس فرق الجهد الكهربائي بين نقطتين (يُربط على التوازي).',
    posOffset: [-0.46, 0.24, 0.56],
    negOffset: [0.46, 0.24, 0.56],
  },
  {
    kind: 'galvanometer',
    name: 'كلفانومتر حساس (صفره بالوسط)',
    shortLabel: 'كلفانومتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 4 و 6 والسادس ف2',
    accent: '#34d399',
    unitLabel: 'mA',
    defaultValue: 0,
    minValue: -500,
    maxValue: 500,
    stepValue: 10,
    description: 'يتحسس التيارات الضعيفة والمحتثة من حركة المغناطيس ويحدد اتجاهها.',
    posOffset: [-0.44, 0.22, 0.53],
    negOffset: [0.44, 0.22, 0.53],
  },
  {
    kind: 'ohmmeter',
    name: 'أوميتر رقمي (Ohmmeter)',
    shortLabel: 'أوميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 3',
    accent: '#fb923c',
    unitLabel: 'Ω',
    defaultValue: 0,
    minValue: 0,
    maxValue: 500,
    stepValue: 1,
    description: 'يقيس المقاومة المكافئة للدارة الكهربائية بالأوم (Ω).',
    posOffset: [-0.44, 0.22, 0.53],
    negOffset: [0.44, 0.22, 0.53],
  },
  {
    kind: 'multimeter',
    name: 'مالتيميتر متعدد القياسات (DMM)',
    shortLabel: 'مالتيميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 3 و 4',
    accent: '#facc15',
    unitLabel: 'A/V',
    defaultValue: 0,
    minValue: 0,
    maxValue: 100,
    stepValue: 1,
    description: 'جهاز رقمي يعرض الجهد والتيار والمقاومة والقدرة معاً.',
    posOffset: [-0.36, 0.22, 0.5],
    negOffset: [0.36, 0.22, 0.5],
  },
  {
    kind: 'oscilloscope',
    name: 'راسم الإشارة (Oscilloscope)',
    shortLabel: 'راسم إشارة',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'السادس العلمي ف3',
    accent: '#22d3ee',
    unitLabel: 'Hz',
    defaultValue: 50,
    minValue: 10,
    maxValue: 200,
    stepValue: 10,
    description: 'يعرض شكل الموجة الكهربائية المتناوبة أو المستمرة مع الزمن.',
    posOffset: [-0.46, 0.24, 0.52],
    negOffset: [0.46, 0.24, 0.52],
  },
  {
    kind: 'lux_meter',
    name: 'مقياس شدة الضوء (Lux Meter)',
    shortLabel: 'مقياس ضوء',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'السادس العلمي ف5 و ف6',
    accent: '#fde047',
    unitLabel: 'lx',
    defaultValue: 200,
    minValue: 0,
    maxValue: 1000,
    stepValue: 20,
    description: 'يقيس شدة الاستضاءة الساقطة من الليزر أو المصابيح القريبة.',
    posOffset: [-0.34, 0.22, 0.45],
    negOffset: [0.34, 0.22, 0.45],
  },

  // ───────── 3. Circuit Elements & Loads (18) ─────────
  {
    kind: 'resistor_box',
    name: 'صندوق مقاومة متغير (Ω)',
    shortLabel: 'مقاومة',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3',
    accent: '#94a3b8',
    unitLabel: 'Ω',
    defaultValue: 10,
    minValue: 1,
    maxValue: 100,
    stepValue: 1,
    description: 'مقاومة متغيرة بالأوم (Ω) للتحكم الحقيقي بشدة التيار I = V / R.',
    posOffset: [-0.46, 0.2, 0.5],
    negOffset: [0.46, 0.2, 0.5],
  },
  {
    kind: 'rheostat',
    name: 'مقاومة زالقة (Rheostat)',
    shortLabel: 'ريوستات',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3',
    accent: '#cbd5e1',
    unitLabel: 'Ω',
    defaultValue: 15,
    minValue: 2,
    maxValue: 60,
    stepValue: 1,
    description: 'ملف سلكي بمؤشر منزلق لتغيير المقاومة بسلاسة داخل الدارة.',
    posOffset: [-0.62, 0.24, 0.3],
    negOffset: [0.62, 0.24, 0.3],
  },
  {
    kind: 'fixed_resistor',
    name: 'مقاومة كربونية ثابتة (10 Ω)',
    shortLabel: 'مقاومة 10Ω',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3',
    accent: '#f59e0b',
    unitLabel: 'Ω',
    defaultValue: 10,
    minValue: 5,
    maxValue: 50,
    stepValue: 5,
    description: 'مقاومة سيراميكية ملوّنة الحلقات لربط التوالي والتوازي.',
    posOffset: [-0.52, 0.28, 0.0],
    negOffset: [0.52, 0.28, 0.0],
  },
  {
    kind: 'capacitor',
    name: 'متسعة كهروليتية (RC)',
    shortLabel: 'متسعة',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف1',
    accent: '#06b6d4',
    unitLabel: 'µF',
    defaultValue: 47,
    minValue: 10,
    maxValue: 220,
    stepValue: 1,
    description: 'تخزن الطاقة الكهربائية بشكل شحنة على لوحيها.',
    posOffset: [-0.28, 0.25, 0.56],
    negOffset: [0.28, 0.25, 0.56],
  },
  {
    kind: 'parallel_plate_cap',
    name: 'متسعة ذات صفيحتين متوازيتين',
    shortLabel: 'متسعة صفيحتين',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف1 ص12–15',
    accent: '#38bdf8',
    unitLabel: 'mm',
    defaultValue: 10,
    minValue: 3,
    maxValue: 24,
    stepValue: 1,
    description: 'لتجارب العازل الكهربائي وتغيير البعد (d) بين الصفيحتين.',
    posOffset: [-0.45, 0.24, 0.35],
    negOffset: [0.45, 0.24, 0.35],
  },
  {
    kind: 'inductor_coil',
    name: 'محث صرف / ملف حث ذاتي (L)',
    shortLabel: 'محث (L)',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف2 وف3',
    accent: '#d97706',
    unitLabel: 'mH',
    defaultValue: 120,
    minValue: 20,
    maxValue: 500,
    stepValue: 20,
    description: 'ملف نحاسي يبدي رادة حثية XL = 2πfL عند مرور التيار المتناوب.',
    posOffset: [-0.55, 0.26, 0.32],
    negOffset: [0.55, 0.26, 0.32],
  },
  {
    kind: 'knife_switch',
    name: 'مفتاح سكيني مفرد (تشغيل / إطفاء)',
    shortLabel: 'مفتاح مفرد',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3',
    accent: '#fbbf24',
    unitLabel: 'حالة',
    defaultValue: 1,
    minValue: 0,
    maxValue: 1,
    stepValue: 1,
    description: 'انقر عليه لتشغيل الدائرة (1) أو إطفائها وقطع التيار تماماً (0).',
    posOffset: [-0.45, 0.32, 0],
    negOffset: [0.45, 0.32, 0],
  },
  {
    kind: 'switch_3way',
    name: 'مفتاح قلاب ثلاثي (شحن/فصل/تفريغ)',
    shortLabel: 'مفتاح ثلاثي',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف1',
    accent: '#f59e0b',
    unitLabel: 'وضع',
    defaultValue: 0,
    minValue: -1,
    maxValue: 1,
    stepValue: 1,
    description: 'يتحكم بالشحن (1) أو الفصل (0 — يقطع التيار) أو التفريغ (−1).',
    posOffset: [-0.56, 0.36, 0],
    negOffset: [0.56, 0.36, 0],
  },
  {
    kind: 'push_button',
    name: 'زر ضاغط لحظي (Push Button)',
    shortLabel: 'زر ضاغط',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3',
    accent: '#22c55e',
    unitLabel: 'حالة',
    defaultValue: 0,
    minValue: 0,
    maxValue: 1,
    stepValue: 1,
    description: 'مفتاح يمرّر التيار فقط عند ضغطه وتشغيله.',
    posOffset: [-0.42, 0.24, 0.25],
    negOffset: [0.42, 0.24, 0.25],
  },
  {
    kind: 'fuse_holder',
    name: 'فاصم أمان زجاجي (Fuse)',
    shortLabel: 'فاصم أمان',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 5',
    accent: '#f87171',
    unitLabel: 'A',
    defaultValue: 5,
    minValue: 1,
    maxValue: 20,
    stepValue: 1,
    description: 'ينصهر ويقطع الدائرة تلقائياً إذا تجاوز التيار الحد المسموح به.',
    posOffset: [-0.5, 0.32, 0],
    negOffset: [0.5, 0.32, 0],
  },
  {
    kind: 'circuit_breaker',
    name: 'قاطع دورة كهربائي (MCB)',
    shortLabel: 'قاطع دورة',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 5',
    accent: '#ef4444',
    unitLabel: 'A',
    defaultValue: 10,
    minValue: 1,
    maxValue: 20,
    stepValue: 1,
    description: 'يحمي الدائرة من الحمل الزائد ويمكن إعادة تشغيله.',
    posOffset: [-0.36, 0.24, 0.38],
    negOffset: [0.36, 0.24, 0.38],
  },
  {
    kind: 'bulb',
    name: 'مصباح كهربائي مع قاعدة (6 Ω)',
    shortLabel: 'مصباح',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3 و 5',
    accent: '#fbbf24',
    unitLabel: 'Ω',
    defaultValue: 6,
    minValue: 2,
    maxValue: 24,
    stepValue: 1,
    description: 'يتوهج بشدة تتناسب طردياً مع التيار المار في الدارة المغلقة.',
    posOffset: [-0.42, 0.2, 0.25],
    negOffset: [0.42, 0.2, 0.25],
  },
  {
    kind: 'led_diode',
    name: 'ثنائي باعث للضوء (LED)',
    shortLabel: 'مصباح LED',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف7',
    accent: '#22c55e',
    unitLabel: 'Ω',
    defaultValue: 12,
    minValue: 5,
    maxValue: 30,
    stepValue: 1,
    description: 'يضيء بكفاءة عالية عند مرور التيار بالاتجاه الأمامي.',
    posOffset: [-0.28, 0.2, 0.28],
    negOffset: [0.28, 0.2, 0.28],
  },
  {
    kind: 'pn_diode',
    name: 'ثنائي بلوري (PN Diode)',
    shortLabel: 'ثنائي PN',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف7',
    accent: '#60a5fa',
    unitLabel: 'انحياز',
    defaultValue: 1,
    minValue: 0,
    maxValue: 1,
    stepValue: 1,
    description: 'يسمح بمرور التيار في الانحياز الأمامي (1) ويمنعه في العكسي (0).',
    posOffset: [-0.52, 0.26, 0],
    negOffset: [0.52, 0.26, 0],
  },
  {
    kind: 'dc_motor',
    name: 'محرك كهربائي مستمر (DC Motor)',
    shortLabel: 'محرك DC',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 6',
    accent: '#38bdf8',
    unitLabel: 'Ω',
    defaultValue: 5,
    minValue: 2,
    maxValue: 20,
    stepValue: 1,
    description: 'يدور محوره بسرعة تتناسب مع شدة التيار الكهربائي المار.',
    posOffset: [-0.45, 0.24, 0.4],
    negOffset: [0.45, 0.24, 0.4],
  },
  {
    kind: 'fan_load',
    name: 'مروحة كهربائية (حمل ميكانيكي)',
    shortLabel: 'مروحة',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 5',
    accent: '#0ea5e9',
    unitLabel: 'Ω',
    defaultValue: 6,
    minValue: 3,
    maxValue: 20,
    stepValue: 1,
    description: 'تدور شفراتها عند إغلاق الدائرة الكهربائية.',
    posOffset: [-0.4, 0.2, 0.36],
    negOffset: [0.4, 0.2, 0.36],
  },
  {
    kind: 'buzzer',
    name: 'جرس / طنّان كهربائي (Buzzer)',
    shortLabel: 'جرس',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 6',
    accent: '#f43f5e',
    unitLabel: 'Ω',
    defaultValue: 10,
    minValue: 5,
    maxValue: 25,
    stepValue: 1,
    description: 'يهتز ويصدر نبضاً عند مرور التيار في الدائرة المغلقة.',
    posOffset: [-0.36, 0.22, 0.35],
    negOffset: [0.36, 0.22, 0.35],
  },
  {
    kind: 'heater_coil',
    name: 'ملف تسخين حراري (Nichrome)',
    shortLabel: 'سخّان حراري',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 5',
    accent: '#fb923c',
    unitLabel: 'Ω',
    defaultValue: 8,
    minValue: 2,
    maxValue: 24,
    stepValue: 1,
    description: 'يتوهج بالأحمر البرتقالي وفق القدرة الحرارية P = I²·R.',
    posOffset: [-0.52, 0.24, 0.28],
    negOffset: [0.52, 0.24, 0.28],
  },

  // ───────── 4. Electrostatics (6) ─────────
  {
    kind: 'electroscope',
    name: 'كشاف كهربائي (Gold-Leaf)',
    shortLabel: 'كشاف',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#facc15',
    unitLabel: '°',
    defaultValue: 0,
    minValue: 0,
    maxValue: 55,
    stepValue: 1,
    description: 'تنفرج ورقتاه الذهبيتان تلقائياً عند تقريب أي جسم مشحون منه.',
  },
  {
    kind: 'metal_sphere',
    name: 'كرة معدنية معزولة',
    shortLabel: 'كرة معدنية',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#94a3b8',
    unitLabel: 'µC',
    defaultValue: 6,
    minValue: -12,
    maxValue: 12,
    stepValue: 1,
    description: 'تحمل شحنة كهربائية موجبة أو سالبة تؤثر في الكشاف القريب.',
  },
  {
    kind: 'rubber_rod',
    name: 'ساق مطاط مشحونة (−)',
    shortLabel: 'ساق مطاط (−)',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#eab308',
    unitLabel: 'µC',
    defaultValue: -8,
    minValue: -15,
    maxValue: 0,
    stepValue: 1,
    description: 'تشحن سالباً عند دلكها بالصوف وتُفرّج ورقتي الكشاف عند تقريبها.',
  },
  {
    kind: 'glass_rod',
    name: 'ساق زجاج مشحونة (+)',
    shortLabel: 'ساق زجاج (+)',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#7dd3fc',
    unitLabel: 'µC',
    defaultValue: 8,
    minValue: 0,
    maxValue: 15,
    stepValue: 1,
    description: 'تشحن موجباً عند دلكها بالحرير وتؤثر كهربائياً في الكشاف القريب.',
  },
  {
    kind: 'silk_cloth',
    name: 'قطعة حرير / صوف للدلك',
    shortLabel: 'حرير / صوف',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#c084fc',
    unitLabel: 'شحن',
    defaultValue: 5,
    minValue: 0,
    maxValue: 10,
    stepValue: 1,
    description: 'تُستخدم في تجارب الشحن بالدلك مع ساق الزجاج أو المطاط.',
  },
  {
    kind: 'van_de_graaff',
    name: 'مولد فان دي غراف (شحنة عالية)',
    shortLabel: 'فان دي غراف',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#38bdf8',
    unitLabel: 'kV',
    defaultValue: 20,
    minValue: 0,
    maxValue: 50,
    stepValue: 5,
    description: 'يولّد شحنة ساكنة قوية جداً تُسبب انفراجاً كبيراً في الكشافات القريبة.',
  },

  // ───────── 5. Magnetism & Induction (7) ─────────
  {
    kind: 'bar_magnet',
    name: 'ساق مغناطيسية (N / S)',
    shortLabel: 'مغناطيس ساق',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 2',
    accent: '#ef4444',
    unitLabel: '×',
    defaultValue: 1.2,
    minValue: 0.4,
    maxValue: 2.5,
    stepValue: 0.1,
    description: 'يؤثر فعلياً في إبرة البوصلة القريبة وبرادة الحديد وملف الحث!',
  },
  {
    kind: 'horseshoe_magnet',
    name: 'مغناطيس حدوة فرس (U-Magnet)',
    shortLabel: 'مغناطيس حدوة',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 2 و 6',
    accent: '#dc2626',
    unitLabel: '×',
    defaultValue: 1.5,
    minValue: 0.5,
    maxValue: 2.5,
    stepValue: 0.1,
    description: 'يولّد مجالاً مغناطيسياً منتظماً وقوياً بين قطبيه الشمالي والجنوبي.',
  },
  {
    kind: 'compass',
    name: 'بوصلة مغناطيسية حساسة',
    shortLabel: 'بوصلة',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 2 و 6',
    accent: '#38bdf8',
    unitLabel: '°',
    defaultValue: 0,
    minValue: -180,
    maxValue: 180,
    stepValue: 5,
    description: 'تدور إبرتها تلقائياً نحو اتجاه المجال المغناطيسي لأي مغناطيس أو ملف قريب.',
  },
  {
    kind: 'solenoid',
    name: 'ملف محلزن (نحاسي)',
    shortLabel: 'ملف محلزن',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 6',
    accent: '#f97316',
    unitLabel: 'Ω',
    defaultValue: 4,
    minValue: 2,
    maxValue: 15,
    stepValue: 1,
    description: 'عند إغلاق دارته يصبح مغناطيساً كهربائياً يحرّك البوصلة القريبة.',
    posOffset: [-0.62, 0.28, 0.28],
    negOffset: [0.62, 0.28, 0.28],
  },
  {
    kind: 'electromagnet',
    name: 'مغناطيس كهربائي بقلب حديد مطاوع',
    shortLabel: 'مغناطيس كهربائي',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 6',
    accent: '#ea580c',
    unitLabel: 'Ω',
    defaultValue: 4,
    minValue: 2,
    maxValue: 12,
    stepValue: 1,
    description: 'يجذب ويوجه البوصلات بقوة عالية عند مرور التيار فقط.',
    posOffset: [-0.46, 0.25, 0.35],
    negOffset: [0.46, 0.25, 0.35],
  },
  {
    kind: 'iron_filings',
    name: 'صحن برادة حديد (تخطيط المجال)',
    shortLabel: 'برادة حديد',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 2',
    accent: '#94a3b8',
    unitLabel: '×',
    defaultValue: 1,
    minValue: 1,
    maxValue: 1,
    stepValue: 1,
    description: 'تترتب خطوط البرادة تلقائياً باتجاه خطوط المجال المغناطيسي القريب.',
  },
  {
    kind: 'pickup_coil',
    name: 'ملف حث فاراداي (للكلفانومتر)',
    shortLabel: 'ملف فاراداي',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'السادس العلمي ف2 ص53',
    accent: '#14b8a6',
    unitLabel: 'لفة',
    defaultValue: 200,
    minValue: 50,
    maxValue: 500,
    stepValue: 50,
    description: 'يولّد تياراً محتثاً عند تحريك أو تدوير مغناطيس بالقرب منه!',
    posOffset: [-0.52, 0.24, 0.34],
    negOffset: [0.52, 0.24, 0.34],
  },

  // ───────── 6. Optics & Renewable Energy (6) ─────────
  {
    kind: 'prism',
    name: 'موشور زجاجي لتحليل الضوء',
    shortLabel: 'موشور زجاجي',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف8 ص233',
    accent: '#a78bfa',
    unitLabel: '°',
    defaultValue: 60,
    minValue: 30,
    maxValue: 90,
    stepValue: 5,
    description: 'يحلّل الضوء الأبيض إلى ألوان الطيف المستمر.',
  },
  {
    kind: 'convex_lens',
    name: 'عدسة محدبة على حامل',
    shortLabel: 'عدسة محدبة',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف5',
    accent: '#7dd3fc',
    unitLabel: 'cm',
    defaultValue: 15,
    minValue: 5,
    maxValue: 30,
    stepValue: 1,
    description: 'عدسة لامة لتركيز الأشعة الضوئية وتجارب البصريات.',
  },
  {
    kind: 'laser_pointer',
    name: 'قلم ليزر أحادي اللون',
    shortLabel: 'ليزر',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف5 وف8',
    accent: '#ef4444',
    unitLabel: 'حالة',
    defaultValue: 1,
    minValue: 0,
    maxValue: 1,
    stepValue: 1,
    description: 'يطلق شعاعاً أحادي الطول الموجي متشاكهاً ومستقيماً.',
  },
  {
    kind: 'polarizer',
    name: 'شريحة استقطاب (تورمالين)',
    shortLabel: 'مستقطب تورمالين',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف5 ص166',
    accent: '#34d399',
    unitLabel: '°',
    defaultValue: 0,
    minValue: 0,
    maxValue: 90,
    stepValue: 5,
    description: 'تدور لتقليل شدة الضوء النافذ وفق قانون مالوس I = Imax cos²θ.',
  },
  {
    kind: 'solar_panel',
    name: 'لوح خلايا شمسية (P-N)',
    shortLabel: 'لوح شمسي',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'الفصل 8',
    accent: '#0ea5e9',
    unitLabel: '%',
    defaultValue: 80,
    minValue: 0,
    maxValue: 100,
    stepValue: 5,
    description: 'يحوّل الطاقة الضوئية إلى جهد كهربائي مستمر لتشغيل الدائرة.',
    posOffset: [-0.45, 0.2, 0.45],
    negOffset: [0.45, 0.2, 0.45],
  },
  {
    kind: 'wind_turbine',
    name: 'توربين رياح (≥ 5.4 m/s)',
    shortLabel: 'توربين رياح',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'الفصل 8',
    accent: '#14b8a6',
    unitLabel: 'm/s',
    defaultValue: 8,
    minValue: 0,
    maxValue: 15,
    stepValue: 0.5,
    description: 'يحوّل طاقة الرياح الحركية إلى جهد كهربائي عند سرعة ≥ 5.4 m/s.',
    posOffset: [-0.3, 0.2, 0.25],
    negOffset: [0.3, 0.2, 0.25],
  },
];

export const INSTRUMENT_MAP: Record<InstrumentKind, InstrumentCatalogItem> = INSTRUMENT_CATALOG.reduce(
  (acc, item) => {
    acc[item.kind] = item;
    return acc;
  },
  {} as Record<InstrumentKind, InstrumentCatalogItem>
);

export const POWER_SOURCE_KINDS: Set<InstrumentKind> = new Set([
  'psu',
  'battery_1_5v',
  'battery_9v',
  'car_battery',
  'lemon_cell',
  'hand_generator',
  'ac_generator',
  'solar_panel',
  'wind_turbine',
]);

export const LOAD_RESISTANCE_MAP: Partial<Record<InstrumentKind, number>> = {
  bulb: 6,
  led_diode: 12,
  dc_motor: 5,
  fan_load: 6,
  buzzer: 10,
  heater_coil: 8,
  solenoid: 4,
  electromagnet: 4,
  inductor_coil: 2,
};

export const SWITCH_KINDS: Set<InstrumentKind> = new Set([
  'knife_switch',
  'switch_3way',
  'push_button',
  'pn_diode',
]);

export function getTerminalWorldPos(
  item: PlacedInstrument,
  terminal: WireTerminal
): [number, number, number] {
  const slot = BENCH_SLOTS[item.slotIndex];
  if (!slot) return [0, 0.28, 0];
  const spec = INSTRUMENT_MAP[item.kind];
  const local: [number, number, number] =
    terminal === 'pos'
      ? spec.posOffset ?? [-0.42, 0.26, 0.36]
      : terminal === 'neg'
        ? spec.negOffset ?? [0.42, 0.26, 0.36]
        : [0, 0.22, 0.36];
  const cos = Math.cos(item.rotationY);
  const sin = Math.sin(item.rotationY);
  const rx = local[0] * cos + local[2] * sin;
  const rz = -local[0] * sin + local[2] * cos;
  return [slot.x + rx, local[1], slot.z + rz];
}

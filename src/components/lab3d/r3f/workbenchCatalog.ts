export type InstrumentKind =
  | 'psu'
  | 'voltmeter'
  | 'ammeter'
  | 'galvanometer'
  | 'ohmmeter'
  | 'resistor_box'
  | 'capacitor'
  | 'switch_3way'
  | 'knife_switch'
  | 'fuse_holder'
  | 'bulb'
  | 'lemon_cell'
  | 'electroscope'
  | 'rubber_rod'
  | 'metal_sphere'
  | 'bar_magnet'
  | 'compass'
  | 'solenoid'
  | 'ac_generator'
  | 'transformer'
  | 'solar_panel'
  | 'wind_turbine';

export type InstrumentCategory = 'power' | 'meters' | 'circuit' | 'electrostatics' | 'magnetism' | 'energy';

export interface WireColorOption {
  id: string;
  label: string;
  hex: string;
}

export const WIRE_COLORS: WireColorOption[] = [
  { id: 'orange', label: 'برتقالي (موجب / مسار)', hex: '#f97316' },
  { id: 'blue', label: 'أزرق (متعادل N)', hex: '#38bdf8' },
  { id: 'red', label: 'أحمر (سلك حي L)', hex: '#ef4444' },
  { id: 'green', label: 'أخضر (تأريض E)', hex: '#10b981' },
  { id: 'gold', label: 'أصفر (إشارة / قياس)', hex: '#eab308' },
];

export interface CustomWire {
  id: string;
  fromId: string;
  toId: string;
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
  // Power Sources
  {
    kind: 'psu',
    name: 'مجهّز قدرة مستمر (DC Power)',
    shortLabel: 'مجهّز DC',
    category: 'power',
    categoryLabel: 'الطاقة',
    chapterRef: 'الفصل 3 و 4',
    accent: '#f97316',
    unitLabel: 'V',
    defaultValue: 10,
    minValue: 1,
    maxValue: 24,
    stepValue: 1,
    description: 'مصدر تيار مستمر متغير الجهد لتغذية الدوائر الكهربائية.',
  },
  {
    kind: 'lemon_cell',
    name: 'خلية كلفانية بسيطة / ليمون',
    shortLabel: 'خلية بسيطة',
    category: 'power',
    categoryLabel: 'الطاقة',
    chapterRef: 'الفصل 4',
    accent: '#10b981',
    unitLabel: '%',
    defaultValue: 85,
    minValue: 30,
    maxValue: 100,
    stepValue: 5,
    description: 'تحوّل الطاقة الكيميائية إلى كهربائية بقطبي النحاس والخارصين.',
  },
  {
    kind: 'transformer',
    name: 'محولة كهربائية (قلب حديدي)',
    shortLabel: 'محولة',
    category: 'power',
    categoryLabel: 'الطاقة',
    chapterRef: 'الفصل 7',
    accent: '#a855f7',
    unitLabel: 'N₂/N₁',
    defaultValue: 2,
    minValue: 0.25,
    maxValue: 4,
    stepValue: 0.25,
    description: 'ترفع أو تخفض الفولطية المتناوبة (AC) بمبدأ الحث المتبادل.',
  },
  {
    kind: 'ac_generator',
    name: 'مولد كهربائي (ملف دوّار)',
    shortLabel: 'مولد AC',
    category: 'power',
    categoryLabel: 'الطاقة',
    chapterRef: 'الفصل 6',
    accent: '#38bdf8',
    unitLabel: 'RPM',
    defaultValue: 120,
    minValue: 0,
    maxValue: 300,
    stepValue: 15,
    description: 'يحوّل الطاقة الميكانيكية إلى كهربائية عبر دوران ملف في مجال مغناطيسي.',
  },

  // Measuring Instruments
  {
    kind: 'voltmeter',
    name: 'فولتميتر رقمي (DC Voltmeter)',
    shortLabel: 'فولتميتر',
    category: 'meters',
    categoryLabel: 'القياس',
    chapterRef: 'الفصل 3',
    accent: '#38bdf8',
    unitLabel: 'V',
    defaultValue: 10,
    minValue: 0,
    maxValue: 30,
    stepValue: 0.5,
    description: 'جهاز لقياس فرق الجهد الكهربائي ويُربط على التوازي.',
  },
  {
    kind: 'ammeter',
    name: 'أميتر رقمي (Ammeter)',
    shortLabel: 'أميتر',
    category: 'meters',
    categoryLabel: 'القياس',
    chapterRef: 'الفصل 3',
    accent: '#eab308',
    unitLabel: 'A',
    defaultValue: 1.0,
    minValue: 0,
    maxValue: 10,
    stepValue: 0.1,
    description: 'جهاز لقياس شدة التيار الكهربائي ويُربط على التوالي.',
  },
  {
    kind: 'galvanometer',
    name: 'كلفانومتر حساس',
    shortLabel: 'كلفانومتر',
    category: 'meters',
    categoryLabel: 'القياس',
    chapterRef: 'الفصل 4 و 6',
    accent: '#34d399',
    unitLabel: 'mA',
    defaultValue: 15,
    minValue: -50,
    maxValue: 50,
    stepValue: 5,
    description: 'يتحسس التيارات الكهربائية الضعيفة جداً ويحدد اتجاهها.',
  },
  {
    kind: 'ohmmeter',
    name: 'أوميتر رقمي (Ohmmeter)',
    shortLabel: 'أوميتر',
    category: 'meters',
    categoryLabel: 'القياس',
    chapterRef: 'الفصل 3',
    accent: '#fb923c',
    unitLabel: 'Ω',
    defaultValue: 100,
    minValue: 1,
    maxValue: 1000,
    stepValue: 10,
    description: 'جهاز مخصص لقياس المقاومة الكهربائية مباشرة بالأوم.',
  },

  // Circuit Elements
  {
    kind: 'resistor_box',
    name: 'صندوق مقاومة (Resistor)',
    shortLabel: 'مقاومة',
    category: 'circuit',
    categoryLabel: 'الدارة',
    chapterRef: 'الفصل 3',
    accent: '#94a3b8',
    unitLabel: 'kΩ',
    defaultValue: 10,
    minValue: 1,
    maxValue: 50,
    stepValue: 1,
    description: 'مقاومة كهربائية قابلة للضبط للتحكم بشدة التيار.',
  },
  {
    kind: 'capacitor',
    name: 'متسعة كهروليتية (RC)',
    shortLabel: 'متسعة',
    category: 'circuit',
    categoryLabel: 'الدارة',
    chapterRef: 'مرجع بصري',
    accent: '#06b6d4',
    unitLabel: 'µF',
    defaultValue: 47,
    minValue: 10,
    maxValue: 220,
    stepValue: 1,
    description: 'عنصر يخزن الطاقة الكهربائية بشكل شحنة على لوحيه (مرجع بصري).',
  },
  {
    kind: 'switch_3way',
    name: 'مفتاح قلاب ثلاثي (شحن/فصل/تفريغ)',
    shortLabel: 'مفتاح ثلاثي',
    category: 'circuit',
    categoryLabel: 'الدارة',
    chapterRef: 'الفصل 3',
    accent: '#f59e0b',
    unitLabel: 'وضع',
    defaultValue: 0,
    minValue: -1,
    maxValue: 1,
    stepValue: 1,
    description: 'يتحكم بفتح أو غلق المسار وتحويل اتجاه الدارة.',
  },
  {
    kind: 'knife_switch',
    name: 'مفتاح سكيني مفرد (فتح / غلق)',
    shortLabel: 'مفتاح مفرد',
    category: 'circuit',
    categoryLabel: 'الدارة',
    chapterRef: 'الفصل 3',
    accent: '#fbbf24',
    unitLabel: 'حالة',
    defaultValue: 1,
    minValue: 0,
    maxValue: 1,
    stepValue: 1,
    description: 'مفتاح كهربائي بسيط لفتح الدائرة أو إغلاقها.',
  },
  {
    kind: 'fuse_holder',
    name: 'فاصم أمان زجاجي (Fuse)',
    shortLabel: 'فاصم أمان',
    category: 'circuit',
    categoryLabel: 'الدارة',
    chapterRef: 'الفصل 5',
    accent: '#f87171',
    unitLabel: 'A',
    defaultValue: 10,
    minValue: 1,
    maxValue: 20,
    stepValue: 1,
    description: 'يحمي الدائرة والأجهزة بالانصهار عند زيادة التيار عن الحد المسموح به.',
  },
  {
    kind: 'bulb',
    name: 'مصباح كهربائي مع قاعدة',
    shortLabel: 'مصباح',
    category: 'circuit',
    categoryLabel: 'الدارة',
    chapterRef: 'الفصل 3 و 5',
    accent: '#fbbf24',
    unitLabel: '%',
    defaultValue: 75,
    minValue: 0,
    maxValue: 100,
    stepValue: 5,
    description: 'حمل ضوئي يوضح مرور التيار وتأثير الربط بالتوالي والتوازي.',
  },

  // Electrostatics
  {
    kind: 'electroscope',
    name: 'كشاف كهربائي (Gold-Leaf)',
    shortLabel: 'كشاف',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#facc15',
    unitLabel: '°',
    defaultValue: 24,
    minValue: 0,
    maxValue: 55,
    stepValue: 1,
    description: 'يكشف وجود الشحنة الساكنة عبر انفراج الورقتين الذهبيتين.',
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
    defaultValue: 5,
    minValue: -10,
    maxValue: 10,
    stepValue: 1,
    description: 'تُستعمل لتجارب الشحن بالتماس والحث والشحنات المقيدة والطليقة.',
  },
  {
    kind: 'rubber_rod',
    name: 'ساق مطاط / زجاج مشحونة',
    shortLabel: 'ساق مشحونة',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#eab308',
    unitLabel: '°',
    defaultValue: 0,
    minValue: -35,
    maxValue: 35,
    stepValue: 5,
    description: 'أداة الشحن بالدلك أو الحث عند تقريبها من الأجسام المتعادلة.',
  },

  // Magnetism & Electromagnetism
  {
    kind: 'bar_magnet',
    name: 'ساق مغناطيسية (N / S)',
    shortLabel: 'مغناطيس',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 2',
    accent: '#ef4444',
    unitLabel: '×',
    defaultValue: 1.0,
    minValue: 0.5,
    maxValue: 1.8,
    stepValue: 0.1,
    description: 'مغناطيس دائمي بقطب شمالي (أحمر) وجنوبي (أزرق).',
  },
  {
    kind: 'compass',
    name: 'بوصلة مغناطيسية',
    shortLabel: 'بوصلة',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 2 و 6',
    accent: '#38bdf8',
    unitLabel: '°',
    defaultValue: 20,
    minValue: -180,
    maxValue: 180,
    stepValue: 5,
    description: 'إبرة حرة الدوران تحدد اتجاه المجال المغناطيسي.',
  },
  {
    kind: 'solenoid',
    name: 'ملف محلزن (مغناطيس كهربائي)',
    shortLabel: 'ملف محلزن',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 6',
    accent: '#f97316',
    unitLabel: 'A',
    defaultValue: 2.5,
    minValue: 0,
    maxValue: 6,
    stepValue: 0.5,
    description: 'ملف نحاسي حول قلب حديد مطاوع يولّد مجالاً مغناطيسياً عند مرور التيار.',
  },

  // Renewable Energy
  {
    kind: 'solar_panel',
    name: 'لوح خلايا شمسية (P-N)',
    shortLabel: 'لوح شمسي',
    category: 'energy',
    categoryLabel: 'طاقة متجددة',
    chapterRef: 'الفصل 8',
    accent: '#0ea5e9',
    unitLabel: '%',
    defaultValue: 80,
    minValue: 0,
    maxValue: 100,
    stepValue: 5,
    description: 'يحوّل الطاقة الضوئية مباشرة إلى طاقة كهربائية.',
  },
  {
    kind: 'wind_turbine',
    name: 'توربين رياح (≥ 5.4 m/s)',
    shortLabel: 'توربين رياح',
    category: 'energy',
    categoryLabel: 'طاقة متجددة',
    chapterRef: 'الفصل 8',
    accent: '#14b8a6',
    unitLabel: 'm/s',
    defaultValue: 8,
    minValue: 0,
    maxValue: 15,
    stepValue: 0.5,
    description: 'يحوّل طاقة الرياح الحركية إلى طاقة كهربائية.',
  },
];

export const INSTRUMENT_MAP: Record<InstrumentKind, InstrumentCatalogItem> = INSTRUMENT_CATALOG.reduce(
  (acc, item) => {
    acc[item.kind] = item;
    return acc;
  },
  {} as Record<InstrumentKind, InstrumentCatalogItem>
);

export type BenchPresetId = 'rc_reference' | 'ohms_bench' | 'magnet_electro' | 'empty';

export function buildPresetLayout(preset: BenchPresetId): PlacedInstrument[] {
  if (preset === 'rc_reference') {
    return [
      { id: 'inst-psu-1', kind: 'psu', slotIndex: 0, rotationY: 0, value: 10 },
      { id: 'inst-res-1', kind: 'resistor_box', slotIndex: 2, rotationY: 0, value: 10 },
      { id: 'inst-vm-1', kind: 'voltmeter', slotIndex: 4, rotationY: -0.18, value: 1.02 },
      { id: 'inst-sw-1', kind: 'switch_3way', slotIndex: 11, rotationY: 0, value: 1 },
      { id: 'inst-cap-1', kind: 'capacitor', slotIndex: 13, rotationY: 0, value: 47 },
    ];
  }
  if (preset === 'ohms_bench') {
    return [
      { id: 'inst-psu-2', kind: 'psu', slotIndex: 5, rotationY: 0, value: 12 },
      { id: 'inst-amm-2', kind: 'ammeter', slotIndex: 2, rotationY: 0, value: 1.5 },
      { id: 'inst-vm-2', kind: 'voltmeter', slotIndex: 9, rotationY: -0.15, value: 12 },
      { id: 'inst-b1-2', kind: 'bulb', slotIndex: 11, rotationY: 0, value: 80 },
      { id: 'inst-b2-2', kind: 'bulb', slotIndex: 13, rotationY: 0, value: 80 },
    ];
  }
  if (preset === 'magnet_electro') {
    return [
      { id: 'inst-es-3', kind: 'electroscope', slotIndex: 5, rotationY: 0, value: 28 },
      { id: 'inst-mag-3', kind: 'bar_magnet', slotIndex: 7, rotationY: 0, value: 1.2 },
      { id: 'inst-cmp-3', kind: 'compass', slotIndex: 12, rotationY: 0, value: 35 },
      { id: 'inst-sol-3', kind: 'solenoid', slotIndex: 9, rotationY: 0, value: 3.0 },
    ];
  }
  return [];
}

export interface PresetWire {
  fromSlot: number;
  toSlot: number;
  color: string;
  height?: number;
  animated?: boolean;
}

export function getPresetWires(preset: BenchPresetId, items: PlacedInstrument[]): PresetWire[] {
  const occupied = new Set(items.map((i) => i.slotIndex));
  if (preset === 'rc_reference') {
    const pairs: PresetWire[] = [
      { fromSlot: 0, toSlot: 11, color: '#f97316', height: 0.78, animated: true },
      { fromSlot: 0, toSlot: 2, color: '#38bdf8', height: 0.65 },
      { fromSlot: 2, toSlot: 13, color: '#f97316', height: 0.85, animated: true },
      { fromSlot: 11, toSlot: 13, color: '#38bdf8', height: 0.52 },
      { fromSlot: 13, toSlot: 4, color: '#f97316', height: 0.74, animated: true },
    ];
    return pairs.filter((w) => occupied.has(w.fromSlot) && occupied.has(w.toSlot));
  }
  if (preset === 'ohms_bench') {
    const pairs: PresetWire[] = [
      { fromSlot: 5, toSlot: 2, color: '#f97316', height: 0.76, animated: true },
      { fromSlot: 2, toSlot: 13, color: '#f97316', height: 0.7, animated: true },
      { fromSlot: 13, toSlot: 11, color: '#38bdf8', height: 0.45, animated: true },
      { fromSlot: 11, toSlot: 5, color: '#38bdf8', height: 0.62, animated: true },
      { fromSlot: 13, toSlot: 9, color: '#eab308', height: 0.6 },
    ];
    return pairs.filter((w) => occupied.has(w.fromSlot) && occupied.has(w.toSlot));
  }
  return [];
}

import { QuizQuestion } from './quizzesAndProblems';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export interface InfiniteGeneratedQuestion extends Omit<QuizQuestion, 'pageBook'> {
  pageBook?: number | null;
  isInfiniteParametric?: boolean;
  isAiGenerated?: boolean;
}

export function generateInfiniteProblem(
  grade: 'grade3' | 'grade6',
  chapterFilter: number | 'all' = 'all'
): InfiniteGeneratedQuestion {
  const uid = `inf-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

  if (grade === 'grade3') {
    const allowed = chapterFilter === 'all' ? [1, 3, 4, 5, 7, 9] : [chapterFilter];
    const pool: (() => InfiniteGeneratedQuestion)[] = [];

    if (allowed.includes(1)) {
      pool.push(() => {
        const nMult = randInt(2, 12);
        const qMicro = nMult * 1.6;
        const ans = `${nMult}e13`;
        const ansPlain = String(nMult);
        return {
          id: uid,
          chapterId: 1,
          type: 'fill',
          prompt: `جسم مشحون بشحنة مقدارها (${qMicro.toFixed(1)} µC). كم عدد الإلكترونات التي اكتسبها أو فقدها بوحدة (×10¹³ إلكترون)؟ (علماً أن شحنة الإلكترون e = 1.6×10⁻¹⁹ C).`,
          correctAnswer: ansPlain,
          acceptedAliases: [ansPlain, `${ansPlain}.0`, ans, `${ansPlain}×10¹³`],
          hint: 'استخدم قانون n = q / e بعد تحويل المايكروكولوم إلى كولوم بالضرب في 10⁻⁶.',
          explanation: `n = (${qMicro.toFixed(1)} × 10⁻⁶) / (1.6 × 10⁻¹⁹) = ${nMult} × 10¹³ إلكترون.`,
          isInfiniteParametric: true,
        };
      });
    }

    if (allowed.includes(3) || allowed.length === 0 || pool.length === 0) {
      pool.push(() => {
        const r = pick([2, 4, 5, 6, 8, 10, 12]);
        const i = pick([1, 2, 3, 4, 5]);
        const v = r * i;
        return {
          id: uid,
          chapterId: 3,
          type: 'fill',
          prompt: `مقاومة كهربائية مقدارها (${r} Ω) يمر خلالها تيار مستمر شدته (${i} A). احسب مقدار فرق الجهد بين طرفيها بالفولط (V).`,
          correctAnswer: String(v),
          acceptedAliases: [String(v), `${v} V`, `${v}v`],
          hint: 'استعمل قانون أوم: V = I × R.',
          explanation: `V = I × R = ${i} × ${r} = ${v} V.`,
          isInfiniteParametric: true,
        };
      });
      pool.push(() => {
        const r1 = pick([2, 3, 4, 6, 8]);
        const r2 = pick([3, 4, 5, 6, 10]);
        const req = r1 + r2;
        return {
          id: uid,
          chapterId: 3,
          type: 'mcq',
          prompt: `مقاومتان (R₁ = ${r1} Ω) و(R₂ = ${r2} Ω) رُبطتا على التوالي. ما مقدار المقاومة المكافئة (Req)؟`,
          options: [`${req} Ω`, `${Math.max(1, Math.abs(r1 - r2))} Ω`, `${((r1 * r2) / (r1 + r2)).toFixed(1)} Ω`, `${req + 2} Ω`],
          correctAnswer: `${req} Ω`,
          hint: 'في ربط التوالي تُجمع المقاومات مباشرةً.',
          explanation: `Req = R₁ + R₂ = ${r1} + ${r2} = ${req} Ω.`,
          isInfiniteParametric: true,
        };
      });
    }

    if (allowed.includes(4)) {
      pool.push(() => {
        const q = pick([4, 6, 8, 10, 12, 20]);
        const w = q * randInt(2, 6);
        const emf = w / q;
        return {
          id: uid,
          chapterId: 4,
          type: 'fill',
          prompt: `انجزت بطارية شغلاً مقداره (${w} J) لتحريك شحنة قدرها (${q} C). احسب مقدار القوة الدافعة الكهربائية (emf) بالفولط.`,
          correctAnswer: String(emf),
          acceptedAliases: [String(emf), `${emf} V`, `${emf}.0`],
          hint: 'تذكّر العلاقة emf = W / q.',
          explanation: `emf = W / q = ${w} / ${q} = ${emf} V.`,
          isInfiniteParametric: true,
        };
      });
    }

    if (allowed.includes(5)) {
      pool.push(() => {
        const v = pick([110, 220]);
        const i = pick([2, 3, 4, 5, 6, 10]);
        const p = v * i;
        return {
          id: uid,
          chapterId: 5,
          type: 'fill',
          prompt: `جهاز كهربائي يعمل على فرق جهد (${v} V) وينساب فيه تيار مقداره (${i} A). احسب قدرته الكهربائية بالواط (W).`,
          correctAnswer: String(p),
          acceptedAliases: [String(p), `${p} W`],
          hint: 'استخدم قانون القدرة الكهربائية P = I × V.',
          explanation: `P = I × V = ${i} × ${v} = ${p} W.`,
          isInfiniteParametric: true,
        };
      });
    }

    if (allowed.includes(7)) {
      pool.push(() => {
        const n1 = pick([200, 400, 500, 600]);
        const factor = pick([2, 3, 4, 0.5]);
        const n2 = Math.round(n1 * factor);
        const v1 = pick([120, 220, 240]);
        const v2 = Math.round((v1 * n2) / n1);
        return {
          id: uid,
          chapterId: 7,
          type: 'fill',
          prompt: `محولة كهربائية مثالية عدد لفات ملفها الابتدائي (${n1}) لفة والثانوي (${n2}) لفة، رُبطت بمصدر فولطية متناوبة (${v1} V). احسب الفولطية الخارجة (V₂).`,
          correctAnswer: String(v2),
          acceptedAliases: [String(v2), `${v2} V`],
          hint: 'استعمل نسبة التحويل في المحولة المثالية: V₂ / V₁ = N₂ / N₁.',
          explanation: `V₂ = V₁ × (N₂ / N₁) = ${v1} × (${n2}/${n1}) = ${v2} V.`,
          isInfiniteParametric: true,
        };
      });
    }

    if (allowed.includes(9)) {
      pool.push(() => {
        const h = pick([2, 3, 4, 5, 6, 8]);
        const tGround = pick([20, 25, 30, 35]);
        const tTop = (tGround - h * 6.5).toFixed(1);
        return {
          id: uid,
          chapterId: 9,
          type: 'fill',
          prompt: `إذا كانت درجة الحرارة عند سطح الأرض (${tGround} °C)، فكم تصبح عند ارتفاع (${h} km) ضمن طبقة التروبوسفير؟ (معدل التناقص 6.5°C لكل 1 km).`,
          correctAnswer: tTop,
          acceptedAliases: [tTop, tTop.replace('.0', ''), `${tTop}°C`],
          hint: 'اضرب الارتفاع بالكيلومتر في 6.5 ثم اطرحه من درجة حرارة سطح الأرض.',
          explanation: `T = ${tGround} − (${h} × 6.5) = ${tTop} °C.`,
          isInfiniteParametric: true,
        };
      });
    }

    return pick(pool)();
  }

  // Grade 6 Scientific Infinite Parametric Generator
  const allowed6 = chapterFilter === 'all' ? [1, 2, 3, 5, 6, 9] : [chapterFilter];
  const pool6: (() => InfiniteGeneratedQuestion)[] = [];

  if (allowed6.includes(1) || pool6.length === 0) {
    pool6.push(() => {
      const c = pick([2, 4, 5, 6, 8, 10, 20]);
      const v = pick([10, 12, 20, 24, 30]);
      const q = c * v;
      return {
        id: uid,
        chapterId: 1,
        type: 'fill',
        prompt: `متسعة ذات صفيحتين متوازيتين سعتها (${c} µF) رُبطت إلى فرق جهد مستمر قدره (${v} V). احسب مقدار الشحنة المختزنة في أي من صفيحتيها بوحدة (µC).`,
        correctAnswer: String(q),
        acceptedAliases: [String(q), `${q} µC`],
        hint: 'تذكّر العلاقة الأساسية للمتسعة: C = q / ΔV.',
        explanation: `q = C × ΔV = ${c} × ${v} = ${q} µC.`,
        isInfiniteParametric: true,
      };
    });
    pool6.push(() => {
      const c = pick([4, 6, 8, 10]);
      const k = pick([2, 3, 4, 5]);
      const ck = c * k;
      return {
        id: uid,
        chapterId: 1,
        type: 'mcq',
        prompt: `متسعة سعتها (${c} µF) والهواء عازل بين صفيحتيها. أُدخل لوح عازل ثابت عزله (k = ${k}) يملأ الحيز بينهما. ما سعتها الجديدة؟`,
        options: [`${ck} µF`, `${(c / k).toFixed(1)} µF`, `${c + k} µF`, `${ck * 2} µF`],
        correctAnswer: `${ck} µF`,
        hint: 'إدخال عازل يضاعف السعة بمعامل ثابت العزل k.',
        explanation: `Ck = k × C = ${k} × ${c} = ${ck} µF.`,
        isInfiniteParametric: true,
      };
    });
  }

  if (allowed6.includes(2)) {
    pool6.push(() => {
      const n = pick([50, 100, 200, 500]);
      const dPhi = pick([0.02, 0.04, 0.05, 0.1]);
      const dt = pick([0.1, 0.2, 0.5]);
      const emf = (n * dPhi) / dt;
      return {
        id: uid,
        chapterId: 2,
        type: 'fill',
        prompt: `ملف عدد لفاته (${n}) لفة، تغيّر الفيض المغناطيسي الذي يخترقه بمقدار (${dPhi} Wb) خلال زمن قدره (${dt} s). احسب مقدار القوة الدافعة الكهربائية المحتثة (|εind|) بالفولط.`,
        correctAnswer: String(Number(emf.toFixed(1))),
        acceptedAliases: [String(Number(emf.toFixed(1))), `${emf.toFixed(1)} V`],
        hint: 'استعمل قانون فاراداي: |εind| = N × (ΔΦB / Δt).',
        explanation: `|εind| = ${n} × (${dPhi} / ${dt}) = ${emf.toFixed(1)} V.`,
        isInfiniteParametric: true,
      };
    });
  }

  if (allowed6.includes(3)) {
    pool6.push(() => {
      const f = pick([50, 100, 200]);
      const l = pick([0.1, 0.2, 0.5]);
      const xlPi = 2 * f * l;
      return {
        id: uid,
        chapterId: 3,
        type: 'fill',
        prompt: `محث صرف معامل حثه الذاتي (${l} H) مربوط بمصدر تيار متناوب تردده (${f} Hz). احسب مقدار رادة الحث (XL) بدلالة (π Ω) — اكتب الرقم قبل π فقط.`,
        correctAnswer: String(Number(xlPi.toFixed(1))),
        acceptedAliases: [String(Number(xlPi.toFixed(1))), `${xlPi}π`],
        hint: 'طبّق قانون رادة الحث XL = 2π f L.',
        explanation: `XL = 2 × π × ${f} × ${l} = ${xlPi}π Ω.`,
        isInfiniteParametric: true,
      };
    });
  }

  if (allowed6.includes(5)) {
    pool6.push(() => {
      const dMm = pick([0.2, 0.4, 0.5]);
      const dyMm = pick([1.0, 1.5, 2.0, 2.5]);
      const lM = pick([1, 2]);
      const lambdaNm = Math.round(((dyMm * 1e-3) * (dMm * 1e-3) / lM) * 1e9);
      return {
        id: uid,
        chapterId: 5,
        type: 'fill',
        prompt: `في تجربة شقي يونغ كان البعد بين الشقين (${dMm} mm)، وبعد الشاشة (${lM} m)، وفاصلة الهدب (${dyMm} mm). احسب الطول الموجي (λ) بوحدة النانومتر (nm).`,
        correctAnswer: String(lambdaNm),
        acceptedAliases: [String(lambdaNm), `${lambdaNm} nm`],
        hint: 'استعمل العلاقة λ = (Δy × d) / L بعد تحويل المليمتر إلى متر (×10⁻³) ثم الناتج للنانومتر (×10⁹).',
        explanation: `λ = (${dyMm}×10⁻³ × ${dMm}×10⁻³) / ${lM} = ${lambdaNm} nm.`,
        isInfiniteParametric: true,
      };
    });
  }

  if (allowed6.includes(6)) {
    pool6.push(() => {
      const hf = pick([4.0, 4.5, 5.2, 6.0, 7.5]);
      const phi = pick([2.0, 2.2, 2.5, 3.0]);
      const kmax = Number((hf - phi).toFixed(1));
      return {
        id: uid,
        chapterId: 6,
        type: 'fill',
        prompt: `سقط فوتون طاقته (${hf.toFixed(1)} eV) على سطح فلز دالة شغله (${phi.toFixed(1)} eV). احسب الطاقة الحركية العظمى للإلكترونات المنبعثة (Kmax) بوحدة (eV).`,
        correctAnswer: String(kmax),
        acceptedAliases: [String(kmax), `${kmax} eV`, kmax.toFixed(1)],
        hint: 'استعمل معادلة أينشتاين الكهروضوئية: Kmax = Ephoton − Φ.',
        explanation: `Kmax = ${hf.toFixed(1)} − ${phi.toFixed(1)} = ${kmax} eV.`,
        isInfiniteParametric: true,
      };
    });
  }

  if (allowed6.includes(9)) {
    pool6.push(() => {
      const n0 = pick([80, 160, 320, 400]);
      const halves = pick([1, 2, 3, 4]);
      const remaining = n0 / Math.pow(2, halves);
      return {
        id: uid,
        chapterId: 9,
        type: 'fill',
        prompt: `عينة مشعة كتلتها الابتدائية (${n0} g). كم غراماً يتبقى منها بعد مرور (${halves}) فترات عمر نصف؟`,
        correctAnswer: String(remaining),
        acceptedAliases: [String(remaining), `${remaining} g`],
        hint: 'تُقسم الكتلة على 2 بعد كل فترة عمر نصف: N = N₀ / 2ⁿ.',
        explanation: `N = ${n0} / 2^${halves} = ${remaining} g.`,
        isInfiniteParametric: true,
      };
    });
  }

  return pick(pool6)();
}

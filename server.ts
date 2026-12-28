import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '64kb' }));

// Allow installed APK (Capacitor) & EXE (Tauri) origins to call the API cleanly
app.use('/api', (req: Request, res: Response, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

const ttsCache = new Map<string, { audioBase64: string; mimeType: string }>();

function compressWavToMp3(wavBuffer: Buffer): Promise<Buffer | null> {
  return new Promise((resolve) => {
    try {
      const ff = spawn('ffmpeg', [
        '-loglevel', 'error',
        '-i', 'pipe:0',
        '-ac', '1',
        '-ar', '24000',
        '-b:a', '48k',
        '-f', 'mp3',
        'pipe:1',
      ]);
      const chunks: Buffer[] = [];
      let settled = false;
      const done = (val: Buffer | null) => {
        if (!settled) {
          settled = true;
          resolve(val);
        }
      };
      ff.stdout.on('data', (d: Buffer) => chunks.push(d));
      ff.on('error', () => done(null));
      ff.on('close', (code) => {
        if (code === 0 && chunks.length > 0) {
          done(Buffer.concat(chunks));
        } else {
          done(null);
        }
      });
      ff.stdin.on('error', () => done(null));
      ff.stdin.end(wavBuffer);
    } catch {
      resolve(null);
    }
  });
}

function getApiKey(): string {
  return process.env.GEMINI_API_KEY?.trim() || '';
}

const ai = new GoogleGenAI({
  apiKey: getApiKey() || 'MISSING_KEY',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const audioAi = new GoogleGenAI({
  apiKey: getApiKey() || 'MISSING_KEY',
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function handleGeminiError(err: unknown, res: Response, fallbackMsg: string) {
  const message = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|PERMISSION_DENIED|403/i.test(message)) {
    return res.status(403).json({
      error: 'مفتاح الخدمة غير صالح أو غير مفعّل. يرجى التحقق من GEMINI_API_KEY في لوحة الأسرار (Settings > Secrets).',
    });
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(message)) {
    return res.status(429).json({
      error: 'تم تجاوز حصة الطلبات مؤقتاً. انتظر قليلاً ثم أعد المحاولة.',
    });
  }
  return res.status(502).json({ error: fallbackMsg, detail: message.slice(0, 220) });
}

function clampStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, aiConfigured: Boolean(getApiKey()) });
});

// 1. Socratic Iraqi Curriculum Physics Tutor (NEVER gives direct final answer)
app.post('/api/tutor/hint', async (req: Request, res: Response) => {
  if (!getApiKey()) {
    return res.status(503).json({
      error: 'المساعد الذكي غير متاح حالياً لأن GEMINI_API_KEY غير مضبوط على الخادم.',
    });
  }

  const grade = req.body?.grade === 'grade6' ? 'grade6' : 'grade3';
  const question = clampStr(req.body?.question, 800);
  const contextTitle = clampStr(req.body?.contextTitle, 200);
  const contextDetails = clampStr(req.body?.contextDetails, 900);
  const historyRaw = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];

  if (!question) {
    return res.status(400).json({ error: 'يرجى كتابة سؤالك أولاً.' });
  }

  const gradeLabel = grade === 'grade6'
    ? 'السادس العلمي العراقي (فيزياء المتسعات، الحث الكهرومغناطيسي، التيار المتناوب، الموجات الكهرومغناطيسية، البصريات الفيزيائية، الفيزياء الحديثة، إلكترونيات الحالة الصلبة، الأطياف والليزر، النسبية، النووية)'
    : 'الثالث المتوسط العراقي (الكهربائية الساكنة، المغناطيسية، التيار الكهربائي، البطاريات والقوة الدافعة، القدرة والطاقة، الكهرومغناطيسية، المحولة الكهربائية، مصادر الطاقة، فيزياء الجو والاتصالات)';

  const systemInstruction = `أنت مساعد فيزياء تعليمي ذكي وودود مخصص لطلبة العراق في منهج ${gradeLabel}.
قواعد صارمة لا يجوز مخالفتها أبداً:
1. أجب باللغة العربية الواضحة وبالمصطلحات المعتمدة في المنهج العراقي (مثل: فرق الجهد، الفولطية، التيار، المتسعة، القوة الدافعة الكهربائية، المحولة، المايكروكولوم).
2. ممنوع منعاً باتاً إعطاء الإجابة النهائية الرقمية أو الاختيار الصحيح مباشرةً أو حل المسألة بالكامل للطالب، حتى لو طلب الطالب ذلك بإلحاح.
3. قدّم بدلاً من ذلك: تلميحاً ذكياً، أو اسم القانون المناسب فقط، أو خطوة التفكير الأولى، أو سؤالاً توجيهياً قصيراً يقود الطالب لاكتشاف الحل بنفسه.
4. كن مختصراً وعملياً (3 إلى 5 جمل كحد أقصى) وبأسلوب مشجّع ومحفّز.
5. إذا كان الطالب يجري تجربة عملية، اربط التلميح بما يلاحظه في التجربة وتغيّر القراءات.
6. استخدم الرموز العلمية البسيطة والواضحة مثل (I = V / R) و(C = q / V) دون تعقيد غير ضروري.`;

  const contextBlock = contextTitle || contextDetails
    ? `السياق الحالي داخل التطبيق:\n- العنوان: ${contextTitle || 'غير محدد'}\n- التفاصيل والقراءات: ${contextDetails || 'لا توجد'}\n\n`
    : '';

  const historyLines = historyRaw
    .map((m: { role?: string; text?: string }) => {
      const role = m?.role === 'assistant' ? 'المساعد' : 'الطالب';
      const txt = clampStr(m?.text, 500);
      return txt ? `${role}: ${txt}` : '';
    })
    .filter(Boolean)
    .join('\n');

  const prompt = `${contextBlock}${historyLines ? `محادثة سابقة:\n${historyLines}\n\n` : ''}سؤال الطالب الحالي:\n${question}`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'لم يرجع المساعد الذكي نصاً هذه المرة. حاول إعادة صياغة سؤالك.' });
    }
    return res.json({ reply });
  } catch (err) {
    return handleGeminiError(err, res, 'تعذّر الاتصال بالمساعد الذكي حالياً.');
  }
});

// 2. Infinite AI Question Generator (Iraqi ministerial-style structured JSON)
app.post('/api/quiz/generate', async (req: Request, res: Response) => {
  if (!getApiKey()) {
    return res.status(503).json({
      error: 'توليد الأسئلة بالذكاء الاصطناعي غير متاح حالياً لأن GEMINI_API_KEY غير مضبوط. يمكنك استخدام مولّد المسائل الفوري دون إنترنت.',
    });
  }

  const grade = req.body?.grade === 'grade6' ? 'grade6' : 'grade3';
  const chapterName = clampStr(req.body?.chapterName, 140) || 'الفيزياء العامة للمنهج';
  const chapterId = Number.isFinite(Number(req.body?.chapterId)) ? Math.max(1, Math.min(10, Number(req.body.chapterId))) : 1;
  const preferredType = ['mcq', 'tf', 'fill', 'explain'].includes(req.body?.questionType)
    ? String(req.body.questionType)
    : 'mcq';

  const gradeName = grade === 'grade6' ? 'السادس العلمي العراقي' : 'الثالث المتوسط العراقي';
  const nonce = Math.floor(Math.random() * 100000);

  const systemInstruction = `أنت واضع أسئلة فيزياء خبير في الامتحانات الوزارية العراقية لمنهج ${gradeName}.
أنشئ سؤالاً واحداً فقط أصيلاً ومتنوعاً ودقيقاً علمياً (رقم التوليد العشوائي: ${nonce}) ضمن الفصل المحدد، واستخدم المصطلحات العراقية الدقيقة.`;

  const userPrompt = `أنشئ سؤال فيزياء واحد بصيغة "${preferredType}" لمنهج ${gradeName} في الفصل ${chapterId}: "${chapterName}".
- إذا كان mcq: قدّم 4 خيارات واضحة في options وتطابق correctAnswer حرفياً أحد الخيارات.
- إذا كان tf: اجعل options ["صح","خطأ"] وcorrectAnswer إما "صح" أو "خطأ".
- إذا كان fill: اترك options مصفوفة فارغة وضع الكلمة/القيمة الدقيقة في correctAnswer.
- إذا كان explain: سؤال تعليل أو فسر علمياً، واترك options مصفوفة فارغة وضع النموذج في correctAnswer.
- قدّم دائماً hint (تلميح توجيهي بدون كشف الحل) وexplanation (الشرح العلمي المختصر).`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: userPrompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            prompt: { type: 'string', description: 'نص السؤال باللغة العربية' },
            options: {
              type: 'array',
              items: { type: 'string' },
              description: 'الخيارات لأسئلة mcq أو tf، وفارغة لغيرها',
            },
            correctAnswer: { type: 'string', description: 'الإجابة الصحيحة الدقيقة' },
            hint: { type: 'string', description: 'تلميح توجيهي دون إعطاء الجواب المباشر' },
            explanation: { type: 'string', description: 'التوضيح العلمي بعد الإجابة' },
          },
          required: ['prompt', 'options', 'correctAnswer', 'hint', 'explanation'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      return res.status(502).json({ error: 'تعذّر توليد السؤال هذه المرة.' });
    }
    const parsed = JSON.parse(raw) as {
      prompt?: string;
      options?: string[];
      correctAnswer?: string;
      hint?: string;
      explanation?: string;
    };

    if (!parsed.prompt || !parsed.correctAnswer) {
      return res.status(502).json({ error: 'صيغة السؤال المُولّد غير مكتملة، حاول مجدداً.' });
    }

    return res.json({
      question: {
        id: `ai-${Date.now()}-${nonce}`,
        chapterId,
        type: preferredType,
        prompt: parsed.prompt.trim(),
        options: Array.isArray(parsed.options) ? parsed.options.map((o) => String(o).trim()).filter(Boolean) : [],
        correctAnswer: parsed.correctAnswer.trim(),
        hint: (parsed.hint || 'فكّر في القانون والعلاقة بين الكميات المذكورة.').trim(),
        explanation: (parsed.explanation || '').trim(),
        isAiGenerated: true,
      },
    });
  } catch (err) {
    return handleGeminiError(err, res, 'تعذّر توليد سؤال جديد بالذكاء الاصطناعي.');
  }
});

// 3. Arabic Voice Narration via Gemini 3.8 Flash-Lite TTS (compressed MP3 + cached)
app.post('/api/tts', async (req: Request, res: Response) => {
  if (!getApiKey()) {
    return res.status(503).json({
      error: 'الشرح الصوتي السحابي غير متاح حالياً.',
    });
  }

  const text = clampStr(req.body?.text, 700);
  if (!text) {
    return res.status(400).json({ error: 'لا يوجد نص لتحويله إلى صوت.' });
  }

  const cached = ttsCache.get(text);
  if (cached) {
    return res.json(cached);
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Clear, warm, patient Arabic physics teacher explaining a lab experiment to students',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'ar',
            voice: 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return res.status(502).json({ error: 'لم يرجع خادم الصوت ملفاً صوتياً هذه المرة.' });
    }

    let finalBase64 = audio.data;
    let finalMime = audio.mime_type || 'audio/wav';
    if (/wav|pcm/i.test(finalMime)) {
      const mp3Buf = await compressWavToMp3(Buffer.from(audio.data, 'base64'));
      if (mp3Buf && mp3Buf.length > 500) {
        finalBase64 = mp3Buf.toString('base64');
        finalMime = 'audio/mpeg';
      }
    }

    const payload = { audioBase64: finalBase64, mimeType: finalMime };
    if (ttsCache.size > 40) {
      const oldest = ttsCache.keys().next().value;
      if (oldest) ttsCache.delete(oldest);
    }
    ttsCache.set(text, payload);

    return res.json(payload);
  } catch (err) {
    return handleGeminiError(err, res, 'تعذّر توليد الشرح الصوتي السحابي.');
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PHYSICS LAB server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

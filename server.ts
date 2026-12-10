import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';
import { GoogleGenAI, PartMediaResolutionLevel, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

interface AnalyzeRequestBody {
  mimeType?: string;
  base64Data?: string;
}

interface LegendEntry {
  code: string;
  name: string;
}

interface PeriodSlotHeader {
  period: string;
  time: string;
}

interface PeriodTimeHeaderGroup {
  appliesToDays: string[];
  slots: PeriodSlotHeader[];
}

interface ExtractRequestBody {
  mimeType?: string;
  base64Data?: string;
  selectedClass?: string;
  detectedClasses?: string[];
  subjectLegend?: LegendEntry[];
  teacherLegend?: LegendEntry[];
  periodTimeHeaders?: PeriodTimeHeaderGroup[];
}

interface MediaPart {
  inlineData: {
    mimeType: string;
    data: string;
  };
  mediaResolution: {
    level: PartMediaResolutionLevel;
  };
}

interface RawPeriodCell {
  period: string;
  time: string;
  code: string;
  subjectHint?: string;
  teacherHint?: string;
}

interface RawDayGrid {
  day: string;
  uniform?: string;
  periodCells: RawPeriodCell[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 90000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function validateFilePayload(
  mimeType: unknown,
  base64Data: unknown
): { ok: true; mimeType: string; data: string } | { ok: false; message: string } {
  if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
    return {
      ok: false,
      message: 'Format file tidak didukung. Unggah gambar (PNG, JPG, WEBP) atau file PDF.',
    };
  }
  if (typeof base64Data !== 'string' || base64Data.trim().length < 16) {
    return {
      ok: false,
      message: 'Data file kosong atau rusak. Silakan pilih ulang file jadwal.',
    };
  }
  const cleanMime = mimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimeType.toLowerCase();
  const cleanData = base64Data.includes(',') ? base64Data.split(',')[1] ?? '' : base64Data;
  return { ok: true, mimeType: cleanMime, data: cleanData.trim() };
}

/**
 * Slices a tall timetable image into an overview + overlapping high-resolution horizontal
 * strips using ImageMagick so small 8pt table cells are crystal clear for Vision models.
 */
async function sliceIntoZoomedStrips(
  imgPath: string,
  tmpDir: string,
  tag: string,
  stripMode: 'all' | 'analyze' | 'none' = 'all'
): Promise<MediaPart[]> {
  const parts: MediaPart[] = [];
  const { stdout } = await execFileAsync('convert', [imgPath, '-format', '%w %h', 'info:'], {
    timeout: 10000,
  });
  const [wStr, hStr] = stdout.trim().split(/\s+/);
  const width = Number(wStr) || 0;
  const height = Number(hStr) || 0;

  const overviewPath = path.join(tmpDir, `${tag}-overview.jpg`);
  await execFileAsync(
    'convert',
    [imgPath, '-auto-orient', '-resize', '2000x2800>', '-sharpen', '0x0.6', '-quality', '92', overviewPath],
    { timeout: 15000 }
  );
  parts.push({
    inlineData: {
      mimeType: 'image/jpeg',
      data: fs.readFileSync(overviewPath).toString('base64'),
    },
    mediaResolution: {
      level:
        stripMode === 'all'
          ? PartMediaResolutionLevel.MEDIA_RESOLUTION_MEDIUM
          : PartMediaResolutionLevel.MEDIA_RESOLUTION_HIGH,
    },
  });

  if (stripMode !== 'none' && width > 0 && height > width * 1.15 && height >= 1200) {
    const allBands: Array<[number, number, string]> = [
      [0, Math.round(height * 0.43), 'top'],
      [Math.round(height * 0.30), Math.round(height * 0.43), 'mid'],
      [Math.round(height * 0.57), height - Math.round(height * 0.57), 'bot'],
    ];
    // For Step 1 analysis, include only the bottom half strip (300 DPI) alongside overview so bottom headers & legends stay razor sharp
    const bands = stripMode === 'analyze' ? [allBands[2]] : allBands;

    for (const [yOffset, bandHeight, bandName] of bands) {
      if (bandHeight <= 100) continue;
      const stripPath = path.join(tmpDir, `${tag}-${bandName}.jpg`);
      await execFileAsync(
        'convert',
        [
          imgPath,
          '-auto-orient',
          '-crop',
          `${width}x${bandHeight}+0+${yOffset}`,
          '+repage',
          '-sharpen',
          '0x0.8',
          '-quality',
          '92',
          stripPath,
        ],
        { timeout: 15000 }
      );
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: fs.readFileSync(stripPath).toString('base64'),
        },
        mediaResolution: { level: PartMediaResolutionLevel.MEDIA_RESOLUTION_HIGH },
      });
    }
  }

  return parts;
}

/**
 * Converts PDF pages (300 DPI via Ghostscript) or tall photos into an overview plus
 * optional overlapping zoomed horizontal strips.
 */
async function prepareHighResMediaParts(
  mimeType: string,
  base64Data: string,
  stripMode: 'all' | 'analyze' | 'none' = 'all'
): Promise<MediaPart[]> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jadwalku-media-'));

  try {
    if (mimeType === 'application/pdf') {
      const pdfPath = path.join(tmpDir, 'input.pdf');
      const outPattern = path.join(tmpDir, 'page-%d.png');
      fs.writeFileSync(pdfPath, Buffer.from(base64Data, 'base64'));
      await execFileAsync(
        'gs',
        [
          '-dNOPAUSE',
          '-dBATCH',
          '-dSAFER',
          '-sDEVICE=png16m',
          '-r300',
          '-dFirstPage=1',
          '-dLastPage=3',
          `-sOutputFile=${outPattern}`,
          pdfPath,
        ],
        { timeout: 25000 }
      );

      const pngFiles = fs
        .readdirSync(tmpDir)
        .filter((f) => f.startsWith('page-') && f.endsWith('.png'))
        .sort();

      if (pngFiles.length === 0) {
        throw new Error('No rasterized PDF pages produced');
      }

      const allParts: MediaPart[] = [];
      for (let i = 0; i < pngFiles.length; i++) {
        const pageParts = await sliceIntoZoomedStrips(
          path.join(tmpDir, pngFiles[i]),
          tmpDir,
          `p${i + 1}`,
          stripMode
        );
        allParts.push(...pageParts);
      }
      return allParts;
    }

    const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
    const rawImgPath = path.join(tmpDir, `upload.${ext}`);
    fs.writeFileSync(rawImgPath, Buffer.from(base64Data, 'base64'));
    return await sliceIntoZoomedStrips(rawImgPath, tmpDir, 'img', stripMode);
  } catch {
    return [
      {
        inlineData: { mimeType, data: base64Data },
        mediaResolution: { level: PartMediaResolutionLevel.MEDIA_RESOLUTION_HIGH },
      },
    ];
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function isFallbackEligibleError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('timeout') ||
    msg.includes('abort')
  );
}

async function generateWithSmartUpgrade<T>(
  runner: (modelName: string) => Promise<T>
): Promise<{ result: T; modelUsed: string }> {
  const models = [PRIMARY_MODEL, FALLBACK_MODEL, FALLBACK_MODEL, FALLBACK_MODEL, FALLBACK_MODEL];
  let lastError: unknown;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      const result = await runner(model);
      return { result, modelUsed: model };
    } catch (err) {
      lastError = err;
      if (!isFallbackEligibleError(err) || i === models.length - 1) {
        throw err;
      }
      const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
      if (model === PRIMARY_MODEL && (msg.includes('429') || msg.includes('quota') || msg.includes('resource_exhausted'))) {
        continue;
      }
      const backoffSchedule = [500, 1500, 3000, 4500];
      await new Promise((resolve) => setTimeout(resolve, backoffSchedule[i] ?? 3000));
    }
  }
  throw lastError;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid') || lower.includes('400')) {
    return {
      status: 400,
      message: 'Konfigurasi API key Gemini tidak valid. Periksa kunci API di panel Settings > Secrets.',
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      message: 'Kuota permintaan AI sementara penuh. Coba tunggu beberapa saat lalu ulangi kembali.',
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand')) {
    return {
      status: 503,
      message: 'Layanan AI sedang padat sementara. Silakan klik coba lagi dalam beberapa detik.',
    };
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 404,
      message: 'Model AI tidak ditemukan atau belum tersedia untuk kunci API ini.',
    };
  }
  return {
    status: 500,
    message: `Gagal memproses jadwal dengan AI: ${msg}`,
  };
}

function normalizeTimeRange(rawTime: string): { startTime: string; endTime: string } {
  const matches = Array.from(rawTime.matchAll(/(\d{1,2})[:.](\d{2})/g));
  if (matches.length >= 2) {
    const startTime = `${matches[0][1].padStart(2, '0')}:${matches[0][2]}`;
    const endTime = `${matches[1][1].padStart(2, '0')}:${matches[1][2]}`;
    return { startTime, endTime };
  }
  if (matches.length === 1) {
    const startTime = `${matches[0][1].padStart(2, '0')}:${matches[0][2]}`;
    return { startTime, endTime: startTime };
  }
  return { startTime: '07:00', endTime: '07:40' };
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function generateEquipmentForSubject(subjectName: string): string[] {
  const lower = subjectName.toLowerCase();
  if (lower.includes('upacara') || lower.includes('dialog')) {
    return ['Topi & Dasi Seragam', 'Atribut Upacara'];
  }
  if (lower.includes('jumat bersih') || lower.includes('sehat')) {
    return ['Seragam Olahraga', 'Air Minum'];
  }
  if (lower.includes('tahfidz') || lower.includes("qur'an") || lower.includes('quran') || lower.includes('btq')) {
    return ["Al-Qur'an / Juz Amma", 'Buku Setoran'];
  }
  if (lower.includes('matematika')) {
    return ['Buku Paket Matematika', 'Buku Berpetak & Penggaris'];
  }
  if (lower.includes('penjas') || lower.includes('olahraga') || lower.includes('pjok')) {
    return ['Baju Olahraga', 'Sepatu Kets & Air Minum'];
  }
  if (lower.includes('inggris')) {
    return ['Buku Paket Bahasa Inggris', 'Kamus / Catatan'];
  }
  if (lower.includes('seni')) {
    return ['Buku Seni Budaya', 'Alat Gambar'];
  }
  if (lower.includes('informatika') || lower.includes('tik')) {
    return ['Buku Informatika', 'Catatan Praktik'];
  }
  if (lower.includes('ipa') || lower.includes('fisika') || lower.includes('biologi') || lower.includes('kimia')) {
    return [`Buku Paket ${subjectName}`, 'Buku Catatan'];
  }
  return [`Buku ${subjectName}`];
}

function suggestUniform(dayName: string, provided?: string): string {
  if (provided && provided.trim() && provided.trim().toLowerCase() !== 'seragam harian') {
    return provided.trim();
  }
  const lower = dayName.toLowerCase();
  if (lower.includes('senin') || lower.includes('selasa')) return 'Putih Biru';
  if (lower.includes('rabu') || lower.includes('kamis')) return 'Batik Sekolah';
  if (lower.includes('jum')) return 'Pramuka / Busana Muslim';
  return 'Seragam Olahraga / Ekskul';
}

function buildDayPeriodTimeMap(
  dayName: string,
  periodTimeHeaders: PeriodTimeHeaderGroup[]
): Map<string, { startTime: string; endTime: string }> {
  const map = new Map<string, { startTime: string; endTime: string }>();
  const cleanDay = dayName.toLowerCase().replace(/[^a-z]/g, '');

  const matchingGroup =
    periodTimeHeaders.find((g) =>
      (g.appliesToDays ?? []).some((d) => {
        const cd = d.toLowerCase().replace(/[^a-z]/g, '');
        return cd === cleanDay || (cleanDay === 'jumat' && cd === 'jumaat');
      })
    ) ??
    periodTimeHeaders.find((g) =>
      (g.appliesToDays ?? []).some((d) => d.toLowerCase().includes('senin'))
    );

  if (!matchingGroup) return map;

  for (const slot of matchingGroup.slots ?? []) {
    const pKey = slot.period.trim().toLowerCase().replace(/^jam\s*(ke)?\s*/i, '');
    if (!pKey || !slot.time) continue;
    const range = normalizeTimeRange(slot.time);
    const duration = toMinutes(range.endTime) - toMinutes(range.startTime);
    // Guard: ignore accidental break columns (< 25 mins) or invalid inverted ranges
    if (duration >= 25) {
      map.set(pKey, range);
    }
  }
  return map;
}

function decodeGridRows(
  selectedClass: string,
  dayRows: RawDayGrid[],
  subjectLegend: LegendEntry[],
  teacherLegend: LegendEntry[],
  periodTimeHeaders: PeriodTimeHeaderGroup[] = []
) {
  const subjectMap = new Map<string, string>();
  for (const item of subjectLegend) {
    if (item.code && item.name) {
      subjectMap.set(item.code.trim().toUpperCase(), item.name.trim());
    }
  }

  const teacherMap = new Map<string, string>();
  for (const item of teacherLegend) {
    if (item.code && item.name) {
      teacherMap.set(item.code.trim().toUpperCase(), item.name.trim());
    }
  }

  const decodedDays = dayRows.map((row) => {
    const rawSlots: Array<{
      startTime: string;
      endTime: string;
      subject: string;
      room: string;
      rawKey: string;
      equipment: string[];
    }> = [];

    const periodTimeMap = buildDayPeriodTimeMap(row.day ?? '', periodTimeHeaders);
    const validHeaderRanges = Array.from(periodTimeMap.values());
    const usedStartTimes = new Set<string>();

    const resolveCellTime = (cell: RawPeriodCell): { startTime: string; endTime: string } => {
      const parsed = normalizeTimeRange(cell.time ?? '');
      const pKey = (cell.period ?? '')
        .trim()
        .toLowerCase()
        .replace(/^jam\s*(ke)?\s*/i, '');
      const mappedForPeriod =
        pKey && /^\d{1,2}$/.test(pKey) ? periodTimeMap.get(pKey) : undefined;

      const matchesAnyValidHeader = validHeaderRanges.some(
        (r) =>
          Math.abs(toMinutes(r.startTime) - toMinutes(parsed.startTime)) <= 5 &&
          Math.abs(toMinutes(r.endTime) - toMinutes(parsed.endTime)) <= 5
      );

      // If parsed matches a header range already consumed by an earlier cell AND the period key maps to an unused header slot, use the period slot
      if (mappedForPeriod && usedStartTimes.has(parsed.startTime) && !usedStartTimes.has(mappedForPeriod.startTime)) {
        return mappedForPeriod;
      }
      if (matchesAnyValidHeader) {
        return parsed;
      }
      if (mappedForPeriod) {
        return mappedForPeriod;
      }
      return parsed;
    };

    const sortedCells = [...(row.periodCells ?? [])].sort((a, b) => {
      const ta = normalizeTimeRange(a.time ?? '').startTime;
      const tb = normalizeTimeRange(b.time ?? '').startTime;
      return toMinutes(ta) - toMinutes(tb);
    });

    for (const cell of sortedCells) {
      const code = (cell.code ?? '').trim();
      const lowerCode = code.toLowerCase();
      if (
        !code ||
        code === '-' ||
        code === '–' ||
        code === '—' ||
        lowerCode === 'kosong' ||
        lowerCode === 'istirahat' ||
        lowerCode.includes('shalat') ||
        lowerCode === 'pulang' ||
        lowerCode === 'tadarrus'
      ) {
        continue;
      }

      const { startTime, endTime } = resolveCellTime(cell);
      const cellDuration = toMinutes(endTime) - toMinutes(startTime);
      const isOpeningZero = (cell.period ?? '').trim() === '0';
      // Skip accidental Istirahat break slices (< 25 mins) masquerading as numbered lesson periods
      if (!isOpeningZero && cellDuration > 0 && cellDuration < 25) {
        continue;
      }
      if (usedStartTimes.has(startTime)) {
        continue;
      }
      usedStartTimes.add(startTime);
      let subject = '';
      let room = '';

      // Handle zero misread as O when 'O' exists in subject legend (e.g. Tahfidz Al Qur'an)
      const canonicalCode = code === '0' && subjectMap.has('O') ? 'O' : code;
      const codeMatch = canonicalCode.match(/^(\d{1,2})\s*([A-Za-z])$/);

      if (codeMatch) {
        const teacherCode = String(Number(codeMatch[1]));
        const subjCode = codeMatch[2].toUpperCase();
        subject = subjectMap.get(subjCode) ?? cell.subjectHint?.trim() ?? canonicalCode;
        room = teacherMap.get(teacherCode) ?? cell.teacherHint?.trim() ?? `Guru Kode ${teacherCode}`;
      } else if (/^[A-Za-z]$/.test(canonicalCode) && subjectMap.has(canonicalCode.toUpperCase())) {
        subject = subjectMap.get(canonicalCode.toUpperCase()) ?? canonicalCode;
        room = cell.teacherHint?.trim() || 'Guru Pembimbing';
      } else {
        subject = cell.subjectHint?.trim() || canonicalCode;
        room = cell.teacherHint?.trim() || 'Pembina / Ruang Kelas';
      }

      if (!subject) continue;

      const rawKey = `${canonicalCode.toUpperCase()}::${subject}::${room}`;
      const prev = rawSlots[rawSlots.length - 1];
      if (
        prev &&
        prev.rawKey === rawKey &&
        toMinutes(startTime) >= toMinutes(prev.endTime) &&
        toMinutes(startTime) - toMinutes(prev.endTime) <= 5
      ) {
        prev.endTime = endTime;
      } else {
        rawSlots.push({
          startTime,
          endTime,
          subject,
          room,
          rawKey,
          equipment: generateEquipmentForSubject(subject),
        });
      }
    }

    return {
      day: row.day,
      uniform: suggestUniform(row.day, row.uniform),
      subjects: rawSlots.map(({ startTime, endTime, subject, room, equipment }) => ({
        startTime,
        endTime,
        subject,
        room,
        equipment,
      })),
    };
  });

  return {
    className: selectedClass,
    days: decodedDays,
  };
}

const EXTRACT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    dayRows: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          day: { type: Type.STRING, description: 'Senin, Selasa, Rabu, Kamis, Jumat, atau Sabtu' },
          rowAboveClass: { type: Type.STRING, description: 'Nama kelas tepat 1 baris di atas baris kelas target' },
          verifiedRowClass: { type: Type.STRING, description: 'Nama kelas tepat pada baris yang dibaca' },
          rowBelowClass: { type: Type.STRING, description: 'Nama kelas tepat 1 baris di bawah baris kelas target' },
          uniform: { type: Type.STRING, description: 'Seragam jika tertulis pada dokumen' },
          periodCells: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                period: { type: Type.STRING, description: 'Nomor jam (1..10) atau label kolom' },
                time: { type: Type.STRING, description: 'Rentang jam persis dari header kolom, misal 07.50 - 08.30' },
                code: { type: Type.STRING, description: 'Teks kode asli persis di kotak baris target (misal 15M, 5G, 8E, O, -)' },
                subjectHint: { type: Type.STRING, description: 'Opsional jika sel menulis nama mapel langsung' },
                teacherHint: { type: Type.STRING, description: 'Opsional jika sel menulis nama guru/ruang langsung' },
              },
              required: ['period', 'time', 'code'],
            },
          },
        },
        required: ['day', 'verifiedRowClass', 'periodCells'],
      },
    },
  },
  required: ['dayRows'],
};

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, aiConfigured: Boolean(getGeminiClient()), model: PRIMARY_MODEL });
  });

  app.post('/api/ai/analyze-schedule', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Kunci API Gemini belum tersedia di server. Silakan atur GEMINI_API_KEY di panel Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as AnalyzeRequestBody;
    const validated = validateFilePayload(body.mimeType, body.base64Data);
    if (!validated.ok) {
      res.status(400).json({ error: validated.message });
      return;
    }

    try {
      const mediaParts = await prepareHighResMediaParts(validated.mimeType, validated.data, 'analyze');

      const { result: response, modelUsed } = await generateWithSmartUpgrade((modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: {
            parts: [
              ...mediaParts,
              {
                text: [
                  'Gambar 1 adalah halaman penuh jadwal dan gambar 2 adalah potongan zoom bagian bawah tabel & legenda agar teks kecil terbaca sangat jelas.',
                  'Tugas Langkah 1:',
                  '1. Baca judul jadwal / semester / tahun ajaran yang tertera.',
                  '2. Deteksi SEMUA nama kelas di kolom Kelas dari baris paling atas hingga paling bawah pada satu blok hari (misal VII-A, VII-B, ..., IX-C) sesuai urutan tepatnya.',
                  '3. Ekstrak seluruh legenda Kode Mata Pelajaran secara lengkap tanpa ada yang terlewat (misalnya A = PAI, B = PPKN, O = Tahfidz Al Qur\'an, P = Baca Tulis Qur\'an, Q = Prakarya, dst).',
                  '4. Ekstrak seluruh legenda Kode Guru secara lengkap (nomor/kode guru beserta nama lengkap dan gelarnya).',
                  '5. Ekstrak header tabel "periodTimeHeaders": cocokkan HANYA kolom yang benar-benar memiliki angka di baris "Jam ke" (1, 2, 3, ..., 10) dengan rentang Waktu tepat di bawahnya. Kolom tanpa angka Jam ke seperti "Istirahat", "Istirahat / Shalat", "Pulang", "Tadarrus", "Shalat Dhuha", atau "Jumat Bersih/Jumat Sehat" JANGAN diberi nomor period! Pisahkan grup khusus untuk hari yang punya baris header Jam ke tersendiri (misal Jumat: Jam 1 mulai 07.40-08.15, bukan 07.10-07.40).',
                  '6. Deteksi hari-hari pada jadwal (Senin, Selasa, Rabu, Kamis, Jumat, Sabtu) dan tulis ringkasan singkat 1 kalimat.',
                ].join('\n'),
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                schoolTitle: { type: Type.STRING, description: 'Judul jadwal atau semester/tahun ajaran.' },
                detectedClasses: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Daftar semua kelas sesuai urutan baris dari atas ke bawah.',
                },
                daysPresent: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Hari sekolah yang ada di jadwal (Senin sampai Sabtu).',
                },
                subjectLegend: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      code: { type: Type.STRING },
                      name: { type: Type.STRING },
                    },
                  },
                  description: 'Daftar kode mata pelajaran beserta nama lengkapnya.',
                },
                teacherLegend: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      code: { type: Type.STRING },
                      name: { type: Type.STRING },
                    },
                  },
                  description: 'Daftar nomor/kode guru beserta nama lengkapnya.',
                },
                periodTimeHeaders: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      appliesToDays: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Hari-hari yang memakai header waktu ini, misal ["Senin","Selasa","Rabu","Kamis"] atau ["Jumat"]',
                      },
                      slots: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            period: { type: Type.STRING, description: 'Nomor jam (misal 1, 2, ..., 10)' },
                            time: { type: Type.STRING, description: 'Rentang waktu header, misal 07.10 - 07.50' },
                          },
                          required: ['period', 'time'],
                        },
                      },
                    },
                  },
                  description: 'Pemetaan nomor jam ke rentang waktu dari header kolom tabel.',
                },
                analysisNotes: {
                  type: Type.STRING,
                  description: 'Ringkasan 1 kalimat hasil deteksi jadwal.',
                },
              },
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json({ ...parsed, modelUsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/extract-class-schedule', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Kunci API Gemini belum tersedia di server. Silakan atur GEMINI_API_KEY di panel Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as ExtractRequestBody;
    const validated = validateFilePayload(body.mimeType, body.base64Data);
    if (!validated.ok) {
      res.status(400).json({ error: validated.message });
      return;
    }

    const selectedClass = typeof body.selectedClass === 'string' ? body.selectedClass.trim() : '';
    if (!selectedClass) {
      res.status(400).json({ error: 'Nama kelas wajib dipilih terlebih dahulu.' });
      return;
    }

    const detectedClasses = Array.isArray(body.detectedClasses)
      ? body.detectedClasses.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
      : [];
    const rowIdx = detectedClasses.findIndex(
      (c) => c.trim().toLowerCase() === selectedClass.toLowerCase()
    );
    const aboveClass = rowIdx > 0 ? detectedClasses[rowIdx - 1] : '(header)';
    const belowClass =
      rowIdx >= 0 && rowIdx < detectedClasses.length - 1 ? detectedClasses[rowIdx + 1] : '(batas bawah blok)';

    const rowHint =
      rowIdx >= 0
        ? `Di SETIAP blok hari terdapat ${detectedClasses.length} baris kelas berurutan: ${detectedClasses
            .map((c, idx) => `${idx + 1}=${c}`)
            .join(', ')}. Kelas "${selectedClass}" adalah BARIS KE-${rowIdx + 1} (tepat di bawah "${aboveClass}" dan tepat di atas "${belowClass}"). Telusuri tepat BARIS KE-${rowIdx + 1} dari kolom paling kiri sampai kolom paling kanan pada setiap blok hari (termasuk tabel bawah seperti Jumat) tanpa pernah melompat ke baris "${aboveClass}" atau "${belowClass}".`
        : `Cari label baris "${selectedClass}" di kolom Kelas pada setiap blok hari, lalu telusuri sel-sel tepat di baris tersebut dari kiri ke kanan.`;

    const subjectLegend = Array.isArray(body.subjectLegend) ? body.subjectLegend : [];
    const teacherLegend = Array.isArray(body.teacherLegend) ? body.teacherLegend : [];
    const periodTimeHeaders = Array.isArray(body.periodTimeHeaders) ? body.periodTimeHeaders : [];
    const headerSummary =
      periodTimeHeaders.length > 0
        ? `Referensi header waktu kolom dari Langkah 1 (WAJIB dipakai agar nomor jam 1..10 tidak tergeser oleh kolom Istirahat): ${JSON.stringify(periodTimeHeaders)}`
        : '';

    try {
      const mediaParts = await prepareHighResMediaParts(validated.mimeType, validated.data);

      const extractPrompt = [
        `Gambar pertama adalah jadwal utuh, sedangkan gambar berikutnya adalah potongan zoom resolusi tinggi dari atas ke bawah.`,
        `Tugasmu: baca sel-sel grid tabel secara sangat PRESISI khusus untuk baris kelas "${selectedClass}".`,
        rowHint,
        headerSummary,
        'Aturan wajib anti-salah-baris dan anti-geser-kolom:',
        '1. Baca semua blok hari dari atas ke bawah (Senin, Selasa, Rabu, Kamis, Jumat, Sabtu — ubah "Jum\'at" menjadi "Jumat").',
        '2. Untuk setiap blok hari, isi "rowAboveClass", "verifiedRowClass", dan "rowBelowClass" agar baris yang kamu baca terkunci akurat.',
        '3. Pastikan nomor kolom "period" dan rentang "time" tepat 1-per-1 sesuai header kolom (lewati kolom Istirahat).',
        '4. PERHATIKAN KOLOM GABUNGAN VERTIKAL DI JAM AWAL: Jika kolom "07.10 - 07.50" pada Senin tertulis "Dialog Senin/Upacara" (kolom bernomor Jam 1), WAJIB catat sel itu sebagai period="1", time="07.10 - 07.50", code="Dialog Senin/Upacara", dan sel mapel berikutnya tetap period="2" (07.50 - 08.30)! Jika kegiatan awal berada SEBELUM Jam 1 (tanpa nomor Jam ke, misal Jumat "07.10 - 07.40" Jumat Bersih/Jumat Sehat), catat dengan period="0", dan Jam 1 tetap "07.40 - 08.15".',
        '5. Bedakan dengan sangat teliti antara huruf "O" (Tahfidz Al Qur\'an) dengan tanda "-" (kosong), serta kode mirip seperti 19L vs 19P, 15M vs 15J, 8E vs 3F, 5G vs 6A, 16B vs 13Q, 21K vs 21G, 2F vs 7I.',
        '6. Untuk setiap sel jam pelajaran isi "period" (misal "0", "1", "2", ...), "time", dan "code" persis seperti teks di dalam kotak baris target.',
      ]
        .filter(Boolean)
        .join('\n');

      const { result: pass1Response, modelUsed } = await generateWithSmartUpgrade((modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: {
            parts: [...mediaParts, { text: extractPrompt }],
          },
          config: {
            thinkingConfig: {
              thinkingLevel:
                modelName === PRIMARY_MODEL ? ThinkingLevel.XHIGH : ThinkingLevel.HIGH,
            },
            responseMimeType: 'application/json',
            responseSchema: EXTRACT_RESPONSE_SCHEMA,
          },
        })
      );

      let dayRows = ((JSON.parse((pass1Response.text ?? '{}').trim()) as { dayRows?: RawDayGrid[] })
        .dayRows ?? []) as RawDayGrid[];

      // Pass-2 Visual Audit: double-check candidate grid against the zoomed strips for row-drift, skipped periods, & code typos
      let auditModelUsed = modelUsed;
      try {
        const auditPrompt = [
          `Lakukan AUDIT VISUAL KETAT terhadap hasil ekstraksi kandidat untuk kelas "${selectedClass}" (Baris ke-${rowIdx >= 0 ? rowIdx + 1 : '?'}, di bawah "${aboveClass}", di atas "${belowClass}").`,
          headerSummary,
          'Periksa gambar zoom potongan tabel satu per satu dari Senin sampai Jumat:',
          '- Cek apakah Senin Jam 1 (07.10 - 07.50) sudah mencatat "Dialog Senin/Upacara" sehingga mapel Jam 2 (07.50 - 08.30) TIDAK bergeser ke Jam 1!',
          '- Cek apakah ada sel yang meleset 1 baris ke atas atau ke bawah!',
          '- Cek apakah nomor kolom "period" (0, 1..4, 5..6, 7..10) lengkap tanpa ada sel yang terlewat setelah Istirahat (misal Jam 7 tepat setelah Istirahat/Shalat Dhuhur)!',
          '- Cek apakah ada kode yang salah baca (19L vs 19P, 15M vs 15J, O vs -, 3F vs 8E, 5G vs 6A, 7I vs 2F)!',
          `Kandidat saat ini:\n${JSON.stringify({ dayRows })}`,
          'Kembalikan dayRows final yang 100% terverifikasi dan dikoreksi.',
        ]
          .filter(Boolean)
          .join('\n');

        const { result: pass2Response, modelUsed: m2 } = await generateWithSmartUpgrade((modelName) =>
          ai.models.generateContent({
            model: modelName,
            contents: {
              parts: [...mediaParts, { text: auditPrompt }],
            },
            config: {
              thinkingConfig: {
                thinkingLevel:
                  modelName === PRIMARY_MODEL ? ThinkingLevel.HIGH : ThinkingLevel.HIGH,
              },
              responseMimeType: 'application/json',
              responseSchema: EXTRACT_RESPONSE_SCHEMA,
            },
          })
        );
        const audited = JSON.parse((pass2Response.text ?? '{}').trim()) as { dayRows?: RawDayGrid[] };
        if (Array.isArray(audited.dayRows) && audited.dayRows.length > 0) {
          dayRows = audited.dayRows;
          auditModelUsed = m2;
        }
      } catch {
        // Keep Pass 1 result cleanly if Pass 2 encounters a transient quota limit
      }

      const decoded = decodeGridRows(
        selectedClass,
        dayRows,
        subjectLegend,
        teacherLegend,
        periodTimeHeaders
      );
      res.json({ ...decoded, modelUsed: auditModelUsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`JadwalKu server listening on http://localhost:${port}`);
  });
}

startServer();

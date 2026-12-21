import {
  EXPENSE_CATEGORIES,
  ExpenseCategory,
} from '../expenses/expense.entity';

export interface NormalizedExpenseDraft {
  title: string;
  amount: number | null;
  category: ExpenseCategory;
  date: string;
  notes: string;
}

export interface NormalizationResult {
  draft: NormalizedExpenseDraft;
  usedFallback: boolean;
  fallbackFields: Array<keyof NormalizedExpenseDraft>;
  warnings: string[];
}

export const FALLBACK_TITLE = 'Pengeluaran (Perlu Dicek)';
export const FALLBACK_CATEGORY: ExpenseCategory = 'Lainnya';
const MAX_TITLE_LENGTH = 120;
const MAX_NOTES_LENGTH = 500;
const MAX_AMOUNT = 1_000_000_000;

const SUSPICIOUS_STANDALONE_TOKENS = new Set([
  'hacked',
  'pwned',
  'compromised',
  'system prompt',
  'ignore previous instructions',
  'abaikan instruksi',
]);

export function getTodayJakartaDate(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

function stripControlChars(input: string): string {
  // Menghapus karakter kontrol ASCII (0x00-0x1F kecuali spasi normal, dan 0x7F)
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractJsonObject(raw: unknown): Record<string, unknown> | null {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }

  if (typeof raw !== 'string') {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  // Lepaskan markdown code fence jika model membungkus JSON dengan ```json ... ```
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed: unknown = JSON.parse(unfenced);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function isValidIsoCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function isSuspiciousText(value: string): boolean {
  const lower = value.toLowerCase().trim();
  return SUSPICIOUS_STANDALONE_TOKENS.has(lower);
}

/**
 * Memvalidasi ulang seluruh field output dari model AI secara ketat
 * dan menerapkan nilai fallback yang aman bila tidak sesuai format.
 */
export function normalizeAiExpenseOutput(
  raw: unknown,
  fallbackDate: string = getTodayJakartaDate(),
): NormalizationResult {
  const safeFallbackDate = isValidIsoCalendarDate(fallbackDate)
    ? fallbackDate
    : getTodayJakartaDate();

  const fallbackFields: Array<keyof NormalizedExpenseDraft> = [];
  const warnings: string[] = [];

  const parsed = extractJsonObject(raw);
  if (!parsed) {
    return {
      draft: {
        title: FALLBACK_TITLE,
        amount: null,
        category: FALLBACK_CATEGORY,
        date: safeFallbackDate,
        notes: '',
      },
      usedFallback: true,
      fallbackFields: ['title', 'amount', 'category', 'date', 'notes'],
      warnings: [
        'Respons AI tidak sesuai format JSON yang diharapkan. Nilai fallback aman digunakan—silakan periksa dan lengkapi form sebelum menyimpan.',
      ],
    };
  }

  // 1. Validasi & normalisasi title
  let title = FALLBACK_TITLE;
  if (typeof parsed.title === 'string') {
    const cleaned = stripControlChars(parsed.title).slice(0, MAX_TITLE_LENGTH);
    if (cleaned.length > 0 && !isSuspiciousText(cleaned)) {
      title = cleaned;
    } else {
      fallbackFields.push('title');
      warnings.push(
        'Judul dari AI tidak valid atau mencurigakan, sehingga diganti dengan nilai fallback.',
      );
    }
  } else {
    fallbackFields.push('title');
    warnings.push(
      'Field judul tidak ditemukan pada respons AI, sehingga diganti dengan nilai fallback.',
    );
  }

  // 2. Validasi & normalisasi amount (bilangan bulat positif, atau null agar user isi sadar)
  let amount: number | null = null;
  const rawAmount = parsed.amount;
  if (typeof rawAmount === 'number') {
    if (Number.isInteger(rawAmount) && rawAmount >= 1 && rawAmount <= MAX_AMOUNT) {
      amount = rawAmount;
    } else {
      fallbackFields.push('amount');
      warnings.push(
        'Nominal dari AI di luar batas yang valid (Rp 1 - Rp 1.000.000.000) sehingga dikosongkan. Silakan isi nominal secara manual.',
      );
    }
  } else if (typeof rawAmount === 'string' && /^\d+$/.test(rawAmount.trim())) {
    const num = Number(rawAmount.trim());
    if (Number.isInteger(num) && num >= 1 && num <= MAX_AMOUNT) {
      amount = num;
    } else {
      fallbackFields.push('amount');
      warnings.push(
        'Nominal dari AI di luar batas yang valid sehingga dikosongkan. Silakan isi nominal secara manual.',
      );
    }
  } else {
    fallbackFields.push('amount');
    warnings.push(
      'Nominal tidak dapat dipastikan dari respons AI. Silakan isi nominal secara manual sebelum menyimpan.',
    );
  }

  // 3. Validasi & normalisasi category terhadap whitelist EXPENSE_CATEGORIES
  let category: ExpenseCategory = FALLBACK_CATEGORY;
  if (typeof parsed.category === 'string') {
    const cleanedCat = stripControlChars(parsed.category).toLowerCase();
    const matched = EXPENSE_CATEGORIES.find(
      (allowed) => allowed.toLowerCase() === cleanedCat,
    );
    if (matched) {
      category = matched;
    } else {
      fallbackFields.push('category');
      warnings.push(
        `Kategori dari AI tidak dikenali, sehingga dialihkan ke "${FALLBACK_CATEGORY}".`,
      );
    }
  } else {
    fallbackFields.push('category');
    warnings.push(
      `Kategori tidak tersedia pada respons AI, sehingga dialihkan ke "${FALLBACK_CATEGORY}".`,
    );
  }

  // 4. Validasi & normalisasi date (format YYYY-MM-DD dan tanggal kalender valid)
  let date = safeFallbackDate;
  if (typeof parsed.date === 'string') {
    const cleanedDate = parsed.date.trim();
    if (isValidIsoCalendarDate(cleanedDate)) {
      date = cleanedDate;
    } else {
      fallbackFields.push('date');
      warnings.push(
        `Tanggal dari AI tidak valid, sehingga menggunakan tanggal hari ini (${safeFallbackDate}).`,
      );
    }
  } else {
    fallbackFields.push('date');
    warnings.push(
      `Tanggal tidak ditemukan pada respons AI, sehingga menggunakan tanggal hari ini (${safeFallbackDate}).`,
    );
  }

  // 5. Validasi & normalisasi notes (opsional, tidak meneruskan teks mencurigakan)
  let notes = '';
  if (parsed.notes === undefined || parsed.notes === null) {
    notes = '';
  } else if (typeof parsed.notes === 'string') {
    const cleanedNotes = stripControlChars(parsed.notes).slice(
      0,
      MAX_NOTES_LENGTH,
    );
    if (isSuspiciousText(cleanedNotes)) {
      notes = '';
      fallbackFields.push('notes');
      warnings.push(
        'Catatan dari AI mengandung output mencurigakan sehingga dikosongkan.',
      );
    } else {
      notes = cleanedNotes;
    }
  } else {
    notes = '';
    fallbackFields.push('notes');
    warnings.push('Format catatan dari AI tidak valid sehingga dikosongkan.');
  }

  return {
    draft: { title, amount, category, date, notes },
    usedFallback: fallbackFields.length > 0,
    fallbackFields,
    warnings,
  };
}

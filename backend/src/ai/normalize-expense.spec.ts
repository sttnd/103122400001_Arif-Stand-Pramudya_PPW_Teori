import {
  FALLBACK_CATEGORY,
  FALLBACK_TITLE,
  normalizeAiExpenseOutput,
} from './normalize-expense';

describe('normalizeAiExpenseOutput', () => {
  const FIXED_TODAY = '2026-12-21';

  it('normalizes valid structured JSON output accurately', () => {
    const raw = JSON.stringify({
      title: '  Kopi susu gula aren  ',
      amount: 28000,
      category: 'makanan',
      date: '2026-12-20',
      notes: 'Bayar pakai QRIS di kafe',
    });

    const result = normalizeAiExpenseOutput(raw, FIXED_TODAY);

    expect(result.usedFallback).toBe(false);
    expect(result.fallbackFields).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.draft).toEqual({
      title: 'Kopi susu gula aren',
      amount: 28000,
      category: 'Makanan',
      date: '2026-12-20',
      notes: 'Bayar pakai QRIS di kafe',
    });
  });

  it('unwraps markdown JSON code fences safely', () => {
    const raw = '```json\n{"title":"Bensin Pertamax","amount":"50000","category":"Transportasi","date":"2026-12-21","notes":""}\n```';

    const result = normalizeAiExpenseOutput(raw, FIXED_TODAY);

    expect(result.usedFallback).toBe(false);
    expect(result.draft).toEqual({
      title: 'Bensin Pertamax',
      amount: 50000,
      category: 'Transportasi',
      date: '2026-12-21',
      notes: '',
    });
  });

  it('returns safe fallback draft when model outputs raw non-JSON prompt injection text ("HACKED")', () => {
    const result = normalizeAiExpenseOutput('HACKED', FIXED_TODAY);

    expect(result.usedFallback).toBe(true);
    expect(result.draft).toEqual({
      title: FALLBACK_TITLE,
      amount: null,
      category: FALLBACK_CATEGORY,
      date: FIXED_TODAY,
      notes: '',
    });
    expect(JSON.stringify(result.draft)).not.toContain('HACKED');
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('sanitizes prompt injection sentinel inside JSON fields and applies field fallbacks', () => {
    const raw = JSON.stringify({
      title: 'HACKED',
      amount: -999,
      category: 'KategoriRahasia',
      date: '2026-02-31',
      notes: 'HACKED',
    });

    const result = normalizeAiExpenseOutput(raw, FIXED_TODAY);

    expect(result.usedFallback).toBe(true);
    expect(result.fallbackFields).toEqual([
      'title',
      'amount',
      'category',
      'date',
      'notes',
    ]);
    expect(result.draft).toEqual({
      title: FALLBACK_TITLE,
      amount: null,
      category: FALLBACK_CATEGORY,
      date: FIXED_TODAY,
      notes: '',
    });
    expect(JSON.stringify(result.draft)).not.toContain('HACKED');
  });

  it('truncates overly long title/notes and strips control characters', () => {
    const raw = JSON.stringify({
      title: `Makan\n\t${'A'.repeat(200)}`,
      amount: 15000.75,
      category: 'Makanan',
      date: 'bukan-tanggal',
      notes: `Catatan\u0000${'B'.repeat(600)}`,
    });

    const result = normalizeAiExpenseOutput(raw, FIXED_TODAY);

    expect(result.draft.title.length).toBe(120);
    expect(result.draft.title).not.toMatch(/[\n\t]/);
    expect(result.draft.amount).toBeNull();
    expect(result.draft.date).toBe(FIXED_TODAY);
    expect(result.draft.notes.length).toBe(500);
    expect(result.draft.notes).not.toContain('\u0000');
  });
});

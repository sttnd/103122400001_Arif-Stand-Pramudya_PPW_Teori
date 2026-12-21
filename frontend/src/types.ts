export const EXPENSE_CATEGORIES = [
  'Makanan',
  'Transportasi',
  'Tagihan',
  'Belanja',
  'Hiburan',
  'Kesehatan',
  'Lainnya',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
  message?: string;
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  date: string;
  notes: string | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseListResponse {
  items: Expense[];
  summary: {
    totalAmount: number;
    count: number;
    byCategory: Record<string, number>;
  };
}

export interface ExpensePayload {
  title: string;
  amount: number;
  category: ExpenseCategory;
  date: string;
  notes?: string;
}

export interface SecurityCheckResult {
  endpoint: string;
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  body: unknown;
}

export interface AiExpenseDraft {
  title: string;
  amount: number | null;
  category: ExpenseCategory;
  date: string;
  notes: string;
}

export interface AiParseExpenseResponse {
  draft: AiExpenseDraft;
  meta: {
    provider: 'gemini';
    model: string;
    usedFallback: boolean;
    fallbackFields: Array<keyof AiExpenseDraft>;
    warnings: string[];
  };
}

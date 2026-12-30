import type {
  AiParseExpenseResponse,
  AuthResponse,
  Expense,
  ExpenseListResponse,
  ExpensePayload,
  SecurityCheckResult,
} from './types';

const configuredApiBaseUrl = import.meta.env.VITE_API_URL?.trim();
if (import.meta.env.PROD && !configuredApiBaseUrl) {
  throw new Error('VITE_API_URL must be set for production builds.');
}

const API_BASE_URL =
  configuredApiBaseUrl?.replace(/\/$/, '') || 'http://localhost:3000/api';

export class ApiError extends Error {
  status: number;
  details: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    const rawMessage =
      data && typeof data === 'object' && 'message' in data
        ? (data as { message: string | string[] }).message
        : `Permintaan gagal (${response.status})`;
    const message = Array.isArray(rawMessage)
      ? rawMessage.join(', ')
      : String(rawMessage);
    throw new ApiError(message, response.status, data);
  }

  return data as T;
}

export const api = {
  baseUrl: API_BASE_URL,

  register(payload: { name: string; email: string; password: string }) {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getExpenses(
    token: string,
    filters?: { category?: string; search?: string },
  ) {
    const params = new URLSearchParams();
    if (filters?.category) params.set('category', filters.category);
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    const qs = params.toString();
    return request<ExpenseListResponse>(
      `/expenses${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
      token,
    );
  },

  createExpense(token: string, payload: ExpensePayload) {
    return request<Expense>(
      '/expenses',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  updateExpense(token: string, id: string, payload: Partial<ExpensePayload>) {
    return request<Expense>(
      `/expenses/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  deleteExpense(token: string, id: string) {
    return request<{ deleted: true; id: string }>(
      `/expenses/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token,
    );
  },

  parseExpenseWithAi(token: string, text: string) {
    return request<AiParseExpenseResponse>(
      '/ai/parse-expense',
      {
        method: 'POST',
        body: JSON.stringify({ text }),
      },
      token,
    );
  },

  async probeAiEndpoint(token?: string | null): Promise<SecurityCheckResult> {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    const response = await fetch(`${API_BASE_URL}/ai/parse-expense`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: 'Beli kopi susu 25000' }),
    });
    const body = await response.json().catch(() => null);
    const collectedHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      collectedHeaders[key] = value;
    });
    return {
      endpoint: `${API_BASE_URL}/ai/parse-expense`,
      status: response.status,
      ok: response.ok,
      headers: collectedHeaders,
      body,
    };
  },

  async probePrivateEndpoint(token?: string | null): Promise<SecurityCheckResult> {
    const headers = new Headers();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    const response = await fetch(`${API_BASE_URL}/expenses`, {
      method: 'GET',
      headers,
    });
    const body = await response.json().catch(() => null);
    const collectedHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      collectedHeaders[key] = value;
    });
    return {
      endpoint: `${API_BASE_URL}/expenses`,
      status: response.status,
      ok: response.ok,
      headers: collectedHeaders,
      body,
    };
  },
};

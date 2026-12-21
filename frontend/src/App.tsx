import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { ApiError, api } from './api';
import { AiExpenseAssistant } from './components/AiExpenseAssistant';
import { AuthForm } from './components/AuthForm';
import { DeleteConfirmDialog } from './components/DeleteConfirmDialog';
import { ExpenseDialog } from './components/ExpenseDialog';
import { ExpenseTable, formatRupiah } from './components/ExpenseTable';
import {
  ChartIcon,
  MoonIcon,
  PlusIcon,
  ReceiptIcon,
  SearchIcon,
  ShieldCheckIcon,
  ShieldIcon,
  SunIcon,
  TagIcon,
  WalletIcon,
} from './components/Icons';
import { SecurityInspector } from './components/SecurityInspector';
import {
  EXPENSE_CATEGORIES,
  type AiParseExpenseResponse,
  type AuthResponse,
  type Expense,
  type ExpensePayload,
  type User,
} from './types';

const TOKEN_STORAGE_KEY = 'catatan_pengeluaran_token';
const USER_STORAGE_KEY = 'catatan_pengeluaran_user';
const THEME_STORAGE_KEY = 'catatan_pengeluaran_theme';

function getInitialTheme(): 'light' | 'dark' {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

const monthYearFormatter = new Intl.DateTimeFormat('id-ID', {
  month: 'long',
  year: 'numeric',
});

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [token, setToken] = useState<string | null>(() =>
    sessionStorage.getItem(TOKEN_STORAGE_KEY),
  );
  const [user, setUser] = useState<User | null>(() => {
    const raw = sessionStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  });
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [count, setCount] = useState(0);
  const [byCategory, setByCategory] = useState<Record<string, number>>({});
  const [loadingList, setLoadingList] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [aiDraft, setAiDraft] = useState<AiParseExpenseResponse | null>(null);
  const [dialogSubmitting, setDialogSubmitting] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  const [securityLabOpen, setSecurityLabOpen] = useState(false);

  const searchId = useId();
  const categoryFilterId = useId();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleLogout = useCallback((notice?: string) => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setExpenses([]);
    setTotalAmount(0);
    setCount(0);
    setByCategory({});
    setSecurityLabOpen(false);
    setAuthNotice(notice ?? null);
  }, []);

  const handleAuthenticated = (auth: AuthResponse) => {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, auth.accessToken);
    sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(auth.user));
    setToken(auth.accessToken);
    setUser(auth.user);
    setAuthNotice(null);
    setErrorMessage(null);
  };

  const fetchExpenses = useCallback(async () => {
    if (!token) return;
    setLoadingList(true);
    setErrorMessage(null);
    try {
      const data = await api.getExpenses(token, {
        category: selectedCategory || undefined,
        search: searchQuery || undefined,
      });
      setExpenses(data.items);
      setTotalAmount(data.summary.totalAmount);
      setCount(data.summary.count);
      setByCategory(data.summary.byCategory);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleLogout(
          'Sesi Anda telah berakhir atau token tidak valid. Silakan login kembali.',
        );
        return;
      }
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal memuat data pengeluaran.',
      );
    } finally {
      setLoadingList(false);
    }
  }, [token, selectedCategory, searchQuery, handleLogout]);

  useEffect(() => {
    if (token) {
      fetchExpenses();
    }
  }, [token, fetchExpenses]);

  const topCategory = useMemo(() => {
    const entries = Object.entries(byCategory);
    if (entries.length === 0) return null;
    entries.sort((a, b) => b[1] - a[1]);
    return entries[0];
  }, [byCategory]);

  const topCategoryShare = useMemo(() => {
    if (!topCategory || totalAmount <= 0) return 0;
    return Math.min(100, Math.round((topCategory[1] / totalAmount) * 100));
  }, [topCategory, totalAmount]);

  const currentMonthLabel = useMemo(
    () => monthYearFormatter.format(new Date()),
    [],
  );

  const openCreateDialog = () => {
    setEditingExpense(null);
    setAiDraft(null);
    setDialogError(null);
    setDialogOpen(true);
  };

  const openAiDraftDialog = (result: AiParseExpenseResponse) => {
    setEditingExpense(null);
    setAiDraft(result);
    setDialogError(null);
    setDialogOpen(true);
  };

  const openEditDialog = (expense: Expense) => {
    setEditingExpense(expense);
    setAiDraft(null);
    setDialogError(null);
    setDialogOpen(true);
  };

  const handleSaveExpense = async (payload: ExpensePayload) => {
    if (!token) return;
    setDialogSubmitting(true);
    setDialogError(null);
    try {
      if (editingExpense) {
        await api.updateExpense(token, editingExpense.id, payload);
        setStatusMessage(`Pengeluaran "${payload.title}" berhasil diperbarui.`);
      } else {
        await api.createExpense(token, payload);
        setStatusMessage(`Pengeluaran "${payload.title}" berhasil ditambahkan.`);
      }
      setDialogOpen(false);
      setEditingExpense(null);
      setAiDraft(null);
      await fetchExpenses();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setDialogOpen(false);
        handleLogout(
          'Token tidak valid atau kedaluwarsa. Silakan login kembali.',
        );
        return;
      }
      setDialogError(
        error instanceof Error ? error.message : 'Gagal menyimpan pengeluaran.',
      );
    } finally {
      setDialogSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!token || !deletingExpense) return;
    setDeleteSubmitting(true);
    try {
      await api.deleteExpense(token, deletingExpense.id);
      setStatusMessage(`Pengeluaran "${deletingExpense.title}" berhasil dihapus.`);
      setDeletingExpense(null);
      await fetchExpenses();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setDeletingExpense(null);
        handleLogout(
          'Token tidak valid atau kedaluwarsa. Silakan login kembali.',
        );
        return;
      }
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal menghapus pengeluaran.',
      );
      setDeletingExpense(null);
    } finally {
      setDeleteSubmitting(false);
    }
  };

  const isAuthenticated = Boolean(token && user);

  return (
    <div className="app-shell">
      <div className="topbar-wrap">
        <header className="topbar">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              Rp
            </div>
            <div>
              <p className="brand-title">CatatUang</p>
              <p className="brand-subtitle">
                Catatan Pengeluaran Pribadi — Dilindungi JWT Auth
              </p>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="icon-circle-btn"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Aktifkan mode terang'
                  : 'Aktifkan mode gelap'
              }
              title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
            >
              {theme === 'dark' ? (
                <SunIcon size={16} />
              ) : (
                <MoonIcon size={16} />
              )}
            </button>

            {isAuthenticated && user && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSecurityLabOpen(true)}
                >
                  <ShieldIcon size={15} />
                  Lab Keamanan
                </button>
                <span className="user-pill">
                  <ShieldCheckIcon size={15} />
                  <span>
                    <strong>{user.name}</strong> ({user.email})
                  </span>
                </span>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => handleLogout()}
                >
                  Keluar
                </button>
              </>
            )}
          </div>
        </header>
      </div>

      <main className={`app-main ${!isAuthenticated ? 'app-main--auth' : ''}`}>
        {!isAuthenticated || !user || !token ? (
          <AuthForm
            initialNotice={authNotice}
            onAuthenticated={handleAuthenticated}
          />
        ) : (
          <>
            <div className="page-hero">
              <div>
                <span className="status-chip">
                  {currentMonthLabel} • Ringkasan Aktif
                </span>
                <h1 className="page-title">Ringkasan Pengeluaran</h1>
                <p className="page-subtitle">
                  Pantau arus kas harian Anda dengan tenang, cepat, dan
                  terstruktur.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={openCreateDialog}
              >
                <PlusIcon size={16} />
                Catat Pengeluaran
              </button>
            </div>

            <section className="bento-grid" aria-label="Ringkasan pengeluaran">
              <article className="hero-stat-card">
                <div className="hero-stat-top">
                  <div>
                    <p className="hero-stat-label">Total Pengeluaran</p>
                    <p className="hero-stat-value">
                      {formatRupiah(totalAmount)}
                    </p>
                  </div>
                  <div className="hero-icon-box">
                    <WalletIcon size={22} />
                  </div>
                </div>

                <div className="hero-stat-bottom">
                  <div className="hero-progress-meta">
                    <span>Distribusi Kategori</span>
                    <span>
                      {topCategory
                        ? `${topCategoryShare}% ${topCategory[0]}`
                        : '0% Tercatat'}
                    </span>
                  </div>
                  <div
                    className="hero-progress-track"
                    role="progressbar"
                    aria-label="Porsi kategori terbesar"
                    aria-valuenow={topCategoryShare}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="hero-progress-fill"
                      style={{ width: `${topCategoryShare}%` }}
                    />
                  </div>
                  <div className="hero-footer-row">
                    <span>Akun: {user.email}</span>
                    <span className="hero-jwt-status">
                      <ShieldCheckIcon size={14} />
                      JWT Aktif
                    </span>
                  </div>
                </div>
              </article>

              <div className="bento-right">
                <div className="bento-right-top">
                  <article className="mini-stat-card">
                    <div className="mini-stat-head">
                      <p className="stat-label">Jumlah Transaksi</p>
                      <span className="stat-icon-badge">
                        <ReceiptIcon size={17} />
                      </span>
                    </div>
                    <div>
                      <p className="stat-value">{count}</p>
                      <p className="stat-caption">Tercatat terverifikasi</p>
                    </div>
                  </article>

                  <article className="mini-stat-card">
                    <div className="mini-stat-head">
                      <p className="stat-label">Rata-rata per Transaksi</p>
                      <span className="stat-icon-badge">
                        <ChartIcon size={17} />
                      </span>
                    </div>
                    <div>
                      <p className="stat-value">
                        {count > 0
                          ? formatRupiah(Math.round(totalAmount / count))
                          : 'Rp 0'}
                      </p>
                      <p className="stat-caption">Estimasi per catatan</p>
                    </div>
                  </article>
                </div>

                <article className="wide-stat-card">
                  <div className="wide-stat-left">
                    <span className="wide-icon-badge">
                      <TagIcon size={20} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <p className="stat-label">Kategori Terbesar</p>
                      <p className="wide-stat-title">
                        {topCategory ? topCategory[0] : 'Belum ada data'}
                      </p>
                    </div>
                  </div>
                  <div className="wide-stat-right">
                    <p className="wide-stat-amount">
                      {topCategory ? formatRupiah(topCategory[1]) : 'Rp 0'}
                    </p>
                    <p className="stat-caption">Porsi dominan</p>
                  </div>
                </article>
              </div>
            </section>

            {statusMessage && (
              <div
                className="alert alert-success"
                role="status"
                aria-live="polite"
              >
                {statusMessage}
              </div>
            )}

            {errorMessage && (
              <div className="alert alert-error" role="alert">
                {errorMessage}
              </div>
            )}

            <AiExpenseAssistant
              token={token}
              onDraftReady={openAiDraftDialog}
              onUnauthorized={handleLogout}
            />

            <section className="toolbar" aria-label="Filter pengeluaran">
              <search>
                <form
                  className="filter-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    fetchExpenses();
                  }}
                >
                  <div className="filter-field">
                    <label htmlFor={searchId}>Cari pengeluaran</label>
                    <div className="search-input-wrap">
                      <span className="search-input-icon">
                        <SearchIcon size={16} />
                      </span>
                      <input
                        id={searchId}
                        name="search"
                        type="search"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="Judul atau catatan..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="filter-field">
                    <label htmlFor={categoryFilterId}>Filter kategori</label>
                    <select
                      id={categoryFilterId}
                      name="category"
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                    >
                      <option value="">Semua Kategori</option>
                      {EXPENSE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-secondary filter-submit-btn"
                  >
                    Cari
                  </button>
                </form>
              </search>
            </section>

            <ExpenseTable
              expenses={expenses}
              loading={loadingList}
              onEdit={openEditDialog}
              onDelete={(item) => setDeletingExpense(item)}
            />

            <SecurityInspector
              open={securityLabOpen}
              token={token}
              onClose={() => setSecurityLabOpen(false)}
            />

            <ExpenseDialog
              open={dialogOpen}
              editingExpense={editingExpense}
              aiDraft={aiDraft}
              submitting={dialogSubmitting}
              errorMessage={dialogError}
              theme={theme}
              onToggleTheme={toggleTheme}
              onClose={() => {
                setDialogOpen(false);
                setEditingExpense(null);
                setAiDraft(null);
              }}
              onSubmit={handleSaveExpense}
            />

            <DeleteConfirmDialog
              expense={deletingExpense}
              submitting={deleteSubmitting}
              onCancel={() => setDeletingExpense(null)}
              onConfirm={handleConfirmDelete}
            />
          </>
        )}
      </main>
    </div>
  );
}

export default App;

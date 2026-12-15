import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { ApiError, api } from './api';
import { AuthForm } from './components/AuthForm';
import { DeleteConfirmDialog } from './components/DeleteConfirmDialog';
import { ExpenseDialog } from './components/ExpenseDialog';
import { ExpenseTable, formatRupiah } from './components/ExpenseTable';
import { SecurityInspector } from './components/SecurityInspector';
import {
  EXPENSE_CATEGORIES,
  type AuthResponse,
  type Expense,
  type ExpensePayload,
  type User,
} from './types';

const TOKEN_STORAGE_KEY = 'catatan_pengeluaran_token';
const USER_STORAGE_KEY = 'catatan_pengeluaran_user';

export function App() {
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
  const [dialogSubmitting, setDialogSubmitting] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  const searchId = useId();
  const categoryFilterId = useId();

  const handleLogout = useCallback((notice?: string) => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setExpenses([]);
    setTotalAmount(0);
    setCount(0);
    setByCategory({});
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
        handleLogout('Sesi Anda telah berakhir atau token tidak valid. Silakan login kembali.');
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

  const openCreateDialog = () => {
    setEditingExpense(null);
    setDialogError(null);
    setDialogOpen(true);
  };

  const openEditDialog = (expense: Expense) => {
    setEditingExpense(expense);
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
      await fetchExpenses();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setDialogOpen(false);
        handleLogout('Token tidak valid atau kedaluwarsa. Silakan login kembali.');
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
        handleLogout('Token tidak valid atau kedaluwarsa. Silakan login kembali.');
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

  return (
    <div className="app-shell">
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

        {user && token && (
          <div className="user-bar">
            <span className="user-pill">
              <strong>{user.name}</strong> ({user.email})
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleLogout()}
            >
              Keluar
            </button>
          </div>
        )}
      </header>

      <main>
        {!token || !user ? (
          <AuthForm
            initialNotice={authNotice}
            onAuthenticated={handleAuthenticated}
          />
        ) : (
          <>
            <section
              className="summary-grid"
              aria-label="Ringkasan pengeluaran"
            >
              <article className="stat-card">
                <p className="stat-label">Total Pengeluaran</p>
                <p className="stat-value">{formatRupiah(totalAmount)}</p>
              </article>
              <article className="stat-card">
                <p className="stat-label">Jumlah Transaksi</p>
                <p className="stat-value">{count}</p>
              </article>
              <article className="stat-card">
                <p className="stat-label">Rata-rata per Transaksi</p>
                <p className="stat-value">
                  {count > 0 ? formatRupiah(Math.round(totalAmount / count)) : 'Rp 0'}
                </p>
              </article>
              <article className="stat-card">
                <p className="stat-label">Kategori Terbesar</p>
                <p className="stat-value" style={{ fontSize: '1.15rem' }}>
                  {topCategory
                    ? `${topCategory[0]} (${formatRupiah(topCategory[1])})`
                    : '—'}
                </p>
              </article>
            </section>

            {statusMessage && (
              <div className="alert alert-success" role="status" aria-live="polite">
                {statusMessage}
              </div>
            )}

            {errorMessage && (
              <div className="alert alert-error" role="alert">
                {errorMessage}
              </div>
            )}

            <section className="toolbar" aria-label="Filter dan aksi pengeluaran">
              <search style={{ flex: '1 1 500px' }}>
                <form
                  className="filter-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    fetchExpenses();
                  }}
                >
                  <div className="filter-field">
                    <label htmlFor={searchId}>Cari pengeluaran</label>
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
                  <button type="submit" className="btn btn-secondary">
                    Cari
                  </button>
                </form>
              </search>

              <button
                type="button"
                className="btn btn-primary"
                onClick={openCreateDialog}
              >
                + Catat Pengeluaran
              </button>
            </section>

            <ExpenseTable
              expenses={expenses}
              loading={loadingList}
              onEdit={openEditDialog}
              onDelete={(item) => setDeletingExpense(item)}
            />

            <SecurityInspector token={token} />

            <ExpenseDialog
              open={dialogOpen}
              editingExpense={editingExpense}
              submitting={dialogSubmitting}
              errorMessage={dialogError}
              onClose={() => {
                setDialogOpen(false);
                setEditingExpense(null);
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

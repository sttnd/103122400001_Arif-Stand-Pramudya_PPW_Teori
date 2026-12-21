import { useId } from 'react';
import type { Expense } from '../types';

interface ExpenseTableProps {
  expenses: Expense[];
  loading: boolean;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}

const currencyFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function formatRupiah(amount: number): string {
  return currencyFormatter.format(amount);
}

export function ExpenseTable({
  expenses,
  loading,
  onEdit,
  onDelete,
}: ExpenseTableProps) {
  const captionId = useId();

  if (loading && expenses.length === 0) {
    return (
      <div className="card empty-state" role="status" aria-live="polite">
        Memuat catatan pengeluaran...
      </div>
    );
  }

  if (expenses.length === 0) {
    return (
      <div className="card empty-state">
        <p style={{ margin: '0 0 0.35rem', fontWeight: 600 }}>
          Belum ada catatan pengeluaran.
        </p>
        <p style={{ margin: 0, fontSize: '0.9rem' }}>
          Klik tombol &ldquo;+ Catat Pengeluaran&rdquo; untuk menambahkan data pertama Anda.
        </p>
      </div>
    );
  }

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className="table-wrapper"
    >
      <table>
        <caption id={captionId}>
          Daftar Pengeluaran ({expenses.length} transaksi)
        </caption>
        <thead>
          <tr>
            <th scope="col">Pengeluaran</th>
            <th scope="col">Kategori</th>
            <th scope="col">Tanggal</th>
            <th scope="col">Nominal</th>
            <th scope="col">Catatan</th>
            <th scope="col">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {expenses.map((item) => (
            <tr key={item.id}>
              <th scope="row">{item.title}</th>
              <td>
                <span className="badge">{item.category}</span>
              </td>
              <td className="date-cell">
                {dateFormatter.format(new Date(`${item.date}T00:00:00`))}
              </td>
              <td className="amount-cell">{formatRupiah(item.amount)}</td>
              <td className="notes-cell">{item.notes || '—'}</td>
              <td>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onEdit(item)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-sm"
                    onClick={() => onDelete(item)}
                  >
                    Hapus
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

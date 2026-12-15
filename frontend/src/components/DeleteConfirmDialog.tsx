import { useEffect, useId, useRef } from 'react';
import type { Expense } from '../types';
import { formatRupiah } from './ExpenseTable';

interface DeleteConfirmDialogProps {
  expense: Expense | null;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteConfirmDialog({
  expense,
  submitting,
  onCancel,
  onConfirm,
}: DeleteConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (expense) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [expense]);

  const handleClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    onCancel();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onClose={handleClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-header">
        <h1 id={headingId}>Hapus Catatan Pengeluaran?</h1>
      </div>

      {expense && (
        <p style={{ margin: '0 0 1rem' }}>
          Anda akan menghapus pengeluaran <strong>{expense.title}</strong> sebesar{' '}
          <strong>{formatRupiah(expense.amount)}</strong>. Tindakan ini tidak dapat
          dibatalkan.
        </p>
      )}

      <div className="dialog-actions">
        <button
          type="button"
          className="btn btn-secondary"
          autoFocus
          onClick={handleClose}
          disabled={submitting}
        >
          Batal
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={onConfirm}
          disabled={submitting}
        >
          {submitting ? 'Menghapus...' : 'Ya, Hapus'}
        </button>
      </div>
    </dialog>
  );
}

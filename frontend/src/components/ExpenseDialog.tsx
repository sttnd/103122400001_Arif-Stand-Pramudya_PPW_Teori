import { useEffect, useId, useRef, useState } from 'react';
import {
  EXPENSE_CATEGORIES,
  type Expense,
  type ExpenseCategory,
  type ExpensePayload,
} from '../types';

interface ExpenseDialogProps {
  open: boolean;
  editingExpense: Expense | null;
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: ExpensePayload) => Promise<void>;
}

function getTodayDateString(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

export function ExpenseDialog({
  open,
  editingExpense,
  submitting,
  errorMessage,
  onClose,
  onSubmit,
}: ExpenseDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Makanan');
  const [date, setDate] = useState(getTodayDateString());
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const headingId = useId();
  const titleId = useId();
  const amountId = useId();
  const categoryId = useId();
  const dateId = useId();
  const notesId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (editingExpense) {
        setTitle(editingExpense.title);
        setAmount(String(editingExpense.amount));
        setCategory(editingExpense.category);
        setDate(editingExpense.date);
        setNotes(editingExpense.notes ?? '');
      } else {
        setTitle('');
        setAmount('');
        setCategory('Makanan');
        setDate(getTodayDateString());
        setNotes('');
      }
      setValidationError(null);

      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, editingExpense]);

  // Fallback light dismiss untuk browser yang belum mendukung <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    const parsedAmount = Number(amount.replace(/\D/g, ''));
    if (!title.trim()) {
      setValidationError('Judul pengeluaran wajib diisi.');
      titleInputRef.current?.focus();
      return;
    }
    if (!Number.isInteger(parsedAmount) || parsedAmount < 1) {
      setValidationError('Nominal harus berupa bilangan bulat minimal Rp 1.');
      return;
    }
    if (!date) {
      setValidationError('Tanggal pengeluaran wajib diisi.');
      return;
    }

    await onSubmit({
      title: title.trim(),
      amount: parsedAmount,
      category,
      date,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onClose={handleClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-header">
        <h1 id={headingId}>
          {editingExpense ? 'Edit Pengeluaran' : 'Catat Pengeluaran Baru'}
        </h1>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleClose}
          aria-label="Tutup dialog"
        >
          Tutup
        </button>
      </div>

      {(validationError || errorMessage) && (
        <div className="alert alert-error" role="alert">
          {validationError || errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} aria-labelledby={headingId} noValidate>
        <div className="form-group">
          <label htmlFor={titleId}>
            Judul Pengeluaran <span aria-hidden="true">*</span>
          </label>
          <input
            ref={titleInputRef}
            id={titleId}
            name="title"
            type="text"
            autoFocus
            required
            maxLength={120}
            enterKeyHint="next"
            placeholder="Contoh: Makan siang nasi padang"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor={amountId}>
            Nominal (Rp) <span aria-hidden="true">*</span>
          </label>
          <input
            id={amountId}
            name="amount"
            type="text"
            inputMode="numeric"
            pattern="\d+"
            required
            enterKeyHint="next"
            placeholder="Contoh: 25000"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))}
          />
          <span className="hint">Masukkan angka bulat tanpa titik atau koma.</span>
        </div>

        <div className="form-group">
          <label htmlFor={categoryId}>
            Kategori <span aria-hidden="true">*</span>
          </label>
          <select
            id={categoryId}
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
          >
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor={dateId}>
            Tanggal <span aria-hidden="true">*</span>
          </label>
          <input
            id={dateId}
            name="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor={notesId}>Catatan (Opsional)</label>
          <textarea
            id={notesId}
            name="notes"
            maxLength={500}
            placeholder="Tambahkan detail tempat atau metode pembayaran"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="dialog-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleClose}
          >
            Batal
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting
              ? 'Menyimpan...'
              : editingExpense
                ? 'Perbarui Pengeluaran'
                : 'Simpan Pengeluaran'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

import { useEffect, useId, useRef, useState } from 'react';
import { api } from '../api';
import type { SecurityCheckResult } from '../types';
import { ShieldCheckIcon } from './Icons';

interface SecurityInspectorProps {
  open: boolean;
  token: string;
  onClose: () => void;
}

export function SecurityInspector({
  open,
  token,
  onClose,
}: SecurityInspectorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [result, setResult] = useState<SecurityCheckResult | null>(null);
  const [mode, setMode] = useState<
    'with-token' | 'no-token' | 'ai-no-token' | null
  >(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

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

  const runProbe = async (withToken: boolean) => {
    setLoading(true);
    setMode(withToken ? 'with-token' : 'no-token');
    try {
      const res = await api.probePrivateEndpoint(withToken ? token : null);
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  const runAiNoTokenProbe = async () => {
    setLoading(true);
    setMode('ai-no-token');
    try {
      const res = await api.probeAiEndpoint(null);
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="dialog-wide"
      aria-labelledby={headingId}
      onClose={handleClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <ShieldCheckIcon size={20} />
          <h1 id={headingId}>Lab Uji Keamanan &amp; JWT</h1>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleClose}
          aria-label="Tutup lab keamanan"
        >
          Tutup
        </button>
      </div>

      <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        Gunakan tombol di bawah saat tab <strong>Network</strong> pada DevTools
        terbuka untuk memverifikasi perlindungan <code>JwtAuthGuard</code> pada
        endpoint pengeluaran maupun endpoint AI.
      </p>

      <div className="security-lab-actions">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={loading}
          onClick={() => runProbe(false)}
        >
          GET /expenses Tanpa Token (401)
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={loading}
          onClick={() => runProbe(true)}
        >
          GET /expenses Dengan Bearer Token
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={loading}
          onClick={runAiNoTokenProbe}
        >
          POST /ai/parse-expense Tanpa Token (401)
        </button>
      </div>

      {result && (
        <div>
          <p style={{ margin: '0 0 0.5rem', fontWeight: 600, fontSize: '0.9rem' }}>
            Hasil (
            {mode === 'ai-no-token'
              ? 'Endpoint AI Tanpa Token'
              : mode === 'no-token'
                ? 'Tanpa Token'
                : 'Dengan JWT Bearer'}
            ): <span>HTTP {result.status}</span>
          </p>
          <pre className="code-block">
            {JSON.stringify(
              {
                endpoint: result.endpoint,
                status: result.status,
                body: result.body,
              },
              null,
              2,
            )}
          </pre>
        </div>
      )}
    </dialog>
  );
}

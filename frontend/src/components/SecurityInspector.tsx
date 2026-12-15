import { useState } from 'react';
import { api } from '../api';
import type { SecurityCheckResult } from '../types';

interface SecurityInspectorProps {
  token: string;
}

export function SecurityInspector({ token }: SecurityInspectorProps) {
  const [result, setResult] = useState<SecurityCheckResult | null>(null);
  const [mode, setMode] = useState<'with-token' | 'no-token' | null>(null);
  const [loading, setLoading] = useState(false);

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

  return (
    <details className="card security-lab">
      <summary>
        Lab Uji Keamanan &amp; JWT (untuk verifikasi DevTools Network)
      </summary>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        Gunakan tombol di bawah saat tab <strong>Network</strong> pada DevTools
        terbuka untuk memicu dan memverifikasi perilaku <code>JwtAuthGuard</code>.
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={loading}
          onClick={() => runProbe(false)}
        >
          Uji GET /api/expenses Tanpa Token (Harus 401)
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={loading}
          onClick={() => runProbe(true)}
        >
          Uji GET /api/expenses Dengan Bearer Token
        </button>
      </div>

      {result && (
        <div>
          <p style={{ margin: '0 0 0.5rem', fontWeight: 600 }}>
            Hasil ({mode === 'no-token' ? 'Tanpa Token' : 'Dengan JWT Bearer'}):{' '}
            <span>HTTP {result.status}</span>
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
    </details>
  );
}

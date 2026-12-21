import { useId, useRef, useState } from 'react';
import { ApiError, api } from '../api';
import type { AuthResponse } from '../types';
import { LockIcon, ShieldCheckIcon, SparklesIcon } from './Icons';

interface AuthFormProps {
  initialNotice?: string | null;
  onAuthenticated: (auth: AuthResponse) => void;
}

type AuthMode = 'login' | 'register';

export function AuthForm({ initialNotice, onAuthenticated }: AuthFormProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState<{
    name?: boolean;
    email?: boolean;
    password?: boolean;
  }>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isRateLimited, setIsRateLimited] = useState(false);

  const headingId = useId();
  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const passwordHintId = useId();
  const toggleWarningId = useId();

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const nameError =
    mode === 'register' && touched.name && name.trim().length === 0
      ? 'Nama lengkap wajib diisi.'
      : '';
  const emailError =
    touched.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ? 'Masukkan alamat email yang valid.'
      : '';
  const passwordError =
    touched.password &&
    (mode === 'register' ? password.length < 8 : password.length === 0)
      ? mode === 'register'
        ? 'Password minimal 8 karakter.'
        : 'Password wajib diisi.'
      : '';

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setTouched({});
    setServerError(null);
    setIsRateLimited(false);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);
    setIsRateLimited(false);

    setTouched({ name: true, email: true, password: true });

    if (mode === 'register' && name.trim().length === 0) {
      nameRef.current?.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      emailRef.current?.focus();
      return;
    }
    if (mode === 'register' ? password.length < 8 : password.length === 0) {
      passwordRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const response =
        mode === 'login'
          ? await api.login({ email: email.trim(), password })
          : await api.register({
              name: name.trim(),
              email: email.trim(),
              password,
            });
      onAuthenticated(response);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 429) {
          setIsRateLimited(true);
          setServerError(
            'Terlalu banyak percobaan login (HTTP 429 Too Many Requests). Tunggu 1 menit lalu coba lagi.',
          );
        } else {
          setServerError(error.message);
        }
      } else {
        setServerError('Tidak dapat terhubung ke server backend.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <aside className="auth-showcase" aria-label="Keunggulan CatatUang">
        <div>
          <span className="showcase-badge">Keamanan &amp; AI Terintegrasi</span>
          <h2 className="showcase-title">
            Catat pengeluaran dalam hitungan detik.
          </h2>
          <p className="showcase-copy">
            Tulis pengeluaran dengan bahasa sehari-hari, biarkan Gemini AI
            menyiapkan drafnya, dan simpan dengan perlindungan sesi JWT Auth.
          </p>
        </div>

        <ul className="showcase-features">
          <li>
            <SparklesIcon size={17} />
            <span>Draf Otomatis Human-in-the-loop</span>
          </li>
          <li>
            <ShieldCheckIcon size={17} />
            <span>Autentikasi JWT HS256 Terenkripsi</span>
          </li>
          <li>
            <LockIcon size={17} />
            <span>Proteksi Rate-Limit Anti Brute-Force</span>
          </li>
        </ul>
      </aside>

      <section className="card auth-card" aria-labelledby={headingId}>
        <div className="tabs" role="tablist" aria-label="Pilih mode autentikasi">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className="tab-btn"
            onClick={() => switchMode('login')}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className="tab-btn"
            onClick={() => switchMode('register')}
          >
            Daftar Akun
          </button>
        </div>

        <h1 id={headingId} className="auth-heading">
          {mode === 'login' ? 'Masuk ke CatatUang' : 'Buat Akun CatatUang'}
        </h1>
        <p className="auth-subheading">
          {mode === 'login'
            ? 'Masukkan email dan kata sandi akun Anda untuk melanjutkan.'
            : 'Lengkapi data diri singkat untuk mulai mencatat pengeluaran.'}
        </p>

        {initialNotice && (
          <div className="alert alert-warn" role="status">
            {initialNotice}
          </div>
        )}

        {serverError && (
          <div
            className={`alert ${isRateLimited ? 'alert-warn' : 'alert-error'}`}
            role="alert"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} aria-labelledby={headingId} noValidate>
          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor={nameId}>
                Nama Lengkap <span aria-hidden="true">*</span>
              </label>
              <input
                ref={nameRef}
                id={nameId}
                name="name"
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                required
                maxLength={100}
                placeholder="Contoh: Arif Rahman"
                value={name}
                aria-invalid={nameError ? 'true' : undefined}
                aria-describedby={nameError ? `${nameId}-err` : undefined}
                onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
                onChange={(e) => {
                  setName(e.target.value);
                  if (touched.name)
                    setTouched((prev) => ({ ...prev, name: false }));
                }}
              />
              {nameError && (
                <span id={`${nameId}-err`} className="field-error">
                  {nameError}
                </span>
              )}
            </div>
          )}

          <div className="form-group">
            <label htmlFor={emailId}>
              Email <span aria-hidden="true">*</span>
            </label>
            <input
              ref={emailRef}
              id={emailId}
              name="email"
              type="email"
              autoComplete={mode === 'login' ? 'username' : 'email'}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="next"
              required
              placeholder="nama@email.com"
              value={email}
              aria-invalid={emailError ? 'true' : undefined}
              aria-describedby={emailError ? `${emailId}-err` : undefined}
              onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
              onChange={(e) => {
                setEmail(e.target.value);
                if (touched.email)
                  setTouched((prev) => ({ ...prev, email: false }));
              }}
            />
            {emailError && (
              <span id={`${emailId}-err`} className="field-error">
                {emailError}
              </span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor={passwordId}>
              Password <span aria-hidden="true">*</span>
            </label>
            <div className="password-wrap">
              <input
                ref={passwordRef}
                id={passwordId}
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                enterKeyHint="done"
                required
                minLength={mode === 'register' ? 8 : 1}
                placeholder="••••••••"
                value={password}
                aria-invalid={passwordError ? 'true' : undefined}
                aria-describedby={
                  passwordError ? `${passwordId}-err` : passwordHintId
                }
                onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (touched.password) {
                    setTouched((prev) => ({ ...prev, password: false }));
                  }
                }}
              />
              <button
                type="button"
                className="toggle-password-btn"
                aria-pressed={showPassword}
                aria-describedby={toggleWarningId}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? 'Sembunyi' : 'Lihat'}
              </button>
            </div>
            <span id={toggleWarningId} className="visually-hidden">
              Perhatian: tombol ini menampilkan password di layar.
            </span>
            <span id={passwordHintId} className="hint">
              {mode === 'register'
                ? 'Minimal 8 karakter (disimpan aman dengan bcrypt).'
                : 'Maksimal 5 percobaan per menit untuk mencegah brute-force.'}
            </span>
            {passwordError && (
              <span id={`${passwordId}-err`} className="field-error">
                {passwordError}
              </span>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={submitting}
          >
            {submitting
              ? 'Memproses...'
              : mode === 'login'
                ? 'Masuk ke Akun'
                : 'Daftar Akun'}
          </button>
        </form>
      </section>
    </div>
  );
}

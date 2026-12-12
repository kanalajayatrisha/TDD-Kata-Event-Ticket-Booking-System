import { FormEvent, useState } from 'react';
import { api, ApiError, Session } from '../api';
import { ErrorText } from './ui';

export default function AuthPage({ onSession }: { onSession: (s: Session) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      if (mode === 'register') await api.register(form);
      onSession(await api.login({ email: form.email, password: form.password }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Check that the API is running');
    } finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-screen md:grid-cols-[1.1fr_1fr]">
      <section className="flex flex-col justify-between bg-ink p-8 text-white md:p-14">
        <p className="font-display text-xl font-extrabold tracking-tight">Stubhub <span className="text-stub">Lite</span></p>
        <div className="my-14 max-w-md">
          <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">Your seat is waiting.</h1>
          <p className="mt-4 text-white/70">Browse concerts, conferences, matches and plays. Pick how many tickets you need and you are in.</p>
        </div>
        <div className="hidden max-w-xs rotate-[-3deg] rounded-xl bg-stub p-4 text-ink md:block" aria-hidden>
          <p className="font-display text-sm font-bold">ADMIT 2 · ROW F</p>
          <div className="my-2 border-t-2 border-dashed border-ink/40" />
          <p className="text-xs">Midnight Jazz Sessions · Blue Note Hall</p>
        </div>
      </section>
      <section className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <h2 className="text-2xl font-bold">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
          {mode === 'register' && (
            <div><label className="label" htmlFor="name">Name</label>
              <input id="name" className="field" value={form.name} onChange={set('name')} required autoComplete="name" /></div>
          )}
          <div><label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" className="field" value={form.email} onChange={set('email')} required autoComplete="email" /></div>
          <div><label className="label" htmlFor="password">Password</label>
            <input id="password" type="password" className="field" value={form.password} onChange={set('password')} required minLength={8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            {mode === 'register' && <p className="mt-1 text-xs text-muted">At least 8 characters.</p>}</div>
          <ErrorText>{error}</ErrorText>
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
          <p className="text-center text-sm text-muted">
            {mode === 'login' ? 'New here?' : 'Already have an account?'}{' '}
            <button type="button" className="font-semibold text-pine underline" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
              {mode === 'login' ? 'Create an account' : 'Log in'}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}

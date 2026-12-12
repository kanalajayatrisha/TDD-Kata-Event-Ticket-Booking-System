import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, loadSession, saveSession, setExpiredHandler, Session } from './api';
import AdminPage from './components/AdminPage';
import AuthPage from './components/AuthPage';
import BookingsPage from './components/BookingsPage';
import EventsPage from './components/EventsPage';
import { Toast, Toasts } from './components/ui';

type View = 'events' | 'bookings' | 'admin';

export default function App() {
  const [session, setSession] = useState<Session | null>(loadSession);
  const [view, setView] = useState<View>('events');
  const [toasts, setToasts] = useState<Toast[]>([]);

  const notify = useCallback((kind: 'ok' | 'error', text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  const signOut = useCallback(() => { saveSession(null); setSession(null); setView('events'); }, []);
  useEffect(() => setExpiredHandler(() => { signOut(); notify('error', 'Your session expired. Please log in again'); }), [signOut, notify]);

  // Confirm a stored token is still good and pick up changes such as a promoted role.
  const token = session?.token;
  useEffect(() => {
    if (!token) return;
    api.me()
      .then((user) => setSession((cur) => {
        if (!cur || cur.token !== token) return cur;
        const next = { ...cur, user };
        saveSession(next);
        return next;
      }))
      .catch((e) => { if (e instanceof ApiError && e.status === 401) signOut(); });
  }, [token, signOut]);

  if (!session) return <AuthPage onSession={(s) => { saveSession(s); setSession(s); }} />;

  const isAdmin = session.user.role === 'admin';
  const tabs: [View, string][] = [['events', 'Events'], ['bookings', 'My bookings'], ...(isAdmin ? [['admin', 'Manage'] as [View, string]] : [])];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-ink text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <p className="font-display text-lg font-extrabold">Stubhub <span className="text-stub">Lite</span></p>
          <nav className="flex gap-1" aria-label="Main">
            {tabs.map(([key, label]) => (
              <button key={key} onClick={() => setView(key)} aria-current={view === key ? 'page' : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${view === key ? 'bg-stub text-ink' : 'text-white/80 hover:bg-white/10'}`}>{label}</button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden text-white/70 sm:inline">{session.user.name}{isAdmin && ' (admin)'}</span>
            <button className="rounded-lg border border-white/30 px-3 py-1.5 hover:bg-white/10" onClick={signOut}>Log out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        {view === 'events' && <EventsPage notify={notify} />}
        {view === 'bookings' && <BookingsPage notify={notify} onBrowse={() => setView('events')} />}
        {view === 'admin' && isAdmin && <AdminPage notify={notify} />}
      </main>
      <Toasts toasts={toasts} />
    </div>
  );
}

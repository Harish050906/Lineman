import React, { useState } from 'react';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import type { User } from '@linekural/shared';
import { api, ApiClientError } from '@/lib/api';

interface LoginScreenProps {
  onAuthenticated: (user: User, isDemo: boolean) => void;
}

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [userId, setUserId] = useState('L-1042');
  const [pin, setPin] = useState('1234');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(userId, pin);
      onAuthenticated(res.user, res.demo);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Unable to sign in. Verify ID and PIN.');
      }
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (id: string) => {
    setUserId(id);
    setPin('1234');
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(id, '1234');
      onAuthenticated(res.user, res.demo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0F172A] px-4 py-8 text-slate-100">
      <div className="w-full max-w-md rounded-lg border border-slate-700 bg-[#1E293B] p-6 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-700 pb-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-blue-400/50 bg-[#1D4ED8]/20 text-blue-300">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" className="opacity-40" />
              <path d="M13 4L6 13h6l-1 7 7-9h-6l1-7z" fill="currentColor" stroke="none" />
            </svg>
          </div>
          <div>
            <h1 className="font-serif text-xl font-semibold text-white">
              LineKural <span className="text-slate-400">|</span>{' '}
              <span className="font-tamil text-blue-200">லைன்குரல்</span>
            </h1>
            <p className="text-xs text-slate-400">TNPDCL Field Crew & Section Dispatch Access</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="login-userid" className="block text-xs font-medium text-slate-300">
              Lineman or Dispatcher ID
            </label>
            <input
              id="login-userid"
              type="text"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="e.g. L-1042 or D-201"
              className="mt-1.5 h-11 w-full rounded-md border border-slate-600 bg-[#0F172A] px-3 font-mono text-sm text-white placeholder-slate-500 focus:border-[#1D4ED8] focus:outline-none"
              required
            />
          </div>

          <div>
            <label htmlFor="login-pin" className="block text-xs font-medium text-slate-300">
              Section PIN
            </label>
            <input
              id="login-pin"
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="4-digit PIN"
              className="mt-1.5 h-11 w-full rounded-md border border-slate-600 bg-[#0F172A] px-3 font-mono text-sm text-white placeholder-slate-500 focus:border-[#1D4ED8] focus:outline-none"
              required
            />
          </div>

          {error && (
            <div role="alert" className="rounded border border-red-500/50 bg-red-950/60 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#1D4ED8] px-4 text-sm font-medium text-white hover:bg-blue-600 disabled:opacity-60"
          >
            <span>{loading ? 'Signing in...' : 'Open Operations Console'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 rounded-md border border-slate-700 bg-[#0F172A] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <ShieldCheck className="h-4 w-4 text-blue-400" />
            <span>Demo accounts (PIN: 1234)</span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => quickLogin('L-1042')}
              className="min-h-[44px] rounded border border-slate-700 bg-slate-800 px-3 py-2 text-left text-xs hover:border-blue-500 hover:bg-slate-800/80"
            >
              <div className="font-mono font-semibold text-blue-200">L-1042</div>
              <div className="text-slate-400">Field Lineman</div>
            </button>
            <button
              type="button"
              onClick={() => quickLogin('D-201')}
              className="min-h-[44px] rounded border border-slate-700 bg-slate-800 px-3 py-2 text-left text-xs hover:border-blue-500 hover:bg-slate-800/80"
            >
              <div className="font-mono font-semibold text-emerald-200">D-201</div>
              <div className="text-slate-400">Section Dispatcher</div>
            </button>
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-400">
            Works with the Express + SQLite backend or falls back automatically to Demo mode if no server is running.
          </p>
        </div>
      </div>
    </div>
  );
}

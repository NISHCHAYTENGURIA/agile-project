'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Layers, ShieldCheck, Zap, BarChart3, Loader2 } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';
import { User } from '@/types';

export function AuthSplitScreen({ initialTab = 'login' }: { initialTab?: 'login' | 'register' }) {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);

  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordStrength =
    password.length === 0
      ? 0
      : password.length >= 12 && /[A-Z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9]/.test(password)
        ? 3
        : password.length >= 8
          ? 2
          : 1;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const endpoint = tab === 'login' ? '/auth/login' : '/auth/register';
      const body = tab === 'login' ? { email, password } : { name, email, password };

      const result = await apiRequest<{ accessToken: string; user: User }>(endpoint, {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(body),
      });

      setSession(result.accessToken, result.user);
      router.replace('/projects');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to connect to AgileFlow server. Please verify the API is running.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-2">
      {/* Left Brand Panel */}
      <div className="hidden flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight">AgileFlow</span>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-white">
            Real-time sprint execution for high-velocity engineering teams.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Plan iterations, prioritize backlogs with fractional ordering, synchronize Scrum boards
            over WebSockets, and track velocity with zero manual overhead.
          </p>

          <div className="space-y-4 pt-2">
            <div className="flex items-start gap-3">
              <Zap className="mt-0.5 h-5 w-5 text-indigo-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">Sub-100ms Kanban Sync</p>
                <p className="text-xs text-slate-400">
                  Optimistic drag-and-drop with Socket.io room broadcasts & version conflict recovery.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <BarChart3 className="mt-0.5 h-5 w-5 text-emerald-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">Automated Burndown & Velocity</p>
                <p className="text-xs text-slate-400">
                  Real-time story point aggregations and sprint rollover reporting.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 text-sky-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">Granular Project RBAC</p>
                <p className="text-xs text-slate-400">
                  Two-tier Admin, Product Owner, Scrum Master, and Developer permissions.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-800/60 p-4 text-xs text-slate-300">
          <p className="font-semibold text-slate-100">Seeded Demo Accounts (Password@2026)</p>
          <p className="mt-1 font-mono text-[11px] text-slate-400">
            admin@agileflow.io · po@agileflow.io · scrum@agileflow.io · priya@agileflow.io
          </p>
        </div>
      </div>

      {/* Right Auth Form Container */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600">
              <Layers className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-bold text-slate-900">AgileFlow</span>
          </div>

          <div className="mb-6 flex border-b border-slate-200">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setErrorMessage(null);
              }}
              className={`flex-1 border-b-2 pb-3 text-sm font-semibold transition ${
                tab === 'login'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setErrorMessage(null);
              }}
              className={`flex-1 border-b-2 pb-3 text-sm font-semibold transition ${
                tab === 'register'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              Create Account
            </button>
          </div>

          {errorMessage && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Work Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@agileflow.io"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={tab === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {tab === 'register' && password.length > 0 && (
                <div className="mt-2 space-y-1">
                  <div className="flex gap-1">
                    {[1, 2, 3].map((level) => (
                      <div
                        key={level}
                        className={`h-1 flex-1 rounded-full ${
                          passwordStrength >= level
                            ? passwordStrength === 3
                              ? 'bg-emerald-500'
                              : passwordStrength === 2
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {passwordStrength === 3
                      ? 'Strong password'
                      : passwordStrength === 2
                        ? 'Good (add uppercase, number & symbol for strong)'
                        : 'Minimum 8 characters required'}
                  </p>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {tab === 'login' ? 'Sign In to Workspace' : 'Create Workspace Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

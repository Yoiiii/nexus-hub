'use client';

import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { Github, Globe, LayoutGrid, Loader2, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured, resolveSafeRedirectTarget } from '@/lib/supabase/config';

type Mode = 'signin' | 'signup' | 'magic';

export default function LoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const configured = isSupabaseConfigured();

  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<'github' | 'google' | null>(null);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (!configured) {
      router.push('/');
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const siteUrl =
        process.env.NEXT_PUBLIC_SITE_URL ||
        (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');

      const rawNext =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('next')
          : null;
      const safeNext = resolveSafeRedirectTarget(rawNext);
      const callbackUrl = `${siteUrl}/auth/callback?next=${encodeURIComponent(safeNext)}`;

      if (mode === 'magic') {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: callbackUrl },
        });
        if (error) throw error;
        setMessage({ type: 'success', text: '免密登录链接已发送，请查收邮箱。' });
      } else if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callbackUrl },
        });
        if (error) throw error;
        setMessage({
          type: 'success',
          text: '注册请求已提交，如开启邮箱验证请先前往邮箱确认。',
        });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.assign(safeNext);
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : '认证失败，请检查邮箱与密码',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: 'github' | 'google') => {
    if (oauthLoading) return;
    setOauthLoading(provider);
    if (!configured) {
      router.push('/');
      return;
    }
    const supabase = createClient();
    const origin = window.location.origin;
    const rawNext = new URLSearchParams(window.location.search).get('next');
    const safeNext = resolveSafeRedirectTarget(rawNext);
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}` },
    });
    if (error) {
      setOauthLoading(null);
      setMessage({ type: 'error', text: error.message });
    }
  };

  return (
    <div className="auth-dot-bg flex min-h-screen items-center justify-center p-6">
      <div className="nexus-glass nexus-card w-full max-w-[410px] rounded-[20px] p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-[14px] bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-lg shadow-indigo-500/30">
            <LayoutGrid className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">登录 NexusHub</h1>
          <p className="mt-1 text-[13px] text-[var(--text-muted)]">
            一次认证，同主域应用全自动共享登录态
          </p>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
          {(
            [
              ['signin', '密码登录'],
              ['magic', '邮箱免密'],
              ['signup', '注册账号'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMode(key);
                setMessage(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-medium transition-all ${
                mode === key
                  ? 'nexus-card font-semibold text-[var(--text)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              邮箱地址
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourdomain.com"
              className="nexus-input w-full rounded-[10px] px-3 py-2.5 text-sm"
            />
          </div>

          {mode !== 'magic' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                密码
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 6 位字符"
                className="nexus-input w-full rounded-[10px] px-3 py-2.5 text-sm"
              />
            </div>
          )}

          {message && (
            <div
              className={`rounded-lg px-3 py-2 text-xs ${
                message.type === 'error'
                  ? 'bg-red-500/10 text-red-500'
                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {message.text}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || Boolean(oauthLoading)}
            className="nexus-btn-primary inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] text-[13.5px] font-semibold disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading
              ? '正在认证，请稍候...'
              : !configured
                ? '进入本地演示工作台'
                : mode === 'magic'
                  ? '发送免密登录链接'
                  : mode === 'signup'
                    ? '创建统一账号'
                    : '进入统一工作台'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-2.5 text-xs text-[var(--text-muted)]">
          <div className="h-px flex-1 bg-[var(--border)]" />
          <span>或使用第三方登录</span>
          <div className="h-px flex-1 bg-[var(--border)]" />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={loading || Boolean(oauthLoading)}
            onClick={() => void handleOAuth('github')}
            className="nexus-card flex h-9 items-center justify-center gap-2 rounded-[10px] text-[13px] font-medium hover:border-[var(--border-strong)] disabled:opacity-60"
          >
            {oauthLoading === 'github' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Github className="h-4 w-4" />
            )}
            {oauthLoading === 'github' ? '跳转中...' : 'GitHub'}
          </button>
          <button
            type="button"
            disabled={loading || Boolean(oauthLoading)}
            onClick={() => void handleOAuth('google')}
            className="nexus-card flex h-9 items-center justify-center gap-2 rounded-[10px] text-[13px] font-medium hover:border-[var(--border-strong)] disabled:opacity-60"
          >
            {oauthLoading === 'google' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Globe className="h-4 w-4" />
            )}
            {oauthLoading === 'google' ? '跳转中...' : 'Google'}
          </button>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4 text-[11.5px] text-[var(--text-muted)]">
          <span>Next.js · Supabase Auth</span>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text)]"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {theme === 'dark' ? '浅色' : '深色'}
          </button>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { Loader2, Monitor, Smartphone } from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import { useWorkspace } from '@/components/workspace-context';
import { createClient } from '@/lib/supabase/client';
import { cn, getInitials } from '@/lib/utils';
import type { WebOpenMode } from '@/types/database';

type SettingsTab = 'profile' | 'security' | 'preferences';

export function SettingsView() {
  const { theme, setTheme } = useTheme();
  const { isDemoMode, rootDomain, profile, devices, updateProfile, revokeDevice, notify } =
    useWorkspace();

  const [tab, setTab] = useState<SettingsTab>('profile');
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [bio, setBio] = useState(profile.bio);
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      await updateProfile({ display_name: displayName, bio });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      notify('新密码至少需要 6 位字符');
      return;
    }
    if (isDemoMode) {
      setNewPassword('');
      notify('密码更新已模拟完成（演示模式）');
      return;
    }
    setSavingPwd(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      notify('统一账号密码已更新');
    } catch (err) {
      notify(err instanceof Error ? err.message : '修改密码失败');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">账户与安全中心</h1>
        <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">
          统一管理你的 Supabase 身份资料、密码安全、活跃设备会话与双端外观偏好
        </p>
      </div>

      <div className="mb-6 inline-flex gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
        {(
          [
            ['profile', '个人资料'],
            ['security', '安全与活跃设备'],
            ['preferences', '偏好与同步'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all',
              tab === key
                ? 'nexus-card font-semibold text-[var(--text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="max-w-3xl space-y-5">
        {tab === 'profile' && (
          <div className="nexus-card rounded-[14px] p-6">
            <h2 className="text-[15.5px] font-semibold">基础档案</h2>
            <p className="mt-1 text-[13px] text-[var(--text-muted)]">
              身份信息将通过 {rootDomain} 同域 Cookie 同步至所有已集成的自建子应用。
            </p>

            <div className="my-5 flex items-center gap-3.5">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-bold text-white shadow-md">
                {getInitials(displayName, profile.email)}
              </div>
              <div>
                <div className="text-[15px] font-semibold">{displayName}</div>
                <div className="text-xs text-[var(--text-muted)]">
                  UID: {profile.id} · {profile.role}
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    显示昵称
                  </label>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="nexus-input w-full rounded-[9px] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    主邮箱 (Supabase Auth)
                  </label>
                  <input
                    disabled
                    value={profile.email}
                    className="nexus-input w-full rounded-[9px] px-3 py-2 text-sm opacity-65"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  个人简介
                </label>
                <input
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="nexus-input w-full rounded-[9px] px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="nexus-btn-primary inline-flex h-9 items-center gap-1.5 rounded-[9px] px-4 text-xs font-semibold disabled:opacity-60"
                >
                  {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {savingProfile ? '保存中...' : '保存资料'}
                </button>
              </div>
            </form>
          </div>
        )}

        {tab === 'security' && (
          <>
            <div className="nexus-card rounded-[14px] p-6">
              <h2 className="text-[15.5px] font-semibold">修改统一登录密码</h2>
              <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                密码修改后对 Web 端与 Android 原生壳同时生效。
              </p>

              <form onSubmit={handleUpdatePassword} className="mt-4 flex flex-wrap gap-2.5">
                <input
                  type="password"
                  minLength={6}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="输入新密码（至少 6 位）"
                  className="nexus-input min-w-[240px] flex-1 rounded-[9px] px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="nexus-btn-primary inline-flex h-10 items-center gap-1.5 rounded-[9px] px-4 text-xs font-semibold disabled:opacity-60"
                >
                  {savingPwd && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {savingPwd ? '更新中...' : '更新密码'}
                </button>
              </form>
            </div>

            <div className="nexus-card rounded-[14px] p-6">
              <h2 className="text-[15.5px] font-semibold">
                活跃设备与会话 ({devices.length})
              </h2>
              <p className="mt-1 text-[13px] text-[var(--text-muted)]">
                管理当前登录的 Web 浏览器与 Android 原生外壳设备。
              </p>

              <div className="mt-4 divide-y divide-[var(--border)]">
                {devices.map((d, idx) => (
                  <div key={d.id} className="flex items-center justify-between gap-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                        {d.platform === 'android' ? (
                          <Smartphone className="h-4 w-4" />
                        ) : (
                          <Monitor className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-semibold">
                          {d.device_name}
                          {idx === 0 && (
                            <span className="ml-2 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-emerald-500">
                              当前设备
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">
                          {d.location || '未知位置'} · {d.ip_address || '-'}
                        </div>
                      </div>
                    </div>
                    {idx !== 0 && (
                      <button
                        type="button"
                        onClick={() => revokeDevice(d.id)}
                        className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1 text-xs font-medium text-red-500 hover:bg-red-500/20"
                      >
                        远程下线
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'preferences' && (
          <div className="nexus-card divide-y divide-[var(--border)] rounded-[14px] px-6 py-2">
            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <div className="text-sm font-semibold">界面外观主题</div>
                <div className="text-xs text-[var(--text-muted)]">
                  在浅色与深色模式间切换，双端设计语言保持一致
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={cn(
                    'h-8 rounded-lg px-3 text-xs font-medium',
                    theme === 'light' ? 'nexus-btn-primary' : 'nexus-card'
                  )}
                >
                  浅色
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={cn(
                    'h-8 rounded-lg px-3 text-xs font-medium',
                    theme === 'dark' ? 'nexus-btn-primary' : 'nexus-card'
                  )}
                >
                  深色
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <div className="text-sm font-semibold">Web 端默认打开方式</div>
                <div className="text-xs text-[var(--text-muted)]">
                  控制工作台点击应用卡片时的默认跳转行为
                </div>
              </div>
              <select
                value={profile.preferences.web_open_mode}
                onChange={(e) =>
                  void updateProfile({
                    preferences: {
                      ...profile.preferences,
                      web_open_mode: e.target.value as WebOpenMode,
                    },
                  })
                }
                className="nexus-input w-40 rounded-[9px] px-3 py-1.5 text-xs"
              >
                <option value="new_tab">新标签页打开</option>
                <option value="same_tab">当前标签页打开</option>
              </select>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

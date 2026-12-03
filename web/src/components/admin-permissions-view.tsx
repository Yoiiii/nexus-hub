'use client';

import Link from 'next/link';
import React, { useMemo, useState } from 'react';
import {
  Check,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '@/components/workspace-context';
import { SatinAppIcon } from '@/lib/icons';
import { ROLE_META, cn, getHost, getInitials } from '@/lib/utils';
import type { MemberSummary, UserRole } from '@/types/database';

type AdminTab = 'members' | 'apps';

export function AdminPermissionsView() {
  const {
    profile,
    isAdmin,
    isOwner,
    apps,
    members,
    permissions,
    updateMemberRole,
    setAppPermissions,
    setUserPermissions,
  } = useWorkspace();

  const [tab, setTab] = useState<AdminTab>('members');
  const [drawerMember, setDrawerMember] = useState<MemberSummary | null>(null);
  const [selectedAppIds, setSelectedAppIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [busyRoleMemberId, setBusyRoleMemberId] = useState<string | null>(null);
  const [busyGrantKey, setBusyGrantKey] = useState<string | null>(null);
  const [busyScopeAppId, setBusyScopeAppId] = useState<string | null>(null);

  const regularMembers = useMemo(
    () => members.filter((m) => m.role === 'member'),
    [members]
  );

  const publicApps = useMemo(
    () => apps.filter((a) => a.access_scope === 'all'),
    [apps]
  );

  const restrictedApps = useMemo(
    () => apps.filter((a) => a.access_scope !== 'all'),
    [apps]
  );

  const adminCount = useMemo(
    () => members.filter((m) => m.role === 'owner' || m.role === 'admin').length,
    [members]
  );

  if (!isAdmin) {
    return (
      <div className="nexus-card mx-auto mt-10 max-w-md rounded-2xl p-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-bold">无权限访问管理后台</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
          仅超级管理员或管理员可管理成员角色及应用访问权限。
        </p>
        <Link
          href="/"
          className="nexus-btn-primary mt-5 inline-flex h-9 items-center rounded-[10px] px-4 text-xs font-semibold"
        >
          返回应用工作台
        </Link>
      </div>
    );
  }

  const openMemberDrawer = (member: MemberSummary) => {
    const granted = permissions
      .filter((p) => p.user_id === member.id)
      .map((p) => p.app_id);
    setSelectedAppIds(granted);
    setDrawerMember(member);
  };

  const toggleDrawerApp = (appId: string) => {
    setSelectedAppIds((prev) =>
      prev.includes(appId) ? prev.filter((id) => id !== appId) : [...prev, appId]
    );
  };

  const handleSaveMemberApps = async () => {
    if (!drawerMember) return;
    setSaving(true);
    try {
      await setUserPermissions(drawerMember.id, selectedAppIds);
      setDrawerMember(null);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleUserAppGrant = async (appId: string, userId: string) => {
    const key = `${appId}:${userId}`;
    if (busyGrantKey === key) return;
    setBusyGrantKey(key);
    try {
      const currentUsers = permissions
        .filter((p) => p.app_id === appId)
        .map((p) => p.user_id);
      const exists = currentUsers.includes(userId);
      const nextUsers = exists
        ? currentUsers.filter((id) => id !== userId)
        : [...currentUsers, userId];
      await setAppPermissions(appId, nextUsers);
    } finally {
      setBusyGrantKey(null);
    }
  };

  const handleSwitchAppScope = async (
    appId: string,
    grantedIds: Set<string>,
    nextScope: 'all' | 'restricted'
  ) => {
    if (busyScopeAppId === appId) return;
    setBusyScopeAppId(appId);
    try {
      await setAppPermissions(appId, Array.from(grantedIds), nextScope);
    } finally {
      setBusyScopeAppId(null);
    }
  };

  const handleRoleChange = async (memberId: string, role: UserRole) => {
    setBusyRoleMemberId(memberId);
    try {
      await updateMemberRole(memberId, role);
    } finally {
      setBusyRoleMemberId(null);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">成员角色与应用权限控制</h1>
          <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">
            控制用户角色与每个应用的访问范围；未授权的应用将在数据库 RLS 层对普通成员完全隐藏
          </p>
        </div>
        <Link
          href="/integrations"
          className="nexus-card inline-flex h-9 items-center rounded-[10px] px-3.5 text-[13px] font-medium hover:border-[var(--border-strong)]"
        >
          前往应用集成管理
        </Link>
      </div>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="nexus-card flex items-center justify-between rounded-[13px] px-4 py-3.5">
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)]">总成员数</div>
            <div className="mt-0.5 text-lg font-bold tabular-nums">{members.length}</div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
            <Users className="h-4 w-4" />
          </div>
        </div>
        <div className="nexus-card flex items-center justify-between rounded-[13px] px-4 py-3.5">
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)]">管理员账号</div>
            <div className="mt-0.5 text-lg font-bold tabular-nums">{adminCount}</div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent)]">
            <ShieldCheck className="h-4 w-4" />
          </div>
        </div>
        <div className="nexus-card flex items-center justify-between rounded-[13px] px-4 py-3.5">
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)]">受限白名单应用</div>
            <div className="mt-0.5 text-lg font-bold tabular-nums">{restrictedApps.length}</div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-amber-500/10 text-amber-500">
            <Lock className="h-4 w-4" />
          </div>
        </div>
        <div className="nexus-card flex items-center justify-between rounded-[13px] px-4 py-3.5">
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)]">全员公开应用</div>
            <div className="mt-0.5 text-lg font-bold tabular-nums">{publicApps.length}</div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-emerald-500/10 text-emerald-500">
            <Globe className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-5 inline-flex gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
        {(
          [
            ['members', '按成员管理权限'],
            ['apps', '按应用管理授权'],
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

      {/* Tab 1: Member-centric Role & Permission Management */}
      {tab === 'members' && (
        <div className="nexus-card overflow-hidden rounded-[14px]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="px-4 py-3">成员</th>
                  <th className="px-4 py-3">角色</th>
                  <th className="px-4 py-3">可访问应用</th>
                  <th className="px-4 py-3 text-right">权限操作</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  const isSelf = member.id === profile.id;
                  const memberIsAdmin = member.role === 'owner' || member.role === 'admin';
                  const grantedRestrictedCount = permissions.filter(
                    (p) =>
                      p.user_id === member.id &&
                      restrictedApps.some((a) => a.id === p.app_id)
                  ).length;
                  const canEditRole =
                    !isSelf && (isOwner || member.role !== 'owner');

                  return (
                    <tr
                      key={member.id}
                      className="border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--surface-hover)]"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white">
                            {getInitials(member.display_name, member.email)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-semibold">
                              <span>{member.display_name}</span>
                              {isSelf && (
                                <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                                  我
                                </span>
                              )}
                            </div>
                            <div className="truncate text-xs text-[var(--text-muted)]">
                              {member.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        {canEditRole ? (
                          <div className="inline-flex items-center gap-2">
                            <select
                              value={member.role}
                              disabled={busyRoleMemberId === member.id}
                              onChange={(e) =>
                                void handleRoleChange(member.id, e.target.value as UserRole)
                              }
                              className="nexus-input rounded-lg px-2.5 py-1 text-xs font-medium disabled:opacity-60"
                            >
                              <option value="member">普通成员 (Member)</option>
                              <option value="admin">管理员 (Admin)</option>
                              {isOwner && <option value="owner">超级管理员 (Owner)</option>}
                            </select>
                            {busyRoleMemberId === member.id && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                            )}
                          </div>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold"
                            style={{ color: ROLE_META[member.role].color }}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {ROLE_META[member.role].label}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        {memberIsAdmin ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                            全部 {apps.length} 个应用（管理员豁免）
                          </span>
                        ) : (
                          <span className="text-xs text-[var(--text-secondary)]">
                            {publicApps.length} 个全员公开 +{' '}
                            <strong className="text-[var(--text)]">
                              {grantedRestrictedCount}
                            </strong>{' '}
                            个受限授权
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        {memberIsAdmin ? (
                          <span className="text-xs text-[var(--text-muted)]">默认全权</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openMemberDrawer(member)}
                            className="nexus-card inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium hover:border-[var(--border-strong)]"
                          >
                            <KeyRound className="h-3.5 w-3.5 text-[var(--accent)]" />
                            分配应用权限
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: App-centric Access Scope & Whitelist Matrix */}
      {tab === 'apps' && (
        <div className="space-y-3">
          {apps.map((app) => {
            const grantedIds = new Set(
              permissions.filter((p) => p.app_id === app.id).map((p) => p.user_id)
            );
            const isPublic = app.access_scope === 'all';

            return (
              <div key={app.id} className="nexus-card rounded-[14px] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <SatinAppIcon icon={app.icon} color={app.accent_color} size="sm" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{app.name}</span>
                        {!app.is_enabled && (
                          <span className="rounded bg-zinc-500/15 px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                            已停用
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-xs text-[var(--text-muted)]">
                        {getHost(app.url)}
                      </div>
                    </div>
                  </div>

                  <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
                    <button
                      type="button"
                      disabled={busyScopeAppId === app.id}
                      onClick={() => void handleSwitchAppScope(app.id, grantedIds, 'all')}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-all disabled:opacity-60',
                        isPublic
                          ? 'nexus-card font-semibold text-emerald-600 dark:text-emerald-400'
                          : 'text-[var(--text-muted)]'
                      )}
                    >
                      {busyScopeAppId === app.id && !isPublic ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Globe className="h-3 w-3" />
                      )}
                      全员可见
                    </button>
                    <button
                      type="button"
                      disabled={busyScopeAppId === app.id}
                      onClick={() => void handleSwitchAppScope(app.id, grantedIds, 'restricted')}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-all disabled:opacity-60',
                        !isPublic
                          ? 'nexus-card font-semibold text-amber-600 dark:text-amber-400'
                          : 'text-[var(--text-muted)]'
                      )}
                    >
                      {busyScopeAppId === app.id && isPublic ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Lock className="h-3 w-3" />
                      )}
                      仅授权可见
                    </button>
                  </div>
                </div>

                {!isPublic && (
                  <div className="mt-3.5 border-t border-[var(--border)] pt-3">
                    <div className="mb-2 text-[11.5px] font-medium text-[var(--text-muted)]">
                      点击成员标签即可实时授予或撤销该应用的访问权限：
                    </div>
                    {regularMembers.length === 0 ? (
                      <div className="text-xs text-[var(--text-muted)]">
                        暂无普通成员（所有管理员自动具备访问权限）
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {regularMembers.map((member) => {
                          const granted = grantedIds.has(member.id);
                          const isBusyChip = busyGrantKey === `${app.id}:${member.id}`;
                          return (
                            <button
                              key={member.id}
                              type="button"
                              disabled={isBusyChip}
                              onClick={() => void handleToggleUserAppGrant(app.id, member.id)}
                              className={cn(
                                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all disabled:opacity-60',
                                granted
                                  ? 'border-indigo-500/40 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                                  : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                              )}
                            >
                              {isBusyChip ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                granted && <Check className="h-3.5 w-3.5" />
                              )}
                              <span>{member.display_name}</span>
                              <span className="text-[10.5px] opacity-65">({member.email})</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Member App Permission Slide-over Drawer */}
      {drawerMember && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-sm"
          onClick={() => setDrawerMember(null)}
        >
          <div
            className="nexus-card flex h-full w-full max-w-md flex-col rounded-l-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div>
                <h2 className="text-[15.5px] font-semibold">
                  为 {drawerMember.display_name} 分配应用权限
                </h2>
                <p className="text-xs text-[var(--text-muted)]">{drawerMember.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerMember(null)}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div>
                <div className="mb-2 text-xs font-semibold text-[var(--text)]">
                  受限应用白名单授权 ({selectedAppIds.length} / {restrictedApps.length})
                </div>
                {restrictedApps.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-xs text-[var(--text-muted)]">
                    当前所有应用均为「全员可见」，无需单独授权。
                  </div>
                ) : (
                  <div className="space-y-2">
                    {restrictedApps.map((app) => {
                      const checked = selectedAppIds.includes(app.id);
                      return (
                        <label
                          key={app.id}
                          className={cn(
                            'flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all',
                            checked
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface)]'
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleDrawerApp(app.id)}
                          />
                          <SatinAppIcon icon={app.icon} color={app.accent_color} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold">{app.name}</div>
                            <div className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                              {getHost(app.url)}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {publicApps.length > 0 && (
                <div className="border-t border-[var(--border)] pt-4">
                  <div className="mb-2 text-xs font-semibold text-[var(--text-muted)]">
                    全员默认可见应用 ({publicApps.length})
                  </div>
                  <div className="space-y-1.5">
                    {publicApps.map((app) => (
                      <div
                        key={app.id}
                        className="flex items-center justify-between rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]"
                      >
                        <span className="font-medium">{app.name}</span>
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                          全员可访问
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--border)] bg-[var(--bg-subtle)] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setDrawerMember(null)}
                className="nexus-card h-9 rounded-[9px] px-4 text-xs font-medium"
              >
                取消
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveMemberApps()}
                className="nexus-btn-primary inline-flex h-9 items-center gap-1.5 rounded-[9px] px-4 text-xs font-semibold disabled:opacity-60"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {saving ? '保存中...' : '保存权限分配'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

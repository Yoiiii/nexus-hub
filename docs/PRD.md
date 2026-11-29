# NexusHub — Web & Android 双端统一应用集成框架需求文档 (PRD)

> **版本**：v1.1（架构选型已确认）  
> **架构选型**：Next.js (App Router) + Supabase（同主域 Cookie 共享）+ Android 原生外壳（Kotlin + Jetpack Compose + 原生 WebView）  
> **设计风格**：精致现代极简主义（Linear / Apple / Raycast 质感体系，支持浅色 / 深色双主题）

---

## 1. 产品背景与核心目标

### 1.1 背景与痛点
随着自建或集成的 Web 应用数量增多（如 AI 工具、知识库、数据看板、个人财务、运维监控、效率应用等），分散访问会带来以下问题：
- **入口分散**：各应用域名不同，桌面端书签杂乱，移动端更是缺乏统一入口。
- **重复登录**：每个自建 Web 应用需要单独维护账号密码与登录态，权限难以统一管理。
- **移动端体验割裂**：手机浏览器直接打开 Web 应用存在地址栏遮挡、登录态易丢失、无法调用生物识别/原生能力等问题。

### 1.2 产品定位
**NexusHub** 是一个面向个人与小团队的**双端统一应用门户与容器框架**：
- **Web 端（门户与控制台）**：一次登录后即可查看并启动所有已集成的 Web 应用，同时提供应用集成配置中心与统一账户安全管理。
- **Android 端（原生外壳 + 内置 WebView 容器）**：共享同一套 Supabase 账号与配置，在原生应用列表中点击即可通过内置增强型 WebView 直接打开各 Web 应用，并自动同步统一鉴权状态。

---

## 2. 系统总体架构

### 2.1 架构拓扑

```mermaid
flowchart TB
    subgraph Clients["双端客户端"]
        Web["Web 端 (Next.js App Router)<br/>应用启动台 / 集成配置 / 账户中心"]
        Android["Android 端 (Kotlin + Jetpack Compose)<br/>原生导航 / 生物识别 / 内置 WebView 容器"]
    end

    subgraph Backend["Next.js BFF & 鉴权网关"]
        API["Next.js Route Handlers & Server Actions<br/>应用注册 API / SSO Ticket 签发 / 健康探测"]
        MW["Auth Middleware (@supabase/ssr)<br/>Cookie 校验与会话刷新"]
    end

    subgraph Supabase["Supabase 基础设施"]
        Auth["Supabase Auth<br/>Email / OAuth / MFA / JWT"]
        DB["PostgreSQL + RLS<br/>用户配置 / 应用注册表 / 会话记录"]
        Storage["Supabase Storage<br/>头像 / 自定义应用图标"]
    end

    subgraph SubApps["已集成的 Web 应用矩阵"]
        App1["同主域自建应用<br/>(*.yourdomain.com)"]
        App2["跨域名自建应用<br/>(SSO Ticket / JWT)"]
        App3["第三方 Web 应用<br/>(纯入口 / WebView)"]
    end

    Web --> MW --> API
    Android -->|Supabase SDK / REST| Auth
    Android -->|配置拉取 & SSO| API
    API --> Auth
    API --> DB
    API --> Storage

    Web -->|Cookie 共享 / SSO 跳转| SubApps
    Android -->|内置 WebView + Cookie/Bridge 注入| SubApps
```

### 2.2 技术栈选型

| 层级 | 技术方案 | 选型说明 |
| :--- | :--- | :--- |
| **Web 前端 & BFF** | Next.js 15 (App Router) + TypeScript | SSR/RSC 性能优异，Route Handlers 便于实现 SSO Ticket 签发与配置代理 |
| **UI 体系** | Tailwind CSS + shadcn/ui + Lucide Icons | 极简主流风格，高度可控，组件无冗余负担 |
| **认证与数据库** | Supabase (Auth + PostgreSQL + RLS + Storage) | 开箱即用的统一身份认证、行级安全策略与实时同步能力 |
| **Android 原生外壳** | **已确认：Kotlin + Jetpack Compose + 原生 Android WebView** | 原生 WebView 对 `CookieManager`、JS Bridge、多窗口、状态栏沉浸、下拉刷新与 `BiometricPrompt` 生物识别控制最精细，启动快、包体轻量 |

---

## 3. 统一登录与权鉴设计（已锁定：同主域 Cookie 共享为核心）

由于所有自建 Web 应用均部署在**同一主域名**下（例如主框架 `hub.yourdomain.com`，子应用 `notes.yourdomain.com`、`ai.yourdomain.com` 等），框架采用最简洁、零跳转延迟的**同主域 Cookie 共享架构**作为默认标准，同时兼容 WebView JS Bridge 增强与外部第三方独立站点：

### 模式 A：同主域 Cookie 共享（默认核心方案 · 已确认）
- **适用场景**：部署在同一主域名 `*.yourdomain.com` 下且接入同一个 Supabase 项目的全部自建 Web 应用。
- **实现原理**：
  - **Next.js Web 端**：通过 `@supabase/ssr` 创建服务端与客户端 Client 时，统一配置认证 Cookie 属性为 `domain: '.yourdomain.com'`, `path: '/'`, `sameSite: 'lax'`, `secure: true`。
  - **Android 原生端**：使用 `supabase-kt` 完成原生登录与自动刷新 Token 后，通过 `android.webkit.CookieManager.getInstance()` 将 Supabase Session Cookie 精确同步写入 `.yourdomain.com` 并执行 `flush()`；退出登录或远程踢出设备时同步清理该主域下的 Cookie。
- **双端体验**：用户一次登录 NexusHub 后，无论是在 Web 端点击链接还是在 Android 原生 WebView 中打开任意同主域子应用，均**自动处于已登录状态**，无需二次跳转或重复授权。

### 模式 B：Android WebView Bridge 增强（移动端按需开启）
- **适用场景**：同主域子应用希望在 Android 容器内调用原生能力（震动反馈、状态栏变色、关闭容器、主动刷新 Token）。
- **实现原理**：Android 原生端仅对 `*.yourdomain.com` 白名单域名通过 `@JavascriptInterface` 注入 `window.NexusBridge` 对象，外链跳转时自动屏蔽。

### 模式 C：无鉴权 / 独立登录（外部第三方站点）
- **适用场景**：非自建的外部工具或内网面板（如 NAS、Grafana），框架仅提供统一入口与原生 WebView 容器，独立维护其自身 Cookie。

*(注：若未来新增跨主域名自建应用，可通过 Phase 2 预留的 `sso_exchange_codes` 表平滑扩展一次性授权码 SSO 能力。)*

---

## 4. 功能需求详述

### 4.1 模块一：统一认证与登录 (Auth)
| 功能点 | Web 端 | Android 端 | 详细说明 |
| :--- | :---: | :---: | :--- |
| 邮箱密码登录 / 注册 | ✅ | ✅ | 基于 Supabase Auth，支持表单校验与错误提示 |
| Magic Link / 邮箱验证码登录 | ✅ | ✅ | 无密码快捷登录，移动端支持 Deep Link 自动回跳 |
| 第三方 OAuth 登录 | ✅ | ✅ | 支持 GitHub、Google 等主流 OAuth Provider |
| 生物识别快捷解锁 | — | ✅ | 首次登录后可开启指纹/面容锁，唤醒 App 时验证本地凭据 |
| 忘记与重置密码 | ✅ | ✅ | 通过 Supabase 邮件链接完成重置 |

### 4.2 模块二：应用启动台 (App Hub / Launcher)
- **Web 端**：
  - **顶部全局搜索栏**：支持 `⌘K` / `Ctrl+K` 快捷键实时检索应用名称、描述与标签。
  - **分类筛选与置顶区**：支持“全部 / 常用置顶 / 效率工具 / AI 助手 / 数据监控 / 个人工具”等自定义分类标签。
  - **应用卡片视图**：展示图标、名称、简短描述、在线状态点（可选）、鉴权模式标识（如 `SSO` / `Cookie`）、收藏星标与快捷操作菜单（编辑、复制链接）。
  - **灵活打开方式**：支持按应用配置决定“新标签页打开”、“当前页跳转”或“内嵌预览”。
- **Android 端**：
  - **原生底部导航栏**：`应用`（启动台）、`管理`（快捷配置）、`我的`（账户与设置）。
  - **双区域布局**：顶部搜索框 + 常用应用 4 列宫格（快捷单手触达）+ 分类筛选列表/卡片。
  - **点击即开**：点击任意应用直接推入内置 WebView 容器页面，无需跳出至系统浏览器。

### 4.3 模块三：Android 内置 WebView 容器 (In-App WebView)
- **精简原生顶栏（可按应用配置隐藏实现全屏沉浸）**：
  - 左侧：返回上一页（WebView 内无历史时关闭容器）、关闭按钮。
  - 中间：应用名称 + HTTPS 安全锁图标 + **SSO 状态微标**（标识已自动同步统一登录态）。
  - 右侧：刷新按钮、更多菜单（复制链接、在系统浏览器打开、清除当前应用缓存、查看 Bridge 调试信息）。
- **加载与交互增强**：
  - 顶部 2px 线性加载进度条。
  - 支持下拉刷新（可按应用关闭，避免与 Web 应用内部滚动冲突）。
  - 完整的网页能力：`<input type="file">` 文件与相册选择、文件下载通知、全屏视频播放、暗色模式跟随（`prefers-color-scheme` 同步）。
  - 断网/加载超时兜底页面（提供一键重试与切换外部浏览器）。
- **JS Bridge 能力协议（仅白名单域名可用）**：
  - `NexusBridge.getAuthToken(): Promise<string>` — 获取当前 JWT
  - `NexusBridge.getUserProfile(): Promise<UserProfile>` — 获取基础用户信息
  - `NexusBridge.haptic(type: 'light' | 'medium')` — 触发原生震动反馈
  - `NexusBridge.setStatusBar(style: 'light' | 'dark', bgColor?: string)` — 动态控制状态栏
  - `NexusBridge.close()` — 关闭当前 WebView 返回应用启动台

### 4.4 模块四：Web 应用集成配置中心 (App Integrations)
支持在 Web 端（完整表单）和 Android 端（精简表单）动态增删改查已集成的 Web 应用，数据实时同步至 Supabase：
- **基础信息**：应用名称、Slug 标识、入口 URL（强制校验 `https://` 或开发期 `http://localhost`）、分类、简介、图标（内置矢量图标 / Emoji / 自定义图片 URL / 自动获取 Favicon）、主题色。
- **鉴权集成配置**：
  - 鉴权模式选择：`same_domain_cookie` / `sso_ticket` / `webview_bridge` / `none`
  - 回调地址 / 允许注入 Token 的域名白名单（Origin Allowlist）
  - （仅 SSO 模式）展示 App Client ID 与一键重置 App Secret
- **双端行为配置**：
  - 可见端设置：双端显示 / 仅 Web 端 / 仅 Android 端
  - Web 端打开方式：新标签页（默认）/ 当前标签页 / 内嵌 Iframe 预览
  - Android WebView 选项：显示原生顶栏开关、允许下拉刷新开关、启用 JS Bridge 开关、自定义 User-Agent（可选）
- **状态与排序**：启用/停用开关（停用后在启动台隐藏）、拖拽或权重排序、删除二次确认。

### 4.5 模块五：账户与安全设置 (Account & Settings)
- **个人资料**：修改头像、显示昵称、个人简介、查看绑定邮箱与账号创建时间。
- **安全与权鉴管理**：
  - 修改登录密码。
  - 开启/关闭两步验证（2FA / TOTP 身份验证器）。
  - 第三方账号绑定/解绑（GitHub、Google）。
  - **活跃设备与会话管理**：展示当前登录的 Web 浏览器与 Android 设备（设备型号、IP 归属、最近活跃时间），支持一键“远程下线”。
- **偏好与客户端设置**：
  - 主题切换：浅色 / 深色 / 跟随系统（Web 与 Android 同步偏好）。
  - （Android 专属）生物识别应用锁开关、一键清理所有 WebView 缓存与 Cookie。
  - 退出登录（自动清理本地会话与 WebView 敏感 Cookie）。

---

## 5. 数据库设计 (Supabase PostgreSQL Schema)

所有业务表均开启 **Row Level Security (RLS)**，默认策略确保用户仅能读写自己名下或被授权的数据。

```sql
-- 1. 用户档案表（与 auth.users 1:1 关联）
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  role text not null default 'owner' check (role in ('owner', 'admin', 'member')),
  preferences jsonb not null default '{"theme":"system","locale":"zh-CN","web_open_mode":"new_tab"}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. 应用分类表
create table public.app_categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (owner_id, slug)
);

-- 3. 已集成 Web 应用注册表（核心表）
create table public.integrated_apps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.app_categories(id) on delete set null,
  name text not null,
  slug text not null,
  description text default '',
  url text not null,
  icon_type text not null default 'lucide' check (icon_type in ('lucide', 'image', 'emoji')),
  icon_value text not null default 'globe',
  accent_color text not null default '#4f46e5',

  -- 统一鉴权配置
  auth_mode text not null default 'none' check (auth_mode in ('same_domain_cookie', 'sso_ticket', 'webview_bridge', 'none')),
  allowed_origins text[] not null default '{}',
  sso_client_id text unique,
  sso_secret_hash text,

  -- 双端配置
  platforms text[] not null default '{web,android}',
  web_config jsonb not null default '{"open_mode":"new_tab"}'::jsonb,
  android_config jsonb not null default '{"show_toolbar":true,"pull_to_refresh":true,"enable_js_bridge":false,"custom_ua":null}'::jsonb,

  -- 状态与排序
  is_pinned boolean not null default false,
  is_enabled boolean not null default true,
  sort_order int not null default 0,
  last_accessed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, slug)
);

-- 4. 跨域名 SSO 一次性授权码表
create table public.sso_exchange_codes (
  code text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid not null references public.integrated_apps(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- 5. 活跃设备与会话记录表
create table public.user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('web', 'android')),
  device_name text not null,
  os_version text,
  ip_address text,
  last_active_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
```

---

## 6. 安全与非功能需求

1. **Token 存储安全**：
   - Web 端采用 `HttpOnly` + `Secure` Cookie（由 `@supabase/ssr` 管理），避免 XSS 直接窃取 Refresh Token。
   - Android 端使用 `Android Keystore` + `EncryptedSharedPreferences` 持久化刷新凭据，退出登录时同步清空 `CookieManager` 与 `WebStorage`。
2. **防 Token 泄露与越权**：
   - Android `JS Bridge` 必须基于当前 WebView 实际加载的 `origin` 做严格白名单比对；若页面跳转到非白名单外部域名，立即禁止返回任何认证 Token。
   - 跨域名 SSO 回调地址严格校验 `allowed_origins`，防止 Open Redirect 漏洞。
3. **性能指标**：
   - Web 端启动台首屏渲染（LCP）< 1.0s。
   - Android 冷启动至应用列表 < 1.2s，WebView 容器预热（提前初始化 WebView 实例池）以消除首次打开白屏卡顿。

---

## 7. UI/UX 设计规范（极简主流风格）

- **色彩系统**：
  - 浅色模式：画布 `#FAFAFA` / 卡片 `#FFFFFF` / 边框 `#E4E4E7` (Zinc-200) / 主文字 `#09090B` / 次文字 `#71717A` / 强调色 `#18181B`（高对比炭黑）与 `#4F46E5`（克制靛蓝）。
  - 深色模式：画布 `#09090B` / 卡片 `#111113` / 边框 `#27272A` / 主文字 `#FAFAFA` / 次文字 `#A1A1AA`。
- **排版与间距**：无衬线字体栈（`Inter` + `PingFang SC` / 系统默认），8px 网格间距，卡片统一 `12px` 圆角与 `1px` 细腻描边，摒弃厚重阴影与花哨渐变。
- **双端交互规范**：
  - Web 端强调效率：支持 `⌘K` 全局搜索、清晰左侧导航或极简顶栏、右侧抽屉/弹窗表单配置。
  - Android 端强调单手触控：底部 Tab 栏（48dp+ 触控热区）、圆角底部弹窗（Bottom Sheet）、WebView 顶部极简导航条。

---

## 8. 分阶段研发路线图

| 阶段 | 目标 | 核心交付物 |
| :--- | :--- | :--- |
| **Phase 0（当前）** | 需求确认与视觉定稿 | PRD 需求文档 + Web & Android 交互式 HTML 高保真原型 |
| **Phase 1 (MVP)** | 打通核心双端闭环 | Next.js + Supabase 基础工程、统一登录注册、应用 CRUD 配置、Web 启动台、Android 原生外壳 + 基础 WebView + 同域 Cookie 同步 |
| **Phase 2 (增强)** | 完善统一鉴权与原生体验 | 跨域名 SSO Ticket 网关、Android JS Bridge 白名单注入、2FA & 设备会话管理、生物识别锁 |
| **Phase 3 (扩展)** | 多人协作与可观测性 | 角色权限控制（RBAC）、子应用在线心跳检测、Android 多应用标签切换与离线缓存 |

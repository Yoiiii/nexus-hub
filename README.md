# NexusHub — Web & Android 统一应用门户框架

基于 **Next.js (App Router) + Supabase（同主域 Cookie 共享）** 构建的个人/小团队应用门户框架，配套 **Kotlin + Jetpack Compose + 原生 Android WebView** 外壳架构。

## 目录结构

```text
nexus-hub/
├── docs/
│   └── PRD.md                                  # 产品需求与架构设计文档
├── mockups/
│   └── index.html                              # 双端高保真可交互 HTML 原型
├── supabase/
│   └── migrations/
│       ├── 20261128_init_nexushub.sql          # Supabase 建表、RLS 与新用户触发器
│       └── 20261130_rbac_admin_permissions.sql # 管理员角色与按应用授权白名单 RLS 迁移
├── web/                                        # Next.js 15 + Supabase 工程
└── android/                                    # Kotlin + Jetpack Compose + 原生 WebView 工程
```

## 快速启动（Web 端）

### 1. 确保 Node.js 版本 >= 18.18（推荐 Node 20 LTS 或 22 LTS）
```bash
nvm install 22
nvm use 22
node -v
```

### 2. 初始化 Supabase 数据库
在你的 Supabase 项目 Dashboard -> **SQL Editor** 中，依次执行：
1. [20261128_init_nexushub.sql](./supabase/migrations/20261128_init_nexushub.sql)：创建基础表与触发器。
2. [20261130_rbac_admin_permissions.sql](./supabase/migrations/20261130_rbac_admin_permissions.sql)：开启管理员角色（RBAC）与应用级白名单权限控制（`app_permissions`）。
   - 首个注册用户自动成为 **超级管理员 (`owner`)**，后续注册用户默认为 **普通成员 (`member`)**。
   - 管理员（`owner` / `admin`）可在 Web 端「集成与分类」「成员与权限」以及 Android 端「管理」中管理应用、切换「全员可见 / 仅授权可见」并勾选授权成员；普通成员仅能看到并进入已获授权的应用。

### 3. 配置环境变量
```bash
cd web
cp .env.example .env.local
```
填入 `NEXT_PUBLIC_SUPABASE_URL` 与 `NEXT_PUBLIC_SUPABASE_ANON_KEY`：
- **本地开发**：`NEXT_PUBLIC_COOKIE_DOMAIN` 留空即可（未配置 Supabase 凭据时也会自动以**本地演示模式**运行，方便先看界面）。
- **生产部署（同主域免登）**：将 `NEXT_PUBLIC_COOKIE_DOMAIN` 设为你的主域名（例如 `.yourdomain.com`），确保主门户（如 `hub.yourdomain.com`）与所有子应用（如 `notes.yourdomain.com`、`ai.yourdomain.com`）接入同一个 Supabase 项目并使用 `@supabase/ssr` 同域 Cookie 配置。

### 4. 安装依赖并启动
```bash
cd web
npm install
npm run dev
```
访问 `http://localhost:3000`。

## Android 原生外壳（Kotlin + Jetpack Compose + WebView）

### 1. 用 Android Studio 打开 `android/` 目录
推荐使用 **Android Studio Ladybug (2024.2)+**（内置 JDK 17+ 与 Android SDK 35）。打开 `nexus-hub/android` 后，Android Studio 会自动创建 `local.properties` 并同步 Gradle 依赖。

### 2. 配置 Supabase 与门户地址
参考 [android/local.properties.example](./android/local.properties.example)，在 `android/local.properties` 末尾追加：
```properties
NEXUS_SUPABASE_URL=https://your-project-ref.supabase.co
NEXUS_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXUS_HUB_BASE_URL=http://10.0.2.2:3000
NEXUS_COOKIE_DOMAIN=.yourdomain.com
```
*(若暂未配置上述字段，App 启动后会自动进入**本地演示模式**，可直接体验界面与内置 WebView。)*

### 3. 同域免登与 JS Bridge 说明
- 登录成功后，`CookieSyncManager` 会自动按 `@supabase/ssr` 规范将 Session Cookie (`sb-<projectRef>-auth-token`) 写入 `android.webkit.CookieManager` 的 `.yourdomain.com` 作用域；
- 打开任意同主域子应用时，WebView 自动携带该 Cookie 实现免登；
- 开启 JS Bridge 的应用可通过 `window.NexusBridge.getAuthToken()` / `haptic()` / `close()` 调用原生能力（内置严格 Origin 域名白名单校验）。
- 后端拉取接口：`GET /api/mobile/bootstrap`（Header 携带 `Authorization: Bearer <supabase_access_token>`）。

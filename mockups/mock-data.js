// NexusHub 共享 Mock 数据与高质感图标配色系统（支持双端原型离线运行与 localStorage 同步）
(function (global) {
  const STORAGE_KEY = 'nexushub_mock_state_v2';

  const ICONS = {
    logo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    shieldCheck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    arrowUpRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    starFill: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    smartphone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>',
    monitor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    arrowLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>',
    chevronRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
    fingerprint: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12C2 6.5 6.5 2 12 2a10 10 0 0 1 8 4"/><path d="M5 19.5C5.5 18 6 15 6 12c0-.7.12-1.37.34-2"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M9 6.8a6 6 0 0 1 9 5.2c0 .47 0 1.17-.02 2"/></svg>',
    command: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
    checkCircle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
    bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    server: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="8" rx="2" ry="2"/><rect x="2" y="14" width="20" height="8" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>',
    code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
    github: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.08 11.08 0 0 1 5.78 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.66.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/></svg>'
  };

  // Satin luxury icon gradient presets (Apple / Linear / Raycast inspired)
  const ICON_GRADIENTS = {
    '#4f46e5': 'linear-gradient(145deg, #6366f1 0%, #4338ca 100%)',
    '#7c3aed': 'linear-gradient(145deg, #8b5cf6 0%, #6d28d9 100%)',
    '#0284c7': 'linear-gradient(145deg, #38bdf8 0%, #0369a1 100%)',
    '#059669': 'linear-gradient(145deg, #34d399 0%, #047857 100%)',
    '#0d9488': 'linear-gradient(145deg, #2dd4bf 0%, #0f766e 100%)',
    '#ea580c': 'linear-gradient(145deg, #fb923c 0%, #c2410c 100%)',
    '#e11d48': 'linear-gradient(145deg, #fb7185 0%, #be123c 100%)',
    '#3f3f46': 'linear-gradient(145deg, #52525b 0%, #27272a 100%)'
  };

  const AUTH_MODE_META = {
    same_domain_cookie: {
      label: '同域 Cookie 共享',
      short: '同域免登',
      desc: '自动共享 .nexushub.dev 域下的 Supabase Auth 会话，零跳转免登',
      color: '#6366f1'
    },
    webview_bridge: {
      label: '同域 Cookie + Bridge',
      short: 'Cookie + Bridge',
      desc: '同域免登并向 Android 原生 WebView 注入 window.NexusBridge 能力',
      color: '#10b981'
    },
    none: {
      label: '外部独立登录',
      short: '独立会话',
      desc: '外部第三方或局域网站点，仅提供统一入口与原生 WebView 容器',
      color: '#71717a'
    }
  };

  const CATEGORIES = ['全部', '效率工具', 'AI 工具', '数据看板', '运维监控', '个人工具'];

  const DEFAULT_STATE = {
    theme: 'light',
    rootDomain: '.nexushub.dev',
    user: {
      id: 'usr_9f82a1c4',
      displayName: 'Alex Chen',
      email: 'alex@nexushub.dev',
      role: 'Owner · 管理员',
      avatarInitials: 'AC',
      bio: '全栈开发者 · 个人应用矩阵维护者',
      twoFactorEnabled: true,
      biometricEnabled: true,
      webOpenMode: 'new_tab',
      linkedProviders: { github: true, google: false }
    },
    devices: [
      {
        id: 'dev_1',
        platform: 'web',
        name: 'Chrome 131 · Windows 11',
        location: '上海, CN',
        ip: '116.228.42.18',
        lastActive: '当前会话',
        current: true
      },
      {
        id: 'dev_2',
        platform: 'android',
        name: 'Pixel 9 Pro · Android 15 (原生壳)',
        location: '上海, CN',
        ip: '116.228.42.18',
        lastActive: '2 分钟前',
        current: false
      },
      {
        id: 'dev_3',
        platform: 'web',
        name: 'Arc Browser · macOS 15',
        location: '杭州, CN',
        ip: '121.40.91.104',
        lastActive: '昨天 22:15',
        current: false
      }
    ],
    apps: [
      {
        id: 'app_1',
        name: 'MemoFlow 知识库',
        slug: 'memoflow',
        description: '个人双链笔记、Markdown 文档与每日灵感归档',
        url: 'https://notes.nexushub.dev',
        category: '效率工具',
        icon: 'book',
        color: '#4f46e5',
        authMode: 'same_domain_cookie',
        platforms: ['web', 'android'],
        webOpenMode: 'new_tab',
        androidShowToolbar: true,
        androidPullRefresh: true,
        androidJsBridge: true,
        pinned: true,
        enabled: true,
        status: 'online',
        latency: '18ms',
        lastUsed: '10 分钟前',
        mockPreview: {
          subtitle: '3 篇草稿待整理 · 云端实时同步',
          metrics: [
            { label: '文档总数', value: '248', trend: '+14 本周' },
            { label: '双向链接', value: '1,024', trend: '98% 已索引' }
          ],
          bars: [42, 65, 50, 82, 74, 95, 68],
          items: [
            { title: 'Next.js + Supabase 同域 Cookie 鉴权实践', tag: '置顶', time: '10m 前' },
            { title: 'Android CookieManager 会话注入清单', tag: '技术', time: '2h 前' },
            { title: 'Q4 个人产品矩阵迭代路线图', tag: '规划', time: '昨天' }
          ]
        }
      },
      {
        id: 'app_2',
        name: 'Pulse AI 工作台',
        slug: 'pulse-ai',
        description: '多模型对话、Prompt 资产库与私有知识库问答',
        url: 'https://ai.nexushub.dev',
        category: 'AI 工具',
        icon: 'sparkles',
        color: '#7c3aed',
        authMode: 'webview_bridge',
        platforms: ['web', 'android'],
        webOpenMode: 'new_tab',
        androidShowToolbar: true,
        androidPullRefresh: false,
        androidJsBridge: true,
        pinned: true,
        enabled: true,
        status: 'online',
        latency: '24ms',
        lastUsed: '刚刚',
        mockPreview: {
          subtitle: '模型就绪 · 支持原生语音与震动反馈',
          metrics: [
            { label: '今日对话', value: '18', trend: '平均 1.2s' },
            { label: '知识库切片', value: '1.4k', trend: '已向量化' }
          ],
          bars: [55, 78, 90, 62, 85, 92, 88],
          items: [
            { title: '生成 Supabase RLS 行级安全策略 SQL', tag: '代码', time: '刚刚' },
            { title: '梳理 Jetpack Compose WebView 缓存策略', tag: 'Android', time: '1h 前' },
            { title: '优化高质感暗黑模式色彩对比度', tag: '设计', time: '昨天' }
          ]
        }
      },
      {
        id: 'app_3',
        name: 'FinTrack 财务看板',
        slug: 'fintrack',
        description: '多账户收支统计、订阅周期提醒与现金流趋势',
        url: 'https://fin.nexushub.dev',
        category: '数据看板',
        icon: 'chart',
        color: '#0284c7',
        authMode: 'same_domain_cookie',
        platforms: ['web', 'android'],
        webOpenMode: 'new_tab',
        androidShowToolbar: true,
        androidPullRefresh: true,
        androidJsBridge: false,
        pinned: true,
        enabled: true,
        status: 'online',
        latency: '21ms',
        lastUsed: '2 小时前',
        mockPreview: {
          subtitle: '11 月账单已自动归类 · 预算健康度 92%',
          metrics: [
            { label: '本月净结余', value: '¥18,420', trend: '+12.4%' },
            { label: '活跃订阅', value: '6 项', trend: '¥368 / 月' }
          ],
          bars: [38, 52, 48, 70, 64, 86, 91],
          items: [
            { title: 'Supabase Pro 订阅续费', tag: '$25.00', time: '11/25' },
            { title: 'Cloudflare 域名解析与 R2 存储', tag: '$1.80', time: '11/20' },
            { title: '日常消费与交通分类汇总', tag: '¥2,310', time: '本月' }
          ]
        }
      },
      {
        id: 'app_4',
        name: 'CloudOps 运维监控',
        slug: 'cloudops',
        description: '边缘节点探针、容器健康巡检与实时告警中心',
        url: 'https://ops.nexushub.dev',
        category: '运维监控',
        icon: 'activity',
        color: '#059669',
        authMode: 'webview_bridge',
        platforms: ['web', 'android'],
        webOpenMode: 'new_tab',
        androidShowToolbar: true,
        androidPullRefresh: true,
        androidJsBridge: true,
        pinned: true,
        enabled: true,
        status: 'online',
        latency: '11ms',
        lastUsed: '5 小时前',
        mockPreview: {
          subtitle: '全部 4 个节点健康 · 平均负载 0.34',
          metrics: [
            { label: '在线节点', value: '4 / 4', trend: '0 告警' },
            { label: '30天可用率', value: '99.98%', trend: 'SLA 达标' }
          ],
          bars: [30, 34, 28, 40, 36, 32, 35],
          items: [
            { title: 'sg-edge-01 · CPU 14% · RAM 42%', tag: 'Healthy', time: '实时' },
            { title: 'hk-api-02 · CPU 21% · RAM 58%', tag: 'Healthy', time: '实时' },
            { title: 'db-replica-01 · 复制延迟 8ms', tag: 'Healthy', time: '实时' }
          ]
        }
      },
      {
        id: 'app_5',
        name: 'HabitLoop 习惯追踪',
        slug: 'habitloop',
        description: '每日微习惯打卡、专注计时器与年度热力图',
        url: 'https://habit.nexushub.dev',
        category: '个人工具',
        icon: 'checkCircle',
        color: '#ea580c',
        authMode: 'same_domain_cookie',
        platforms: ['web', 'android'],
        webOpenMode: 'new_tab',
        androidShowToolbar: false,
        androidPullRefresh: true,
        androidJsBridge: true,
        pinned: false,
        enabled: true,
        status: 'online',
        latency: '19ms',
        lastUsed: '今天 08:30',
        mockPreview: {
          subtitle: '今日已完成 3 / 5 项 · 连续打卡 21 天',
          metrics: [
            { label: '今日进度', value: '60%', trend: '还差 2 项' },
            { label: '当前连击', value: '21 天', trend: '历史最佳' }
          ],
          bars: [80, 100, 80, 100, 100, 80, 60],
          items: [
            { title: '晨间技术阅读 30 分钟', tag: '已完成', time: '07:45' },
            { title: '户外慢跑 5 公里', tag: '已完成', time: '08:20' },
            { title: '睡前复盘与英文播客', tag: '待完成', time: '22:00' }
          ]
        }
      },
      {
        id: 'app_6',
        name: 'ReadLater 稍后阅读',
        slug: 'readlater',
        description: '剪藏深度长文、去噪排版阅读与高亮批注同步',
        url: 'https://read.nexushub.dev',
        category: '效率工具',
        icon: 'bookmark',
        color: '#0d9488',
        authMode: 'same_domain_cookie',
        platforms: ['web', 'android'],
        webOpenMode: 'new_tab',
        androidShowToolbar: true,
        androidPullRefresh: true,
        androidJsBridge: false,
        pinned: false,
        enabled: true,
        status: 'online',
        latency: '26ms',
        lastUsed: '昨天',
        mockPreview: {
          subtitle: '待读队列 12 篇 · 已沉淀 84 条高亮',
          metrics: [
            { label: '未读文章', value: '12', trend: '约 54 分钟' },
            { label: '本周归档', value: '9 篇', trend: '+3' }
          ],
          bars: [45, 60, 40, 75, 55, 80, 70],
          items: [
            { title: 'Crafting High-Trust Minimalist Interfaces', tag: '设计', time: '6 min' },
            { title: 'Android WebView Cookie Sync & Security', tag: 'Android', time: '9 min' },
            { title: 'Supabase SSR Subdomain Session Sharing', tag: '架构', time: '5 min' }
          ]
        }
      },
      {
        id: 'app_7',
        name: 'HomeLab NAS 面板',
        slug: 'homelab-nas',
        description: '家庭私有云文件库、自动相册备份与容器编排',
        url: 'https://nas.home.internal',
        category: '运维监控',
        icon: 'server',
        color: '#3f3f46',
        authMode: 'none',
        platforms: ['web', 'android'],
        webOpenMode: 'new_tab',
        androidShowToolbar: true,
        androidPullRefresh: true,
        androidJsBridge: false,
        pinned: false,
        enabled: true,
        status: 'online',
        latency: '2ms',
        lastUsed: '3 天前',
        mockPreview: {
          subtitle: '存储池健康 · 已用 3.2 TB / 8.0 TB',
          metrics: [
            { label: '存储占用', value: '40%', trend: 'RAID-Z1' },
            { label: '局域网延迟', value: '2 ms', trend: '2.5GbE' }
          ],
          bars: [36, 37, 38, 38, 39, 40, 40],
          items: [
            { title: 'Android 相册增量加密备份', tag: '已完成', time: '03:00' },
            { title: 'Docker Compose 服务栈 (11 运行中)', tag: '正常', time: '在线' }
          ]
        }
      }
    ]
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return clone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        ...clone(DEFAULT_STATE),
        ...parsed,
        user: { ...clone(DEFAULT_STATE.user), ...(parsed.user || {}) }
      };
    } catch (e) {
      return clone(DEFAULT_STATE);
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function resetState() {
    const fresh = clone(DEFAULT_STATE);
    saveState(fresh);
    return fresh;
  }

  function getHost(url) {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  }

  function getIconGradient(color) {
    return ICON_GRADIENTS[color] || `linear-gradient(145deg, ${color} 0%, ${color}dd 100%)`;
  }

  global.NexusMock = {
    ICONS,
    ICON_GRADIENTS,
    AUTH_MODE_META,
    CATEGORIES,
    APP_ICON_KEYS: ['book', 'sparkles', 'chart', 'activity', 'checkCircle', 'bookmark', 'server', 'code', 'globe'],
    ACCENT_COLORS: ['#4f46e5', '#7c3aed', '#0284c7', '#059669', '#0d9488', '#ea580c', '#e11d48', '#3f3f46'],
    loadState,
    saveState,
    resetState,
    getHost,
    getIconGradient
  };
})(window);

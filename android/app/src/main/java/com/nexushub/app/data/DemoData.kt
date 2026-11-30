package com.nexushub.app.data

object DemoData {
    val demoGrantedRestrictedAppIds = setOf("app-2")

    val bootstrap = BootstrapResponse(
        isDemoMode = true,
        cookieDomain = ".nexushub.dev",
        profile = UserProfile(
            id = "demo-user-001",
            email = "alex@nexushub.dev",
            displayName = "Alex Chen",
            bio = "全栈开发者 · 个人应用矩阵维护者",
            role = "owner"
        ),
        categories = listOf(
            AppCategory(id = "cat-1", name = "效率工具", slug = "productivity", sortOrder = 10),
            AppCategory(id = "cat-2", name = "AI 工具", slug = "ai", sortOrder = 20),
            AppCategory(id = "cat-3", name = "数据看板", slug = "analytics", sortOrder = 30),
            AppCategory(id = "cat-4", name = "运维监控", slug = "ops", sortOrder = 40),
            AppCategory(id = "cat-5", name = "个人工具", slug = "personal", sortOrder = 50)
        ),
        apps = listOf(
            IntegratedApp(
                id = "app-1",
                categoryId = "cat-1",
                name = "MemoFlow 知识库",
                slug = "memoflow",
                description = "个人双链笔记、Markdown 文档与每日灵感归档",
                url = "https://notes.nexushub.dev",
                icon = "book",
                accentColor = "#4f46e5",
                authMode = "same_domain_cookie",
                accessScope = "all",
                androidConfig = AndroidAppConfig(showToolbar = true, pullToRefresh = true, enableJsBridge = true),
                isPinned = true,
                sortOrder = 10
            ),
            IntegratedApp(
                id = "app-2",
                categoryId = "cat-2",
                name = "Pulse AI 工作台",
                slug = "pulse-ai",
                description = "多模型对话、Prompt 资产库与私有知识库问答",
                url = "https://ai.nexushub.dev",
                icon = "sparkles",
                accentColor = "#7c3aed",
                authMode = "webview_bridge",
                accessScope = "restricted",
                androidConfig = AndroidAppConfig(showToolbar = true, pullToRefresh = false, enableJsBridge = true),
                isPinned = true,
                sortOrder = 20
            ),
            IntegratedApp(
                id = "app-3",
                categoryId = "cat-3",
                name = "FinTrack 财务看板",
                slug = "fintrack",
                description = "多账户收支统计、订阅周期提醒与现金流趋势",
                url = "https://fin.nexushub.dev",
                icon = "chart",
                accentColor = "#0284c7",
                authMode = "same_domain_cookie",
                accessScope = "restricted",
                androidConfig = AndroidAppConfig(showToolbar = true, pullToRefresh = true, enableJsBridge = false),
                isPinned = true,
                sortOrder = 30
            ),
            IntegratedApp(
                id = "app-4",
                categoryId = "cat-4",
                name = "CloudOps 运维监控",
                slug = "cloudops",
                description = "边缘节点探针、容器健康巡检与实时告警中心",
                url = "https://ops.nexushub.dev",
                icon = "activity",
                accentColor = "#059669",
                authMode = "webview_bridge",
                accessScope = "restricted",
                androidConfig = AndroidAppConfig(showToolbar = true, pullToRefresh = true, enableJsBridge = true),
                isPinned = true,
                sortOrder = 40
            ),
            IntegratedApp(
                id = "app-5",
                categoryId = "cat-5",
                name = "HabitLoop 习惯追踪",
                slug = "habitloop",
                description = "每日微习惯打卡、专注计时器与年度热力图",
                url = "https://habit.nexushub.dev",
                icon = "checkCircle",
                accentColor = "#ea580c",
                authMode = "same_domain_cookie",
                accessScope = "all",
                androidConfig = AndroidAppConfig(showToolbar = false, pullToRefresh = true, enableJsBridge = true),
                isPinned = false,
                sortOrder = 50
            ),
            IntegratedApp(
                id = "app-6",
                categoryId = "cat-1",
                name = "ReadLater 稍后阅读",
                slug = "readlater",
                description = "剪藏深度长文、去噪排版阅读与高亮批注同步",
                url = "https://read.nexushub.dev",
                icon = "bookmark",
                accentColor = "#0d9488",
                authMode = "same_domain_cookie",
                accessScope = "all",
                androidConfig = AndroidAppConfig(showToolbar = true, pullToRefresh = true, enableJsBridge = false),
                isPinned = false,
                sortOrder = 60
            ),
            IntegratedApp(
                id = "app-7",
                categoryId = "cat-4",
                name = "HomeLab NAS 面板",
                slug = "homelab-nas",
                description = "家庭私有云文件库、自动相册备份与容器编排",
                url = "https://nas.home.internal",
                icon = "server",
                accentColor = "#3f3f46",
                authMode = "none",
                accessScope = "restricted",
                androidConfig = AndroidAppConfig(showToolbar = true, pullToRefresh = true, enableJsBridge = false),
                isPinned = false,
                sortOrder = 70
            )
        )
    )
}

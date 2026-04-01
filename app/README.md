# Tracel · 智能旅游助手

React + TypeScript + Vite + Tailwind CSS + Zustand + Leaflet

## 快速开始

### 环境要求

- **Node.js** >= 18.0（推荐 20+）
- **npm** >= 9.0（随 Node.js 安装）

### 安装与运行

```bash
# 1. 进入项目目录
cd app

# 2. 安装依赖
npm install

# 3. 启动开发服务器
npm run dev
```

启动后浏览器访问 `http://localhost:5173` 即可。

### 构建生产版本

```bash
npm run build
```

构建产物输出到 `dist/` 目录，可部署到任意静态服务器。

### 其他命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动开发服务器（热更新） |
| `npm run build` | TypeScript 类型检查 + 生产构建 |
| `npm run preview` | 本地预览生产构建 |
| `npm run lint` | ESLint 代码检查 |

## 项目结构

```
app/
├── src/
│   ├── components/    # 通用组件
│   │   ├── common/    # UI 基础组件
│   │   └── layout/    # 布局组件
│   ├── data/          # 模拟数据（mockData.ts）
│   ├── pages/         # 页面组件
│   │   └── admin/     # 管理后台页面
│   ├── services/      # 路由规划等服务
│   ├── store/         # Zustand 全局状态管理
│   ├── types/         # TypeScript 类型定义
│   └── utils/         # 工具函数（算法、压缩、推荐等）
├── index.html
├── vite.config.ts
├── tailwind.config.js
└── package.json
```

## 技术栈

- **前端框架**: React 19 + TypeScript
- **构建工具**: Vite 8
- **样式方案**: Tailwind CSS 3.4（液态玻璃 + 极简清新风格）
- **状态管理**: Zustand（persist 持久化到 localStorage）
- **地图引擎**: Leaflet + OpenStreetMap（免费开源）
- **路由**: react-router-dom v7
- **核心算法**: Dijkstra / A* / TSP / 堆排序 / TF-IDF / 协同过滤

## 默认账号

| 角色 | 用户名 | 密码 |
|------|--------|------|
| 管理员 | admin | admin123 |
| 普通用户 | user | user123 |

## 注意事项

- 本项目为纯前端应用，所有数据存储在浏览器 localStorage 中
- 地图使用 OpenStreetMap + 高德地图瓦片，需要网络连接
- 图片资源来自 Unsplash CDN，需要网络连接
- 首次加载时字体（Inter）从 Google Fonts 加载

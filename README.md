# Markdown Reader

一个现代化的 Markdown 阅读器，基于 Electron + TypeScript 开发。

## 功能特性

- ✨ 实时预览 Markdown 渲染效果
- 🎨 代码语法高亮
- 📱 响应式设计
- 🌙 支持暗色主题（开发中）
- 📂 文件拖放支持
- ⌨️ 快捷键操作

## 技术栈

- **Electron** - 跨平台桌面应用框架
- **TypeScript** - 类型安全的 JavaScript
- **Markdown-it** - Markdown 解析器
- **Highlight.js** - 代码语法高亮

## 安装与运行

### 前置要求

- Node.js 16.x 或更高版本
- npm 或 yarn

### 安装依赖

\`\`\`bash
npm install
\`\`\`

### 运行应用

\`\`\`bash
npm start
\`\`\`

### 开发模式

\`\`\`bash
npm run dev
\`\`\`

## 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Cmd/Ctrl + O` | 打开文件 |
| `Cmd/Ctrl + R` | 重新加载 |
| `Cmd/Ctrl + Shift + I` | 开发者工具 |

## 项目结构

\`\`\`
MarkDownReader/
├── src/              # 源代码目录
│   ├── main.ts       # 主进程
│   └── renderer.ts   # 渲染进程
├── assets/           # 静态资源
│   ├── index.html    # 主页面
│   └── styles.css    # 样式文件
├── dist/             # 编译输出目录
├── package.json      # 项目配置
├── tsconfig.json     # TypeScript 配置
└── README.md         # 项目说明
\`\`\`

## 开发计划

- [x] 基础 Markdown 渲染
- [x] 文件打开功能
- [x] 代码语法高亮
- [ ] 文件树管理
- [ ] 暗色主题
- [ ] Markdown 编辑功能
- [ ] 实时预览
- [ ] 导出功能（PDF、HTML）

## 许可证

MIT

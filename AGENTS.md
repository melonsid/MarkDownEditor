# Repository Guidelines
仓库指南

## Project Structure & Module Organization
## 项目结构与模块组织

This is a general-purpose development workspace. Projects should follow standard conventions:
这是一个通用开发工作空间。项目应遵循标准约定：

- Source code: Root directory or `src/` folder> 
- 源代码：根目录或 `src/` 文件夹
- Tests: `tests/` or `test/` directory
- 测试：`tests/` 或 `test/` 目录
- Documentation: `docs/` folder or root-level markdown files
- 文档：`docs/` 文件夹或根目录的 markdown 文件
- Configuration: Root directory (e.g., `package.json`, `requirements.txt`, `Makefile`)
- 配置：根目录（如 `package.json`、`requirements.txt`、`Makefile`）

## Build, Test, and Development Commands
## 构建、测试和开发命令

Commands vary by project type:
命令因项目类型而异：

**Python Projects:**
**Python 项目：**
- Install dependencies: `pip install -r requirements.txt`
- 安装依赖：`pip install -r requirements.txt`
- Run tests: `pytest` or `python -m unittest`
- 运行测试：`pytest` 或 `python -m unittest`
- Format code: `black .` or `autopep8 .`
- 格式化代码：`black .` 或 `autopep8 .`

**Node.js Projects:**
**Node.js 项目：**
- Install dependencies: `npm install`
- 安装依赖：`npm install`
- Run tests: `npm test`
- 运行测试：`npm test`
- Build: `npm run build`
- 构建：`npm run build`
- Format: `npm run format`
- 格式化：`npm run format`

**General:**
**通用：**
- Check for build files: `Makefile`, `package.json`, `setup.py`, `pyproject.toml`
- 检查构建文件：`Makefile`、`package.json`、`setup.py`、`pyproject.toml`

## Coding Style & Naming Conventions
## 编码风格与命名约定

**Python:**
**Python：**
- Follow PEP 8 guidelines
- 遵循 PEP 8 指南
- Use 4 spaces for indentation
- 使用 4 个空格缩进
- Naming: `snake_case` for functions/variables, `PascalCase` for classes
- 命名：函数/变量使用 `snake_case`，类使用 `PascalCase`
- Use meaningful variable names
- 使用有意义的变量名

**JavaScript/TypeScript:**
**JavaScript/TypeScript：**
- Use 2 spaces for indentation
- 使用 2 个空格缩进
- Naming: `camelCase` for functions/variables, `PascalCase` for classes
- 命名：函数/变量使用 `camelCase`，类使用 `PascalCase`
- Use `const` and `let` instead of `var`
- 使用 `const` 和 `let` 代替 `var`

**General:**
**通用：**
- Keep functions small and focused
- 保持函数小而专注
- Add docstrings/comments for complex logic
- 为复杂逻辑添加文档字符串/注释
- Remove unused code and imports
- 删除未使用的代码和导入

## Testing Guidelines
## 测试指南

- Write tests for new features and bug fixes
- 为新功能和错误修复编写测试
- Place tests in dedicated `tests/` directory
- 将测试放在专用的 `tests/` 目录中
- Test file naming: `test_*.py` (Python) or `*.test.js` (JavaScript)
- 测试文件命名：`test_*.py`（Python）或 `*.test.js`（JavaScript）
- Aim for reasonable test coverage (focus on critical paths)
- 追求合理的测试覆盖率（关注关键路径）
- Use descriptive test names that explain what is being tested
- 使用描述性的测试名称来说明正在测试的内容

## Commit & Pull Request Guidelines
## 提交与拉取请求指南

**Commit Messages:**
**提交消息：**
- Use clear, descriptive commit messages
- 使用清晰、描述性的提交消息
- Format: `type: brief description`
- 格式：`type: 简短描述`
- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`
- 类型：`feat`、`fix`、`docs`、`style`、`refactor`、`test`、`chore`
- Example: `feat: add user authentication module`
- 示例：`feat: 添加用户认证模块`

**Pull Requests:**
**拉取请求：**
- Provide clear description of changes
- 提供清晰的变更描述
- Reference related issues: `Closes #123` or `Fixes #456`
- 引用相关问题：`Closes #123` 或 `Fixes #456`
- Include screenshots for UI changes
- 为 UI 变更包含截图
- Ensure tests pass before submitting
- 提交前确保测试通过
- Request review from relevant team members
- 请求相关团队成员审查

## Agent-Specific Instructions
## 代理特定指令

When working in this workspace:
在此工作空间工作时：

- Read and follow any project-specific AGENTS.md files in subdirectories
- 阅读并遵循子目录中任何项目特定的 AGENTS.md 文件
- Check for existing code patterns before implementing new features
- 在实现新功能前检查现有代码模式
- Use appropriate language-specific tools and conventions
- 使用适当的语言特定工具和约定
- Run available tests to verify changes
- 运行可用的测试以验证更改
- Keep changes minimal and focused on the task at hand
- 保持更改最小化并专注于手头的任务

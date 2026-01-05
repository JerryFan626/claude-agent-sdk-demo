# Claude Agent SDK - Skills 深度学习指南

欢迎来到 Skills 学习之旅！本指南将带你从零开始，逐步深入理解 Claude Agent SDK 中的 Skills 功能。

## 📚 目录

- [什么是 Skills?](#什么是-skills)
- [为什么使用 Skills?](#为什么使用-skills)
- [Skills 的核心概念](#skills-的核心概念)
- [学习路径](#学习路径)
- [如何运行示例](#如何运行示例)
- [常见问题](#常见问题)
- [进阶主题](#进阶主题)

## 什么是 Skills?

Skills 是 Claude Agent SDK 中的一个强大功能，允许你为 Claude 添加专门的领域知识和能力。可以把 Skills 想象成：

- 📦 **专业技能包**：为 Claude 提供特定领域的专业知识
- 🎯 **自动触发**：Claude 根据用户请求自动决定何时使用
- 📝 **指令模板**：预定义的工作流程和最佳实践
- 🔌 **可扩展**：轻松添加新功能而不修改核心代码

### 类比理解

你可以把 Skills 想象成给 Claude 安装的"应用程序"：

```
Claude (基础能力)
    ├── Skill: 数学计算器    → 处理所有数学相关请求
    ├── Skill: 文件处理器    → 处理文件分析和转换
    ├── Skill: 代码审查      → 提供代码质量检查
    └── Skill: 文档生成器    → 自动生成文档
```

## 为什么使用 Skills?

### 传统方式 vs Skills 方式

**传统方式（无 Skills）**：
```typescript
// 每次都要在 prompt 中详细说明如何处理
const prompt = `
请分析这个文件，需要：
1. 统计行数和字数
2. 查找所有错误信息
3. 提取邮箱地址
4. 生成报告
记住要处理各种边缘情况...
`;
```

**使用 Skills**：
```typescript
// Skills 已经包含了所有处理逻辑
const prompt = "分析 data.txt 文件";
// Claude 自动使用 File Processor Skill
```

### 优势

1. **一致性**：每次处理都遵循相同的高质量标准
2. **可维护性**：更新一个 skill 文件，所有使用都会受益
3. **可复用性**：一次编写，到处使用
4. **专业性**：为不同领域定制专业的处理逻辑
5. **模块化**：功能清晰分离，易于管理

## Skills 的核心概念

### 1. 目录结构

```
your-project/
├── .claude/
│   └── skills/                    # Skills 存储目录
│       ├── 01-hello-skill/        # 一个 skill
│       │   └── SKILL.md           # Skill 定义文件（必需）
│       ├── 02-calculator-skill/
│       │   └── SKILL.md
│       └── 03-file-processor-skill/
│           ├── SKILL.md           # 主文件
│           ├── supported-formats.md  # 辅助资源
│           └── advanced-examples.md  # 辅助资源
```

### 2. SKILL.md 结构

```markdown
---
description: 这是最重要的部分！Claude 根据这个决定何时使用这个 skill
---

# Skill 标题

详细的说明、指令、示例等...
```

### 3. SDK 配置

```typescript
import { query, ClaudeAgentOptions } from '@anthropic-ai/claude-agent-sdk';

const options: ClaudeAgentOptions = {
  // 🔑 关键配置 1：加载 skills
  settingSources: ['user', 'project'],

  // 🔑 关键配置 2：允许使用 Skill 工具
  allowedTools: ['Skill', 'Read', 'Write', ...],

  // 可选：选择合适的模型
  model: 'haiku', // 或 'sonnet', 'opus'
};

// 使用配置
for await (const message of query('你的提示', options)) {
  // 处理消息
}
```

### 4. Skill 触发流程

```
用户请求 → Claude 分析请求 → 匹配 description
                ↓
            触发对应 Skill
                ↓
        读取 SKILL.md 内容
                ↓
        按照指令执行任务
                ↓
            返回结果
```

## 学习路径

我们设计了三个由简到难的示例，帮助你逐步掌握 Skills：

### 📖 Level 1: Hello Skill（最简单）

**文件位置**：
- Skill 定义：`.claude/skills/01-hello-skill/SKILL.md`
- 运行脚本：`learn-v1/skills/01-hello-skill-demo.ts`

**学习目标**：
- ✅ 理解 Skill 的基本结构
- ✅ 学会配置 SDK 加载 skills
- ✅ 观察 Skill 的自动触发机制
- ✅ 理解 description 的作用

**关键概念**：
```yaml
---
description: Greet the user when they say hello
---
```
- `description` 是 Claude 判断是否使用 skill 的唯一依据
- 要清晰、具体、包含关键词
- 使用英文通常效果更好

**运行**：
```bash
npx tsx learn-v1/skills/01-hello-skill-demo.ts
```

### 📊 Level 2: Calculator Skill（中等难度）

**文件位置**：
- Skill 定义：`.claude/skills/02-calculator-skill/SKILL.md`
- 运行脚本：`learn-v1/skills/02-calculator-skill-demo.ts`

**学习目标**：
- ✅ 学习如何设计多功能 Skill
- ✅ 理解如何编写清晰的 description
- ✅ 观察 Skill 如何处理不同类型的请求
- ✅ 学习结构化的指令编写

**关键概念**：
```yaml
---
description: Perform mathematical calculations including arithmetic,
percentages, and algebra. Use when user asks to calculate, compute,
or solve math problems.
---
```
- 使用多个关键词提高匹配精度
- 列举支持的功能类型
- 使用动词描述操作

**运行**：
```bash
npx tsx learn-v1/skills/02-calculator-skill-demo.ts
```

### 🗂️ Level 3: File Processor Skill（高级）

**文件位置**：
- Skill 定义：`.claude/skills/03-file-processor-skill/SKILL.md`
- 辅助资源：`.claude/skills/03-file-processor-skill/supported-formats.md`
- 辅助资源：`.claude/skills/03-file-processor-skill/advanced-examples.md`
- 运行脚本：`learn-v1/skills/03-file-processor-skill-demo.ts`

**学习目标**：
- ✅ 掌握复杂 Skill 的结构设计
- ✅ 学习使用辅助资源文件
- ✅ 理解多工具组合使用
- ✅ 学习错误处理和性能优化

**关键概念**：
```markdown
.claude/skills/03-file-processor-skill/
├── SKILL.md                    # 主指令文件
├── supported-formats.md        # 支持的格式说明
└── advanced-examples.md        # 高级用例
```
- Claude 可以读取 skill 目录中的所有文件
- 使用辅助文件组织复杂信息
- 详细的处理流程和错误处理

**运行**：
```bash
npx tsx learn-v1/skills/03-file-processor-skill-demo.ts
```

## 如何运行示例

### 前提条件

1. **安装依赖**：
```bash
npm install
# 或
pnpm install
```

2. **配置 API Key**：
在项目根目录创建 `.env` 文件：
```env
ANTHROPIC_API_KEY=your_api_key_here
```

### 运行单个示例

```bash
# Level 1: 最简单的示例
npx tsx learn-v1/skills/01-hello-skill-demo.ts

# Level 2: 中等难度
npx tsx learn-v1/skills/02-calculator-skill-demo.ts

# Level 3: 高级示例
npx tsx learn-v1/skills/03-file-processor-skill-demo.ts
```

### 按顺序运行所有示例

```bash
# 推荐：按顺序学习
npx tsx learn-v1/skills/01-hello-skill-demo.ts && \
npx tsx learn-v1/skills/02-calculator-skill-demo.ts && \
npx tsx learn-v1/skills/03-file-processor-skill-demo.ts
```

## 常见问题

### Q1: Skill 没有被触发？

**可能原因**：
1. ❌ `settingSources` 没有包含 `'project'`
2. ❌ `allowedTools` 没有包含 `'Skill'`
3. ❌ `description` 与用户请求不匹配
4. ❌ SKILL.md 的 YAML frontmatter 格式错误

**解决方案**：
```typescript
// ✅ 正确配置
const options: ClaudeAgentOptions = {
  settingSources: ['user', 'project'],  // 必须包含
  allowedTools: ['Skill', ...],          // 必须包含
};
```

### Q2: 如何知道 Skill 是否被触发？

监听 `tool_use` 消息：
```typescript
for await (const message of query(prompt, options)) {
  if (message.type === 'tool_use' && message.tool === 'Skill') {
    console.log(`Skill 被触发: ${message.skill}`);
  }
}
```

### Q3: 如何编写好的 description？

**好的 description**：
```yaml
---
description: Process and analyze text files including counting lines,
finding patterns, and extracting data. Use for file analysis and
text processing tasks.
---
```
- ✅ 具体、详细
- ✅ 包含多个相关关键词
- ✅ 使用动词描述功能
- ✅ 列举主要使用场景

**不好的 description**：
```yaml
---
description: A skill
---
```
- ❌ 太模糊
- ❌ 缺少关键词
- ❌ 没有说明用途

### Q4: Skill 可以使用哪些工具？

Skill 可以使用你在 `allowedTools` 中配置的任何工具：
```typescript
const options: ClaudeAgentOptions = {
  allowedTools: [
    'Skill',    // 必须，用于调用 skills
    'Read',     // 读取文件
    'Write',    // 写入文件
    'Grep',     // 搜索内容
    'Glob',     // 查找文件
    'Bash',     // 执行命令
    'Edit',     // 编辑文件
    // ... 等等
  ],
};
```

### Q5: 项目 Skills vs 用户 Skills 的区别？

| 特性 | 项目 Skills | 用户 Skills |
|-----|-----------|------------|
| 位置 | `.claude/skills/` | `~/.claude/skills/` |
| 范围 | 仅当前项目 | 所有项目 |
| 版本控制 | ✅ 建议提交到 Git | ❌ 通常不提交 |
| 用途 | 项目特定功能 | 通用工具 |

### Q6: 如何选择合适的模型？

| 模型 | 适用场景 | 优点 | 缺点 |
|-----|---------|------|------|
| haiku | 简单任务（如打招呼） | 快速、便宜 | 能力有限 |
| sonnet | 中等复杂度任务 | 平衡性能和成本 | 比 haiku 贵 |
| opus | 复杂、关键任务 | 最强大、最准确 | 最昂贵 |

## 进阶主题

### 1. 使用辅助资源文件

在 skill 目录中添加更多文件：
```
my-skill/
├── SKILL.md              # 主文件
├── examples.md           # 示例
├── reference.md          # 参考资料
└── troubleshooting.md    # 故障排查
```

Claude 可以读取并参考这些文件。

### 2. Skill 的作用域控制

只允许 skill 使用特定工具：
```typescript
const options: ClaudeAgentOptions = {
  settingSources: ['user', 'project'],
  allowedTools: ['Skill', 'Read', 'Grep'],  // 只读操作
  // Skill 不能使用 Write、Edit 等修改操作
};
```

### 3. 组合多个 Skills

多个 skills 可以共存：
```
.claude/skills/
├── calculator/
├── file-processor/
├── code-reviewer/
└── documentation-generator/
```

Claude 会根据请求自动选择最合适的 skill。

### 4. 动态 Skill 加载

```typescript
// 只加载项目 skills
const projectOptions: ClaudeAgentOptions = {
  settingSources: ['project'],
};

// 只加载用户 skills
const userOptions: ClaudeAgentOptions = {
  settingSources: ['user'],
};

// 加载所有 skills
const allOptions: ClaudeAgentOptions = {
  settingSources: ['user', 'project'],
};
```

### 5. 调试 Skills

添加详细日志：
```typescript
for await (const message of query(prompt, options)) {
  console.log('Message type:', message.type);

  if (message.type === 'tool_use') {
    console.log('Tool:', message.tool);
    console.log('Input:', message.input);
  }

  if (message.type === 'tool_result') {
    console.log('Output:', message.output);
  }
}
```

## 下一步

完成这三个示例后，你可以：

1. **创建自己的 Skill**：
   - 在 `.claude/skills/` 中创建新目录
   - 编写 SKILL.md
   - 测试和迭代

2. **浏览真实示例**：
   - [Claude Skills Cookbook](https://github.com/anthropics/claude-cookbooks/tree/main/skills)
   - [Agent Skills 最佳实践](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)

3. **集成到你的项目**：
   - 识别可以用 skills 改进的场景
   - 设计和实现自定义 skills
   - 持续优化和改进

## 参考资源

- 📖 [Agent SDK Skills 文档](https://platform.claude.com/docs/en/agent-sdk/skills)
- 📖 [Agent Skills 创建指南](https://code.claude.com/docs/en/skills)
- 📖 [Agent Skills 最佳实践](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- 🧑‍🍳 [Skills Cookbook](https://github.com/anthropics/claude-cookbooks/tree/main/skills)

---

**祝学习愉快！** 🎉

如果有任何问题或建议，欢迎提 issue 或 PR。

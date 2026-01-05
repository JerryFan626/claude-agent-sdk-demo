# Claude Agent SDK - 核心概念对比指南

> 详细解释 Custom Tools、Sub-agents 和 Skills 的区别与使用场景

## 目录

- [[#核心概念定义]]
- [[#详细对比表格]]
- [[#Tools vs Skills 深度对比]]
- [[#使用场景决策树]]
- [[#实战示例]]

---

## 核心概念定义

### 1. Custom Tools（自定义工具）

> [!info] 定义
> 通过 MCP（Model Context Protocol）服务器暴露的单个函数调用，用于扩展 Claude 的外部能力。

**核心特点：**
- 粒度：单个操作
- 实现：代码中定义
- 触发：Claude 自动判断并调用
- 作用：调用外部 API、执行计算、访问外部系统

**TypeScript 示例：**

```typescript
import { tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

const customServer = createSdkMcpServer({
  name: "my-tools",
  version: "1.0.0",
  tools: [
    tool(
      "get_weather",
      "获取指定坐标的当前温度",
      {
        latitude: z.number().describe("纬度"),
        longitude: z.number().describe("经度")
      },
      async (args) => {
        const response = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${args.latitude}&longitude=${args.longitude}&current=temperature_2m`
        );
        const data = await response.json();
        return {
          content: [{
            type: "text",
            text: `当前温度: ${data.current.temperature_2m}°C`
          }]
        };
      }
    )
  ]
});

// 在 query 中使用
for await (const message of query({
  prompt: "旧金山现在天气怎么样？",
  options: {
    mcpServers: {
      "my-tools": customServer
    },
    allowedTools: ["mcp__my-tools__get_weather"],
    maxTurns: 3
  }
})) {
  console.log(message);
}
```

**Python 示例：**

```python
from claude_agent_sdk import tool, create_sdk_mcp_server
import aiohttp

@tool("get_weather", "获取指定坐标的当前温度",
      {"latitude": float, "longitude": float})
async def get_weather(args: dict) -> dict:
    async with aiohttp.ClientSession() as session:
        async with session.get(
            f"https://api.open-meteo.com/v1/forecast?latitude={args['latitude']}&longitude={args['longitude']}&current=temperature_2m"
        ) as response:
            data = await response.json()
    return {
        "content": [{
            "type": "text",
            "text": f"当前温度: {data['current']['temperature_2m']}°C"
        }]
    }

custom_server = create_sdk_mcp_server(
    name="my-tools",
    version="1.0.0",
    tools=[get_weather]
)
```

---

### 2. Sub-agents（子 Agent）

> [!info] 定义
> 独立的 Agent 实例，由主 Agent 创建和管理，拥有独立的系统提示、工具权限和模型配置。

**核心特点：**
- 粒度：完整 Agent 实例
- 实现：代码中定义或 `.claude/agents/` 目录
- 触发：通过 Task 工具调用（自动或手动）
- 作用：任务分解、并行处理、上下文隔离

**TypeScript 示例：**

```typescript
import { query } from '@anthropic-ai/claude-agent-sdk';

for await (const message of query({
  prompt: "全面审查认证模块的代码质量",
  options: {
    allowedTools: ['Read', 'Grep', 'Glob', 'Task'],  // 必须包含 Task
    agents: {
      // 安全审查专家
      'security-reviewer': {
        description: '安全专家，专门检查代码中的安全漏洞和风险',
        prompt: `你是安全审查专家，专注于：
- 识别常见安全漏洞（SQL注入、XSS、CSRF等）
- 检查敏感数据处理
- 验证身份验证和授权机制
- 评估加密实现

提供具体的安全建议和修复方案。`,
        tools: ['Read', 'Grep', 'Glob'],  // 只读权限
        model: 'sonnet'
      },

      // 性能分析专家
      'performance-analyzer': {
        description: '性能专家，分析代码效率和优化机会',
        prompt: `你是性能优化专家，专注于：
- 识别性能瓶颈
- 分析时间复杂度
- 检查不必要的计算
- 建议优化策略`,
        tools: ['Read', 'Grep', 'Bash'],  // 可运行性能测试
        model: 'sonnet'
      },

      // 测试执行器
      'test-runner': {
        description: '测试执行专家，运行测试套件并分析结果',
        prompt: `你是测试执行专家，负责：
- 运行完整测试套件
- 分析测试覆盖率
- 识别失败的测试
- 提供修复建议`,
        tools: ['Bash', 'Read', 'Grep'],
        model: 'haiku'  // 使用更快的模型
      }
    }
  }
})) {
  if ('result' in message) {
    console.log(message.result);
  }
}
```

**Python 示例：**

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition

async def main():
    async for message in query(
        prompt="全面审查认证模块的代码质量",
        options=ClaudeAgentOptions(
            allowed_tools=["Read", "Grep", "Glob", "Task"],
            agents={
                "security-reviewer": AgentDefinition(
                    description="安全专家，专门检查代码中的安全漏洞和风险",
                    prompt="""你是安全审查专家，专注于：
- 识别常见安全漏洞（SQL注入、XSS、CSRF等）
- 检查敏感数据处理
- 验证身份验证和授权机制
- 评估加密实现

提供具体的安全建议和修复方案。""",
                    tools=["Read", "Grep", "Glob"],
                    model="sonnet"
                ),
                "test-runner": AgentDefinition(
                    description="测试执行专家，运行测试套件并分析结果",
                    prompt="""运行测试并提供清晰的分析报告""",
                    tools=["Bash", "Read", "Grep"],
                    model="haiku"
                )
            }
        )
    ):
        if hasattr(message, "result"):
            print(message.result)

asyncio.run(main())
```

> [!warning] 重要限制
> - Sub-agent 不能创建自己的 Sub-agent（不支持嵌套）
> - 主 Agent 必须包含 `Task` 工具才能调用 Sub-agents
> - 每个 Sub-agent 的上下文完全隔离

---

### 3. Skills（技能）

> [!info] 定义
> 通过文件系统管理的预构建功能模块，使用 Markdown 文件定义，包含领域知识和最佳实践。

**核心特点：**
- 粒度：功能模块集合
- 实现：`.claude/skills/` 目录中的 SKILL.md 文件
- 触发：Claude 根据上下文自动调用
- 作用：标准化工作流程、团队协作、领域知识封装

**目录结构：**

```
project/
├── .claude/
│   └── skills/
│       ├── process-pdf/
│       │   └── SKILL.md
│       ├── code-review/
│       │   └── SKILL.md
│       └── data-analysis/
│           └── SKILL.md
```

**SKILL.md 示例：**

```markdown
# .claude/skills/process-pdf/SKILL.md

---
description: 从 PDF 文档提取和处理文本、表格及元数据
---

# PDF 处理技能

此技能帮助你高效地从 PDF 文件中提取信息。

## 功能清单

- 提取 PDF 页面的所有文本内容
- 识别并提取表格数据（保持格式）
- 获取 PDF 元数据（标题、作者、创建日期、页数）
- 将 PDF 拆分为单独的页面
- 转换 PDF 内容为 Markdown 格式

## 使用示例

**文本提取：**
- "从 report.pdf 提取所有文本"
- "获取这个 PDF 的第 3-5 页内容"

**表格处理：**
- "这个 PDF 中有哪些表格？"
- "将 financial-report.pdf 中的表格导出为 CSV"

**格式转换：**
- "将这个 PDF 转换为 Markdown"
- "提取 PDF 中的所有图片说明"

## 实现方法

### 步骤 1：读取 PDF
使用 Read 工具打开 PDF 文件，Claude 会自动解析内容。

### 步骤 2：分析结构
识别文档结构：
- 标题和章节
- 段落和列表
- 表格和图表
- 页眉和页脚

### 步骤 3：提取数据
根据用户需求：
- 纯文本提取：保持段落结构
- 表格提取：保持行列对齐
- 元数据提取：使用 PDF 属性

### 步骤 4：格式化输出
按照目标格式（Markdown、CSV、JSON）组织输出。

## 最佳实践

1. **大文件处理**：分页处理，避免内存溢出
2. **表格识别**：检查对齐和边框，确保准确提取
3. **字符编码**：处理特殊字符和非 ASCII 字符
4. **格式保持**：尽量保持原始文档的层次结构

## 常见问题

**Q: 如何处理扫描版 PDF？**
A: 扫描版 PDF 是图片，需要 OCR 工具。建议提示用户使用 OCR 预处理。

**Q: 表格格式混乱怎么办？**
A: 检查原 PDF 的表格是否使用真实表格标签，而非空格对齐的文本。

## 相关工具

- Read: 读取 PDF 文件
- Write: 保存提取结果
- Grep: 在 PDF 文本中搜索关键词
```

**使用 Skills 的代码：**

```typescript
// TypeScript
import { query } from "@anthropic-ai/claude-agent-sdk";

for await (const message of query({
  prompt: "帮我处理这个 PDF 文档，提取所有表格",
  options: {
    cwd: "/path/to/project",  // 包含 .claude/skills/
    settingSources: ["user", "project"],  // 必须明确加载
    allowedTools: ["Skill", "Read", "Write", "Bash"]
  }
})) {
  console.log(message);
}
```

```python
# Python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions

async def main():
    async for message in query(
        prompt="帮我处理这个 PDF 文档，提取所有表格",
        options=ClaudeAgentOptions(
            cwd="/path/to/project",
            setting_sources=["user", "project"],
            allowed_tools=["Skill", "Read", "Write", "Bash"]
        )
    ):
        print(message)

asyncio.run(main())
```

---

## 详细对比表格

### 功能特性对比

| 特性 | Custom Tools | Sub-agents | Skills |
|------|-------------|-----------|--------|
| **粒度** | 单个函数调用 | 完整 Agent 实例 | 功能模块集合 |
| **复杂度** | ⭐ 低 | ⭐⭐⭐ 高 | ⭐⭐ 中 |
| **定义位置** | 代码中（MCP 服务器） | 代码 / `.claude/agents/` | `.claude/skills/*.md` |
| **系统提示** | ❌ 无 | ✅ 独立可定制 | ✅ SKILL.md 中定义 |
| **并行执行** | N/A | ✅ 支持 | ❌ 不涉及 |
| **独立上下文** | ❌ 无 | ✅ 完全隔离 | ✅ Skill 内容隔离 |
| **模型选择** | 继承主 Agent | ✅ 可单独指定 | 继承主 Agent |
| **工具权限** | 全局 allowedTools | 每个 Sub-agent 独立 | 全局 allowedTools |

### 实现与管理对比

| 特性 | Custom Tools | Sub-agents | Skills |
|------|-------------|-----------|--------|
| **编程语言** | TypeScript / Python | TypeScript / Python | Markdown |
| **可编程定义** | ✅ 是 | ✅ 是 | ❌ 必须是文件 |
| **版本控制** | 代码仓库 | 代码仓库 | ✅ Git 友好 |
| **团队共享** | 需代码改动 | 需代码改动 | ✅ 共享 .md 文件 |
| **运行时加载** | ✅ 动态加载 | ✅ 动态加载 | ✅ 文件系统加载 |
| **调试难度** | 简单（函数调试） | 中等（Agent 行为） | 简单（文本编辑） |

### 使用场景对比

| 场景 | Custom Tools | Sub-agents | Skills |
|------|-------------|-----------|--------|
| **外部 API 调用** | ✅ 最佳 | ❌ 不适合 | ❌ 不适合 |
| **数据库操作** | ✅ 最佳 | ❌ 不适合 | ❌ 不适合 |
| **任务分解** | ❌ 不适合 | ✅ 最佳 | ⚠️ 可辅助 |
| **并行分析** | ❌ 不适合 | ✅ 最佳 | ❌ 不适合 |
| **工作流定义** | ❌ 不适合 | ⚠️ 可以 | ✅ 最佳 |
| **领域知识** | ❌ 不适合 | ⚠️ 可以 | ✅ 最佳 |
| **团队标准化** | ⚠️ 可以 | ⚠️ 可以 | ✅ 最佳 |

---

## Tools vs Skills 深度对比

> [!tip] 核心区别
> **Custom Tools** = "执行操作" 🔧
> **Skills** = "指导方法" 📖

### 本质差异

| 维度 | Custom Tools | Skills |
|------|-------------|--------|
| **实现方式** | 代码实现具体逻辑 | Markdown 描述指令 |
| **包含内容** | 仅一个函数 | 详细指令 + 示例 + 最佳实践 |
| **触发机制** | Claude 自动调用 | Claude 自动调用 |
| **执行代码** | ✅ 是（运行 TypeScript/Python） | ❌ 否（仅提供指导） |
| **返回结果** | 具体数据（JSON、文本） | 无（影响 Agent 行为） |
| **适用场景** | API 集成、计算操作 | 复杂工作流、领域知识 |
| **灵活性** | 完全可编程 | 结构化描述 |
| **学习成本** | 需要编程知识 | 只需写 Markdown |

### 详细示例对比

#### 场景：处理支付

**Custom Tool 实现：**

```typescript
tool("process_payment", "处理 Stripe 支付", {
  amount: z.number(),
  currency: z.string(),
  customer: z.string()
}, async (args) => {
  // 实际执行支付 API 调用
  const charge = await stripe.charges.create({
    amount: args.amount,
    currency: args.currency,
    customer: args.customer
  });

  return {
    content: [{
      type: "text",
      text: `支付成功！交易 ID: ${charge.id}`
    }]
  };
})
```

**作用**：真正执行支付操作，返回交易 ID

**Skill 实现：**

```markdown
# .claude/skills/payment-flow/SKILL.md

---
description: 标准化的支付处理流程
---

## 支付处理流程

### 步骤 1：验证输入
- 检查金额是否为正数
- 验证货币代码（ISO 4217）
- 确认客户 ID 有效

### 步骤 2：调用支付工具
使用 process_payment 工具执行支付

### 步骤 3：记录日志
- 将交易记录写入 payments.log
- 更新数据库订单状态

### 步骤 4：发送通知
- 向客户发送确认邮件
- 通知管理员（金额 > $1000）

### 错误处理
- 支付失败：重试 3 次
- 网络错误：记录并通知技术团队
```

**作用**：告诉 Claude 如何组织整个支付流程，但不执行具体 API 调用

### 协同使用示例

最佳实践是 **组合使用** Tools 和 Skills：

```typescript
// 定义 Custom Tool
const paymentTools = [
  tool("process_payment", "调用 Stripe API 处理支付", {...}),
  tool("send_email", "发送邮件通知", {...}),
  tool("log_transaction", "记录交易日志", {...})
];

// 配合 Skill 使用
// .claude/skills/payment-flow/SKILL.md 定义流程
// Claude 会：
// 1. 读取 Skill 了解流程
// 2. 按照 Skill 指导调用相应的 Tools
// 3. 遵循 Skill 中的最佳实践和错误处理
```

---

## 使用场景决策树

### 我应该使用哪个？

```
需要调用外部 API？
├─ 是 → Custom Tool
└─ 否 → 继续

需要分解成多个并行任务？
├─ 是 → Sub-agents
└─ 否 → 继续

需要定义标准化工作流程？
├─ 是 → Skill
└─ 否 → 可能不需要这些功能
```

### 详细场景分析

#### 使用 Custom Tools 的场景 ✅

```
✓ 调用天气 API 获取实时数据
✓ 查询数据库（PostgreSQL、MongoDB）
✓ 发送邮件（SendGrid、Mailgun）
✓ 处理支付（Stripe、PayPal）
✓ 图像处理（调用 vision API）
✓ 文件上传到云存储（S3、GCS）
✓ 调用第三方 SaaS 服务
```

**示例任务：**
> "查询用户 ID 123 的所有订单"
> → 需要 `query_database` Tool

#### 使用 Sub-agents 的场景 ✅

```
✓ 同时进行代码审查、性能测试、安全检查
✓ 将大型重构任务分解为多个独立模块
✓ 并行分析多个数据源
✓ 需要不同专业领域的分析（SEO + 性能 + 可访问性）
✓ 隔离不同任务的上下文（避免信息污染）
✓ 为不同子任务使用不同模型（opus 规划 + haiku 执行）
```

**示例任务：**
> "全面审查 authentication 模块"
> → 创建 security-reviewer、performance-analyzer、test-runner 三个 Sub-agents 并行工作

#### 使用 Skills 的场景 ✅

```
✓ 定义团队的代码审查标准
✓ 封装 PDF 处理的最佳实践
✓ 标准化日志分析流程
✓ 创建可复用的数据分析模板
✓ 建立领域特定的知识库（医疗、金融）
✓ 通过 git 在团队间共享工作流程
```

**示例任务：**
> "按照公司标准分析这个销售报告"
> → 使用 `sales-analysis` Skill（包含公司特定的分析方法）

---

## 实战示例

### 示例 1：电商系统

#### 需求分析

**功能**：构建电商订单处理系统

**所需能力**：
1. 处理支付（Stripe API）
2. 发送邮件通知
3. 更新库存数据库
4. 记录审计日志
5. 确保流程符合公司标准

#### 方案设计

**Custom Tools：**

```typescript
const ecommerceTools = [
  tool("process_stripe_payment", "处理 Stripe 支付", {...}),
  tool("send_order_email", "发送订单确认邮件", {...}),
  tool("update_inventory", "更新库存数据库", {...}),
  tool("log_audit_trail", "记录审计日志", {...})
];
```

**Skills：**

```markdown
# .claude/skills/order-processing/SKILL.md

---
description: 标准化的订单处理流程（符合 SOC2 合规）
---

## 订单处理标准流程

### 前置检查
1. 验证商品库存充足
2. 验证用户地址完整
3. 计算含税总价

### 核心流程
1. 调用 process_stripe_payment 处理支付
2. 成功后立即调用 update_inventory 扣减库存
3. 调用 log_audit_trail 记录交易
4. 调用 send_order_email 发送确认邮件

### 错误处理
- 支付失败：不扣库存，记录失败原因
- 库存不足：拒绝订单，建议替代商品
- 邮件失败：订单正常，异步重试邮件

### 合规要求
- 所有支付必须记录审计日志
- 敏感信息必须脱敏
- 保留交易记录至少 7 年
```

**使用方式：**

```typescript
for await (const message of query({
  prompt: "处理用户 U123 的订单，商品 P456，数量 2",
  options: {
    mcpServers: { "ecommerce": ecommerceServer },
    allowedTools: [
      "Skill",
      "mcp__ecommerce__process_stripe_payment",
      "mcp__ecommerce__send_order_email",
      "mcp__ecommerce__update_inventory",
      "mcp__ecommerce__log_audit_trail"
    ],
    cwd: "/path/to/project",  // 包含 order-processing Skill
    settingSources: ["project"]
  }
})) {
  console.log(message);
}
```

**协同效果：**
- Tools 执行具体操作（API 调用）
- Skill 确保流程符合标准和合规要求
- Claude 自动按照 Skill 指导调用正确的 Tools

---

### 示例 2：代码质量审查系统

#### 需求分析

**功能**：对 PR 进行全面的自动化审查

**审查维度**：
1. 安全性审查
2. 性能分析
3. 代码风格检查
4. 测试覆盖率
5. 文档完整性

#### 方案设计

**Sub-agents：**

```typescript
const codeReviewAgents = {
  'security-expert': {
    description: '安全专家，检查漏洞和安全风险',
    prompt: `专注于 OWASP Top 10、敏感数据处理、认证授权`,
    tools: ['Read', 'Grep', 'Glob'],
    model: 'sonnet'
  },

  'performance-expert': {
    description: '性能专家，分析效率和优化机会',
    prompt: `检查算法复杂度、数据库查询、内存使用`,
    tools: ['Read', 'Grep', 'Bash'],  // 可运行性能测试
    model: 'sonnet'
  },

  'style-checker': {
    description: '代码风格检查器',
    prompt: `验证符合 ESLint/Prettier 规则`,
    tools: ['Bash', 'Read'],  // 运行 linter
    model: 'haiku'  // 简单任务用快速模型
  },

  'test-analyzer': {
    description: '测试分析专家',
    prompt: `运行测试、分析覆盖率、识别遗漏`,
    tools: ['Bash', 'Read', 'Grep'],
    model: 'haiku'
  },

  'doc-reviewer': {
    description: '文档审查专家',
    prompt: `检查注释、README、API 文档完整性`,
    tools: ['Read', 'Grep'],
    model: 'haiku'
  }
};
```

**Skills（辅助）：**

```markdown
# .claude/skills/code-review-standards/SKILL.md

---
description: 公司代码审查标准和检查清单
---

## 代码审查检查清单

### 安全性（P0 - 阻断发布）
- [ ] 无 SQL 注入风险
- [ ] 无 XSS 漏洞
- [ ] 敏感数据已加密
- [ ] 认证授权正确实现

### 性能（P1 - 建议修复）
- [ ] 无 N+1 查询
- [ ] 大数据集已分页
- [ ] 合理使用缓存
- [ ] 无内存泄漏

### 代码风格（P2 - 可选）
- [ ] 通过 ESLint
- [ ] 通过 Prettier
- [ ] 变量命名清晰
- [ ] 函数单一职责

### 测试（P0 - 阻断发布）
- [ ] 单元测试覆盖率 > 80%
- [ ] 所有测试通过
- [ ] 边界情况已测试

### 文档（P1 - 建议修复）
- [ ] 公共 API 有注释
- [ ] README 已更新
- [ ] 复杂逻辑有说明
```

**使用方式：**

```typescript
for await (const message of query({
  prompt: "审查 PR #456：认证系统重构",
  options: {
    allowedTools: ['Read', 'Grep', 'Glob', 'Bash', 'Task', 'Skill'],
    agents: codeReviewAgents,
    cwd: "/path/to/project",
    settingSources: ["project"]  // 加载 code-review-standards Skill
  }
})) {
  console.log(message);
}
```

**工作流程：**

1. 主 Agent 读取 PR 变更文件
2. 根据 Skill 中的检查清单，创建 5 个 Sub-agents 并行分析：
   - security-expert → 安全检查
   - performance-expert → 性能分析
   - style-checker → 运行 linter
   - test-analyzer → 运行测试
   - doc-reviewer → 检查文档
3. 各 Sub-agent 独立工作，上下文隔离
4. 主 Agent 汇总结果，生成综合报告
5. 按照 Skill 中的优先级（P0/P1/P2）分类问题

**优势：**
- Sub-agents 并行执行，速度快
- 每个 Sub-agent 专注一个领域，分析更深入
- Skill 确保审查符合公司标准
- 上下文隔离，避免信息混淆

---

### 示例 3：混合使用三者

#### 需求分析

**功能**：自动化日报生成系统

**数据源**：
1. GitHub（PR、Issues、Commits）
2. Jira（任务进度）
3. Slack（团队讨论）
4. Google Analytics（产品数据）

**处理步骤**：
1. 并行拉取各数据源
2. 分析数据趋势
3. 生成标准化报告
4. 发送邮件

#### 完整方案

**1. Custom Tools（数据拉取）：**

```typescript
const reportingTools = [
  tool("fetch_github_activity", "获取 GitHub 活动", {...}),
  tool("fetch_jira_tasks", "获取 Jira 任务", {...}),
  tool("fetch_slack_messages", "获取 Slack 消息", {...}),
  tool("fetch_ga_metrics", "获取 GA 指标", {...}),
  tool("send_report_email", "发送报告邮件", {...})
];
```

**2. Sub-agents（并行分析）：**

```typescript
const reportingAgents = {
  'github-analyzer': {
    description: '分析 GitHub 开发活动',
    prompt: `分析 PR 数量、代码审查速度、合并率`,
    tools: ['mcp__reporting__fetch_github_activity'],
    model: 'haiku'
  },

  'jira-analyzer': {
    description: '分析 Jira 任务进度',
    prompt: `统计任务完成率、阻塞问题、延期情况`,
    tools: ['mcp__reporting__fetch_jira_tasks'],
    model: 'haiku'
  },

  'communication-analyzer': {
    description: '分析团队沟通情况',
    prompt: `识别热门讨论、待解决问题`,
    tools: ['mcp__reporting__fetch_slack_messages'],
    model: 'sonnet'
  },

  'product-analyzer': {
    description: '分析产品使用数据',
    prompt: `计算 DAU/MAU、转化率、留存率`,
    tools: ['mcp__reporting__fetch_ga_metrics'],
    model: 'sonnet'
  }
};
```

**3. Skill（报告标准）：**

```markdown
# .claude/skills/daily-report/SKILL.md

---
description: 标准化日报生成流程
---

## 日报结构标准

### 1. 开发进度（优先级 P0）
**数据源**: GitHub + Jira
**指标**:
- 今日完成 PR 数量
- 代码审查平均响应时间
- Jira 任务完成率
- 阻塞问题数量

**展示格式**:
| 指标 | 今日 | 昨日 | 变化 |
|------|------|------|------|
| PR 合并 | X | Y | +Z% |

### 2. 产品数据（优先级 P0）
**数据源**: Google Analytics
**指标**:
- DAU/MAU
- 关键转化率
- 页面加载时间

### 3. 团队协作（优先级 P1）
**数据源**: Slack
**内容**:
- 热门讨论话题
- 待解决的问题
- 团队提及的风险

### 4. 异常告警（优先级 P0）
**触发条件**:
- PR 审查时间 > 24h
- Jira 阻塞问题 > 3 个
- DAU 下降 > 10%

**格式**:
- 🚨 [异常类型] 描述 + 建议行动

## 生成流程

1. 并行调用 4 个 analyzer Sub-agents
2. 等待所有数据收集完成
3. 按照标准结构组织内容
4. 检查是否有异常告警
5. 生成 HTML 格式报告
6. 调用 send_report_email 发送
```

**4. 主 Agent 代码：**

```typescript
for await (const message of query({
  prompt: "生成今天的团队日报",
  options: {
    mcpServers: { "reporting": reportingServer },
    allowedTools: [
      'Task', 'Skill',
      'mcp__reporting__fetch_github_activity',
      'mcp__reporting__fetch_jira_tasks',
      'mcp__reporting__fetch_slack_messages',
      'mcp__reporting__fetch_ga_metrics',
      'mcp__reporting__send_report_email'
    ],
    agents: reportingAgents,
    cwd: "/path/to/project",
    settingSources: ["project"]
  }
})) {
  console.log(message);
}
```

**执行流程图：**

```
主 Agent
  ├─ 读取 daily-report Skill（了解标准）
  ├─ 并行启动 4 个 Sub-agents
  │   ├─ github-analyzer → 调用 fetch_github_activity Tool
  │   ├─ jira-analyzer → 调用 fetch_jira_tasks Tool
  │   ├─ communication-analyzer → 调用 fetch_slack_messages Tool
  │   └─ product-analyzer → 调用 fetch_ga_metrics Tool
  ├─ 等待所有 Sub-agents 完成
  ├─ 按照 Skill 标准组织数据
  ├─ 检查异常告警条件
  ├─ 生成 HTML 报告
  └─ 调用 send_report_email Tool 发送
```

**三者协同效果：**
- **Tools**: 执行实际的 API 调用（GitHub、Jira、Slack、GA、Email）
- **Sub-agents**: 并行处理不同数据源，提高效率
- **Skill**: 确保报告格式、指标、异常检测符合团队标准

---

## 最佳实践总结

### 设计原则

> [!success] 单一职责
> - **Tools**: 做一件事，做好一件事
> - **Sub-agents**: 专注一个分析角度
> - **Skills**: 定义一个明确的工作流程

> [!success] 可组合性
> - Tools 可被多个 Skills 引用
> - Sub-agents 可共享相同的 Tools
> - Skills 可指导如何组合 Tools 和 Sub-agents

> [!success] 渐进增强
> 1. 先实现 Custom Tools（基础能力）
> 2. 再定义 Skills（标准化流程）
> 3. 最后添加 Sub-agents（复杂场景优化）

### 常见错误

> [!danger] 过度使用 Sub-agents
> **错误**: 为简单任务创建 Sub-agent
> ```typescript
> // ❌ 不好
> agents: {
>   'file-reader': {
>     description: '读取文件',
>     tools: ['Read']
>   }
> }
> ```
> **正确**: 直接使用 Read 工具

> [!danger] Tools 和 Skills 混淆
> **错误**: 在 Tool 里写业务逻辑
> ```typescript
> // ❌ 不好
> tool("process_order", "处理订单（含验证、支付、邮件）", {...})
> ```
> **正确**: Tool 只做支付，Skill 定义完整流程

> [!danger] 忘记隔离 Sub-agent 上下文
> **错误**: 让所有 Sub-agents 访问所有工具
> **正确**: 只给必要的工具权限（最小权限原则）

### 调试技巧

**Custom Tools**:
```typescript
// 添加详细日志
tool("my_tool", "...", {...}, async (args) => {
  console.log("Tool called with:", args);
  const result = await operation();
  console.log("Tool result:", result);
  return result;
});
```

**Sub-agents**:
```typescript
// 在 prompt 中要求详细输出
agents: {
  'debugger': {
    prompt: `执行任务并详细记录每一步：
    1. 输出你的计划
    2. 输出每个工具调用的目的
    3. 输出最终结论`,
    ...
  }
}
```

**Skills**:
```markdown
# 在 Skill 中添加调试章节

## 调试指南

当此 Skill 不工作时，检查：
1. 是否所有必需的 Tools 都已启用？
2. 文件路径是否正确？
3. 数据格式是否符合预期？

**常见问题**:
- 问题1 → 解决方案1
- 问题2 → 解决方案2
```

---

## 快速参考卡

### 什么时候用什么？

| 你需要... | 使用... |
|---------|--------|
| 调用外部 API | Custom Tool |
| 查询数据库 | Custom Tool |
| 并行分析多个维度 | Sub-agents |
| 隔离任务上下文 | Sub-agents |
| 定义团队标准流程 | Skill |
| 封装领域知识 | Skill |
| Git 共享工作流程 | Skill |

### 简化记忆口诀

```
🔧 Tools  = 做事（API 调用、计算）
🧠 Agents = 思考（分析、决策）
📖 Skills = 指导（流程、规范）
```

### 组合使用公式

```
基础场景 = Tools
中级场景 = Tools + Skills
高级场景 = Tools + Skills + Sub-agents
```

---

## 扩展资源

- [官方文档 - Custom Tools](https://platform.claude.com/docs/agent-sdk)
- [官方文档 - Sub-agents](https://platform.claude.com/docs/agent-sdk)
- [官方文档 - Skills](https://platform.claude.com/docs/agent-sdk)
- [MCP 协议规范](https://modelcontextprotocol.io)
- [Claude API 参考](https://docs.anthropic.com/claude/reference)

---

**最后更新**: 2026-01-05
**版本**: 1.0
**标签**: #claude #agent-sdk #tools #sub-agents #skills

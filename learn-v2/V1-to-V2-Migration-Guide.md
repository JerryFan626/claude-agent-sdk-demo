# V1 到 V2 权限控制迁移指南

## 核心 API 变化

### V1 API
```typescript
import { query } from "@anthropic-ai/claude-agent-sdk";

const result = query({
  prompt: "...",
  options: {
    model: "claude-sonnet-4-5-20250929",
    canUseTool: async (toolName, input) => {
      // 权限控制逻辑
      return { behavior: "allow", updatedInput: input };
    }
  }
});
```

### V2 API
```typescript
import { unstable_v2_createSession } from "@anthropic-ai/claude-agent-sdk";

await using session = unstable_v2_createSession({
  model: "claude-sonnet-4-5-20250929",
  permissionMode: "default",        // 新增：权限模式
  allowedTools: ["Read", "Write"],  // 新增：工具白名单

  hooks: {                          // 新增：Hook 系统
    onPreToolUse: async (event) => {
      return { behavior: "continue" };
    }
  },

  canUseTool: async (toolName, input) => {
    // 权限控制逻辑（与 V1 相同）
    return { behavior: "allow", updatedInput: input };
  }
} as any);

await session.send("...");
for await (const msg of session.stream()) {
  // 处理消息
}
```

## V2 权限控制层级

```
┌─────────────────────────────────────────────┐
│  1️⃣  PreToolUse Hook (优先级最高)          │
│     ├─ deny    → 直接拒绝                   │
│     ├─ allow   → 直接允许                   │
│     └─ continue → 继续下一步                │
└─────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────┐
│  2️⃣  Permission Mode (权限模式)             │
│     - default: 需要批准                     │
│     - acceptEdits: 编辑自动批准             │
│     - bypassPermissions: 全部自动批准       │
└─────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────┐
│  3️⃣  canUseTool Callback (最终决策)        │
│     ├─ allow → 允许                         │
│     ├─ deny  → 拒绝                         │
│     └─ ask   → 询问用户                     │
└─────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────┐
│  4️⃣  PostToolUse Hook (执行后回调)         │
│     - 记录日志                              │
│     - 审计操作                              │
└─────────────────────────────────────────────┘
```

## 精细化权限控制策略

### 策略 1：基于文件路径的权限控制

**场景**: 允许读取 .env，禁止修改 .env

```typescript
// V1 实现
canUseTool: async (toolName, input) => {
  const filePath = (input?.file_path || "") as string;
  const isEnvFile = filePath.endsWith(".env");

  if (isEnvFile) {
    if (toolName === "Read") {
      return { behavior: "allow", updatedInput: input };
    }
    if (toolName === "Write" || toolName === "Edit") {
      return { behavior: "deny", message: "禁止修改 .env" };
    }
  }

  return { behavior: "allow", updatedInput: input };
}
```

```typescript
// V2 实现（推荐）- 使用双层防护
{
  permissionMode: "default",
  allowedTools: ["Read", "Write", "Edit"],

  hooks: {
    onPreToolUse: async (event) => {
      const filePath = (event.input?.file_path || "") as string;
      const isEnvFile = filePath.endsWith(".env");

      // Hook 层面的第一道防线
      if (isEnvFile && (event.tool === "Write" || event.tool === "Edit")) {
        return {
          behavior: "deny",
          message: "Hook 拦截：禁止修改 .env 文件"
        };
      }

      return { behavior: "continue" };
    }
  },

  canUseTool: async (toolName, input) => {
    const filePath = (input?.file_path || "") as string;
    const isEnvFile = filePath.endsWith(".env");

    // 第二道防线
    if (isEnvFile) {
      if (toolName === "Read") {
        return { behavior: "allow", updatedInput: input };
      }
      return { behavior: "deny", message: "禁止修改 .env" };
    }

    return { behavior: "allow", updatedInput: input };
  }
}
```

### 策略 2：基于工具类型的权限控制

**场景**: 只允许只读工具，禁止所有修改操作

```typescript
// V2 实现
{
  permissionMode: "default",
  allowedTools: ["Read", "Glob", "Grep"], // 只允许只读工具

  hooks: {
    onPreToolUse: async (event) => {
      const readOnlyTools = ["Read", "Glob", "Grep"];

      if (!readOnlyTools.includes(event.tool)) {
        return {
          behavior: "deny",
          message: "只读模式：禁止修改操作"
        };
      }

      return { behavior: "continue" };
    }
  }
}
```

### 策略 3：基于命令内容的权限控制

**场景**: 允许安全命令，禁止危险命令

```typescript
// V2 实现
{
  permissionMode: "default",
  allowedTools: ["Bash"],

  hooks: {
    onPreToolUse: async (event) => {
      if (event.tool === "Bash") {
        const command = event.input?.command || "";

        // 危险命令黑名单
        const dangerousPatterns = [
          /rm\s+-rf/,
          /sudo/,
          /dd\s+if=/,
          /mkfs/,
          /:\(\)\{\s*:\|:\&\s*\};:/  // fork bomb
        ];

        for (const pattern of dangerousPatterns) {
          if (pattern.test(command)) {
            return {
              behavior: "deny",
              message: `禁止执行危险命令: ${command}`
            };
          }
        }

        // 安全命令白名单
        const safePatterns = [
          /^ls/,
          /^cat/,
          /^echo/,
          /^pwd/,
          /^which/
        ];

        const isSafe = safePatterns.some(p => p.test(command));
        if (!isSafe) {
          return {
            behavior: "ask",  // 不确定的命令，询问用户
            message: `命令需要批准: ${command}`
          };
        }
      }

      return { behavior: "continue" };
    }
  }
}
```

### 策略 4：基于时间/频率的权限控制

**场景**: 限制工具调用频率，防止滥用

```typescript
// V2 实现
const toolUsageCount = new Map<string, number>();
const maxUsagePerTool = 10;

{
  hooks: {
    onPreToolUse: async (event) => {
      const count = toolUsageCount.get(event.tool) || 0;

      if (count >= maxUsagePerTool) {
        return {
          behavior: "deny",
          message: `工具 ${event.tool} 使用次数超限 (${count}/${maxUsagePerTool})`
        };
      }

      toolUsageCount.set(event.tool, count + 1);
      return { behavior: "continue" };
    },

    onPostToolUse: async (event) => {
      console.log(`[审计] ${event.tool} 已使用 ${toolUsageCount.get(event.tool)} 次`);
    }
  }
}
```

### 策略 5：基于权限模式的灵活切换

**场景**: 根据环境动态选择权限模式

```typescript
// V2 实现
const isDevelopment = process.env.NODE_ENV === "development";
const isCI = process.env.CI === "true";

{
  permissionMode: isDevelopment
    ? "acceptEdits"          // 开发环境：自动批准编辑
    : isCI
    ? "bypassPermissions"    // CI 环境：完全信任
    : "default",             // 生产环境：严格控制

  hooks: {
    onPreToolUse: async (event) => {
      // 即使在 bypassPermissions 模式，Hook 仍能拦截
      if (event.tool === "Bash") {
        const command = event.input?.command || "";
        if (command.includes("rm -rf /")) {
          return {
            behavior: "deny",
            message: "禁止执行根目录删除操作（无论什么环境）"
          };
        }
      }
      return { behavior: "continue" };
    }
  }
}
```

## 权限模式对比

| 模式 | V1 支持 | V2 支持 | 行为 | canUseTool 调用 | Hook 调用 |
|------|---------|---------|------|----------------|-----------|
| default | ✅ | ✅ | 需要批准 | ✅ 会调用 | ✅ 会调用 |
| acceptEdits | ❌ | ✅ | 编辑自动批准 | ⚠️ 部分调用 | ✅ 会调用 |
| bypassPermissions | ❌ | ✅ | 全部自动批准 | ❌ 不调用 | ✅ 会调用 |
| plan | ❌ | ⚠️ 暂不支持 | 只读模式 | - | - |

## 最佳实践

### ✅ 推荐做法

1. **双层防护**: 同时使用 Hook + canUseTool
   ```typescript
   hooks: { onPreToolUse: ... },  // 第一道防线
   canUseTool: ...                // 第二道防线
   ```

2. **Hook 处理高优先级规则**:
   - 危险操作拦截
   - 敏感文件保护
   - 命令黑名单

3. **canUseTool 处理业务逻辑**:
   - 用户权限检查
   - 资源访问控制
   - 自定义规则

4. **使用 PostToolUse 进行审计**:
   ```typescript
   onPostToolUse: async (event) => {
     logger.info(`工具调用: ${event.tool}`, event.input);
   }
   ```

5. **使用 allowedTools 限制工具范围**:
   ```typescript
   allowedTools: ["Read", "Glob", "Grep"]  // 只读工具
   ```

### ❌ 不推荐做法

1. **过度依赖 bypassPermissions**:
   - 只在完全受控环境使用
   - 即使使用也要配置 Hook 拦截危险操作

2. **忽略 Hook 优先级**:
   - Hook 返回 `deny` 会直接拒绝，canUseTool 不会被调用

3. **在 V2 中继续使用 V1 方式**:
   - V2 提供了更多控制能力，应该充分利用

## 迁移检查清单

- [ ] 将 `query()` 改为 `unstable_v2_createSession()`
- [ ] 将 `options` 参数提升到顶层配置
- [ ] 添加 `permissionMode` 选择合适的权限模式
- [ ] 添加 `allowedTools` 限制可用工具
- [ ] 将高优先级规则移到 `hooks.onPreToolUse`
- [ ] 保留 `canUseTool` 用于业务逻辑控制
- [ ] 添加 `hooks.onPostToolUse` 用于审计
- [ ] 使用 `as any` 绕过类型检查（SDK 类型定义不完整）
- [ ] 使用 `await using` 自动清理 session
- [ ] 测试权限控制是否生效

## 示例代码对比

查看以下文件了解详细实现：
- `learn/08.v1-permissions-demo.ts` - V1 完整示例
- `learn/09.v2-permissions-demo.ts` - V2 完整示例
- `learn/06.permissions-demo.ts` - V2 权限系统详解

运行测试：
```bash
# V1 测试
npx tsx learn/08.v1-permissions-demo.ts

# V2 测试
npx tsx learn/09.v2-permissions-demo.ts
```

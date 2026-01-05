# 🛠️ Claude Agent SDK - 自定义工具学习指南

这个目录包含了从基础到高级的自定义工具示例，帮助你全面理解 Claude Agent SDK 的工具系统。

## 📚 学习路径

### 🌟 基础篇

#### 01-simple-tool.ts - 单个工具示例
**学习重点：**
- 如何使用 `tool()` 定义工具
- 如何使用 `createSdkMcpServer()` 打包工具
- 如何在 `query()` 中使用自定义工具
- 理解流式输入（async generator）的必要性

**运行：**
```bash
npx tsx learn-v1/custom-tools/01-simple-tool.ts
```

---

#### 02-multi-tools.ts - 多工具服务器
**学习重点：**
- 一个服务器包含多个工具
- 使用 `allowedTools` 控制工具权限
- Claude 如何智能选择工具
- 工具之间的协同工作

**运行：**
```bash
npx tsx learn-v1/custom-tools/02-multi-tools.ts
```

---

### 🔥 进阶篇

#### 03-error-handling.ts - 错误处理与验证
**学习重点：**
- zod 的高级验证功能（min/max/refine/optional）
- try-catch 错误捕获策略
- API 超时处理（AbortController）
- 返回有意义的错误信息
- 区分不同类型的错误

**核心技术：**
- `z.refine()` - 自定义验证规则
- `z.default()` - 默认值
- `AbortController` - 超时控制
- 错误分类和友好提示

**运行：**
```bash
npx tsx learn-v1/custom-tools/03-error-handling.ts
```

---

#### 04-complex-params.ts - 复杂参数类型
**学习重点：**
- 嵌套对象参数
- 数组参数（基本类型和对象数组）
- 枚举类型（enum）
- 联合类型（discriminated union）
- 可选字段和默认值

**核心技术：**
- `z.object()` - 嵌套对象
- `z.array()` - 数组类型
- `z.enum()` - 枚举
- `z.discriminatedUnion()` - 联合类型
- Claude 理解复杂结构的能力

**运行：**
```bash
npx tsx learn-v1/custom-tools/04-complex-params.ts
```

---

### 🚀 实战篇

#### 05-file-operations.ts - 文件操作工具
**学习重点：**
- 实现实用的文件系统工具
- 路径安全验证（防止路径穿越）
- 异步文件操作（fs/promises）
- 递归目录搜索
- 多工具协同完成复杂任务

**包含工具：**
- `list_files` - 列出目录内容
- `read_file` - 读取文件
- `write_file` - 写入文件
- `delete_file` - 删除文件
- `search_files` - 搜索文件内容

**运行：**
```bash
npx tsx learn-v1/custom-tools/05-file-operations.ts
```

---

#### 06-api-integration.ts - API 集成
**学习重点：**
- 集成真实的外部 API
- 实现缓存机制（TTL）
- 重试逻辑（指数退避）
- API 限流处理（429）
- 超时控制
- 响应格式化

**包含工具：**
- `get_weather` - 天气 API（Open-Meteo）
- `get_github_repo` - GitHub 仓库信息
- `http_request` - 通用 HTTP 请求
- `cache_control` - 缓存管理

**运行：**
```bash
npx tsx learn-v1/custom-tools/06-api-integration.ts
```

---

## 🎯 核心概念总结

### 1️⃣ 工具定义的四要素

```typescript
tool(
  "tool_name",           // 工具名称
  "工具描述",             // 给 Claude 看的描述
  { /* zod schema */ },  // 参数定义
  async (args) => {      // 处理函数
    // 实现逻辑
    return {
      content: [{
        type: "text",
        text: "结果"
      }]
    };
  }
)
```

### 2️⃣ 工具命名规则

工具在使用时的完整名称：`mcp__{服务器名}__{工具名}`

例如：
- 服务器名：`my-tools`
- 工具名：`calculate`
- 完整名称：`mcp__my-tools__calculate`

### 3️⃣ 必需的流式输入

使用自定义工具时，**必须**使用 async generator：

```typescript
async function* createPrompt() {
  yield {
    type: "user" as const,
    message: {
      role: "user" as const,
      content: "你的问题"
    }
  };
}

query({
  prompt: createPrompt(),  // ✅ 正确
  // prompt: "你的问题",    // ❌ 错误！不能用字符串
  options: { mcpServers: { ... } }
})
```

### 4️⃣ zod 常用验证

```typescript
z.string()                    // 字符串
  .min(1)                     // 最小长度
  .max(100)                   // 最大长度
  .email()                    // 邮箱格式
  .url()                      // URL 格式
  .optional()                 // 可选
  .default("默认值")          // 默认值

z.number()                    // 数字
  .int()                      // 整数
  .positive()                 // 正数
  .min(0)                     // 最小值
  .max(100)                   // 最大值

z.boolean()                   // 布尔值
z.array(z.string())          // 数组
z.object({ ... })            // 对象
z.enum(["a", "b"])           // 枚举
z.record(z.string())         // 字典
```

### 5️⃣ 错误处理最佳实践

```typescript
async (args) => {
  try {
    // 业务逻辑
    return {
      content: [{
        type: "text",
        text: "✅ 成功信息"
      }]
    };
  } catch (error) {
    return {
      content: [{
        type: "text",
        text: `❌ 错误: ${error instanceof Error ? error.message : String(error)}`
      }]
    };
  }
}
```

## 💡 最佳实践

### ✅ 应该做的

1. **清晰的描述** - 让 Claude 理解工具的用途
2. **完善的验证** - 使用 zod 在参数层面防止错误
3. **友好的错误信息** - 帮助用户理解问题
4. **安全检查** - 验证路径、URL、权限等
5. **缓存优化** - 减少重复的外部调用
6. **超时控制** - 避免长时间等待
7. **日志记录** - 方便调试和监控

### ❌ 不应该做的

1. ❌ 不要抛出未捕获的异常
2. ❌ 不要在代码中硬编码敏感信息
3. ❌ 不要忽略边界情况
4. ❌ 不要返回过于简单的错误信息
5. ❌ 不要跳过输入验证
6. ❌ 不要无限等待外部 API
7. ❌ 不要暴露内部错误细节给用户

## 🎓 学习建议

1. **按顺序学习** - 从 01 到 06，循序渐进
2. **动手实践** - 运行每个示例，观察输出
3. **修改代码** - 尝试修改参数和逻辑
4. **创造新工具** - 基于这些模板创建自己的工具
5. **组合工具** - 让多个工具协同工作

## 📖 扩展阅读

- [官方文档：自定义工具](https://platform.claude.com/docs/zh-CN/agent-sdk/custom-tools)
- [TypeScript SDK 参考](https://platform.claude.com/docs/zh-CN/agent-sdk/typescript)
- [MCP 协议文档](https://modelcontextprotocol.io)

## 🤝 实际应用场景

- 📝 **内容管理** - 文件操作、文档生成
- 🔌 **API 集成** - 连接第三方服务
- 📊 **数据处理** - 计算、统计、分析
- 🤖 **自动化** - 脚本执行、任务调度
- 🔍 **信息检索** - 搜索、查询、聚合
- 💬 **通知系统** - 邮件、短信、推送

---

**🎉 恭喜！** 完成这些示例后，你已经掌握了 Claude Agent SDK 自定义工具的核心知识，可以开始构建自己的 AI 工具了！

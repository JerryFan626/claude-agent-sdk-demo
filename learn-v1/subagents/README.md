# Subagents 学习示例

从简单到复杂，逐步理解 Claude Agent SDK 中的子代理概念。

## 示例列表

### 01-basic-subagent.ts
**最简单的子代理示例**
- 创建一个简单的代码审查子代理
- 理解子代理的基本结构
- 学习如何定义 description 和 prompt

### 02-multiple-subagents.ts
**使用多个子代理**
- 定义多个不同职责的子代理
- 理解主代理如何根据任务选择合适的子代理
- 学习子代理之间的协作

### 03-parallel-subagents.ts
**并行运行子代理**
- 同时运行多个子代理提高效率
- 理解并行化的优势
- 学习如何设计可并行的任务

### 04-tool-restrictions.ts
**工具限制和安全**
- 为不同子代理限制可用工具
- 理解只读、执行、修改等权限组合
- 学习如何设计安全的子代理

### 05-dynamic-config.ts
**动态配置子代理**
- 根据运行时条件动态创建子代理
- 理解高级配置模式
- 学习实际应用场景

## 运行示例

```bash
npx tsx learn-v1/subagents/01-basic-subagent.ts
npx tsx learn-v1/subagents/02-multiple-subagents.ts
# ... 依此类推
```

## 学习建议

1. 按顺序学习每个示例
2. 运行代码观察输出
3. 修改代码参数，观察行为变化
4. 尝试创建自己的子代理

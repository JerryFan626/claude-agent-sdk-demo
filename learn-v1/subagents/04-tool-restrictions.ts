/**
 * 示例 4: 工具限制和安全
 *
 * 学习目标：
 * 1. 理解为什么需要限制工具访问
 * 2. 学习常见的工具组合模式
 * 3. 设计安全的子代理
 */

import { query } from '@anthropic-ai/claude-agent-sdk';

async function toolRestrictionsExample() {
  console.log('=== 示例 4: 工具限制和安全 ===\n');

  const result = query({
    prompt: `我想让你分析这个项目，然后给出优化建议：
    1. 先分析代码结构和问题
    2. 提出具体的优化方案
    3. 实施一个小的优化改进`,

    options: {
      permissionMode: "acceptEdits",
      canUseTool: async (toolName) => {
        const allowedTools = ['Read', 'Write', 'Edit', 'Grep', 'Glob', 'WebSearch', 'Task', 'Bash'];
        return allowedTools.includes(toolName);
      },
      agents: {
        // 阶段 1: 只读分析代理 - 安全探索代码
        'read-only-analyzer': {
          description: '只读代码分析器。安全地分析代码，不会做任何修改。用于初步评估。',
          prompt: `你是代码分析专家。你只能读取和分析代码，不能修改。

你的任务：
- 分析代码结构
- 识别潜在问题
- 提出改进建议

重要：你没有修改权限，只需要分析和建议。`,

          // 只读工具 - 最安全的组合
          tools: ['Read', 'Grep', 'Glob'],
          model: 'sonnet'
        },

        // 阶段 2: 规划代理 - 可以执行命令但不修改代码
        'planning-agent': {
          description: '方案规划专家。可以运行检查命令，但不修改代码。用于验证和规划。',
          prompt: `你是技术方案规划专家。

你的权限：
- 读取文件
- 运行检查命令（如 lint, test）
- 分析输出

你不能：
- 修改代码
- 创建或删除文件

基于分析结果制定详细方案。`,

          // 读取 + 执行，但不能修改
          tools: ['Read', 'Grep', 'Glob', 'Bash'],
          model: 'sonnet'
        },

        // 阶段 3: 实施代理 - 完全权限，谨慎使用
        'implementation-agent': {
          description: '代码实施专家。有完全权限进行代码修改。仅在明确需要修改代码时使用。',
          prompt: `你是代码实施专家，拥有完全的修改权限。

权限：
- 读取任何文件
- 修改代码
- 创建新文件
- 运行测试

责任：
- 仅做必要的修改
- 修改前充分理解代码
- 修改后运行测试验证
- 保持代码风格一致

谨慎使用你的权限！`,

          // 完全权限 - 最强大但需要谨慎
          tools: ['Read', 'Write', 'Edit', 'Grep', 'Glob', 'Bash'],
          model: 'sonnet'
        },

        // 额外示例：测试专用代理
        'test-runner': {
          description: '测试运行器。只能读取测试文件和运行测试命令。不能修改代码。',
          prompt: `你是测试专家，专注于运行和分析测试。

你的工作：
- 运行测试套件
- 分析测试结果
- 报告失败的测试

你不能修改代码，只能报告问题。`,

          // 测试专用工具组合
          tools: ['Read', 'Bash', 'Grep'],
          model: 'haiku'
        }
      }
    }
  });

  // 追踪使用的工具
  const toolsUsed = new Set<string>();

  for await (const message of result) {
    if (message.type === 'assistant' && message.message?.content) {
      const textBlocks = message.message.content
        .filter((block: any) => block.type === 'text')
        .map((block: any) => block.text)
        .join('');

      if (textBlocks) {
        console.log('📝', textBlocks);
      }

      // 追踪工具使用
      const toolUses = message.message.content.filter((block: any) => block.type === 'tool_use');
      toolUses.forEach((tool: any) => {
        toolsUsed.add(tool.name);
        console.log('🔧 使用工具:', tool.name);
      });
    }

    if (message.type === 'result') {
      // 显示工具使用统计和费用
      console.log('\n' + '='.repeat(50));
      console.log('✅ 完成!');
      console.log('📊 使用的工具:', Array.from(toolsUsed).join(', '));
      console.log(`⏱️  耗时: ${message.duration_ms}ms`);
      console.log(`💰 费用: $${message.total_cost_usd?.toFixed(6) || '0.000000'}`);
      console.log('='.repeat(50));
      break;
    }
  }
}

// 运行示例
toolRestrictionsExample().catch(console.error);

/**
 * 常见工具组合模式：
 *
 * 1. 只读分析器（最安全）
 *    tools: ['Read', 'Grep', 'Glob']
 *    用途：代码审查、文档分析、架构评估
 *
 * 2. 测试运行器
 *    tools: ['Read', 'Bash', 'Grep']
 *    用途：运行测试、检查构建、验证配置
 *
 * 3. 数据收集器
 *    tools: ['Bash', 'Read']
 *    用途：收集系统信息、运行诊断命令
 *
 * 4. 代码修改器（需谨慎）
 *    tools: ['Read', 'Edit', 'Write', 'Grep', 'Glob']
 *    用途：重构、bug 修复、功能实现
 *
 * 5. 完全权限（仅在必要时）
 *    tools: ['Read', 'Write', 'Edit', 'Bash', 'Grep', 'Glob']
 *    用途：复杂的自动化任务、项目初始化
 *
 * 安全原则：
 * - 遵循最小权限原则
 * - 分析阶段用只读代理
 * - 修改前充分验证
 * - 明确在 prompt 中说明权限和责任
 *
 * 实验建议：
 * - 尝试让只读代理修改文件（应该失败）
 * - 观察主代理如何在不同阶段选择不同权限的代理
 * - 创建一个自定义权限组合
 */

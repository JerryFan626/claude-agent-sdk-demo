/**
 * 示例 3: 并行运行子代理
 *
 * 学习目标：
 * 1. 理解并行化的优势
 * 2. 学习如何设计可并行的任务
 * 3. 观察执行时间的差异
 */

import { query } from '@anthropic-ai/claude-agent-sdk';

async function parallelSubagentsExample() {
  console.log('=== 示例 3: 并行运行子代理 ===\n');
  console.log('任务：对项目进行全面检查（代码、测试、安全、性能）\n');

  const startTime = Date.now();

  const result = query({
    // 明确要求进行多方面的并行检查
    prompt: `请对这个项目进行全面的质量检查，包括：
    - 代码质量和规范
    - 测试覆盖率
    - 安全漏洞
    - 性能问题

    请并行执行这些检查以提高效率。`,

    options: {
      permissionMode: "acceptEdits",
      canUseTool: async (toolName) => {
        const allowedTools = ['Read', 'Grep', 'Glob', 'WebSearch', 'Task', 'Bash'];
        return allowedTools.includes(toolName);
      },
      agents: {
        // 代理 1: 代码质量检查（只读）
        'code-quality-checker': {
          description: '代码质量检查器。分析代码规范、结构和最佳实践。可以并行运行。',
          prompt: `你是代码质量分析专家。

快速检查：
- 文件结构和组织
- 命名规范
- 代码复杂度
- 常见反模式

只需要读取文件，不需要执行或修改。`,
          tools: ['Read', 'Grep', 'Glob'],  // 只读工具
          model: 'haiku'  // 使用更快的模型
        },

        // 代理 2: 测试分析（只读 + 执行）
        'test-analyzer': {
          description: '测试分析器。检查测试覆盖率和测试质量。可以并行运行。',
          prompt: `你是测试分析专家。

快速检查：
- 查找测试文件
- 检查测试配置
- 分析测试结构

可以读取文件和运行测试命令。`,
          tools: ['Read', 'Grep', 'Glob', 'Bash'],
          model: 'haiku'
        },

        // 代理 3: 安全扫描（只读）
        'security-scanner': {
          description: '安全漏洞扫描器。检查常见安全问题和依赖漏洞。可以并行运行。',
          prompt: `你是安全分析专家。

快速扫描：
- 依赖版本和已知漏洞
- 敏感信息泄露
- 不安全的配置
- 常见安全问题

只需要分析，不修改代码。`,
          tools: ['Read', 'Grep', 'Glob'],
          model: 'haiku'
        },

        // 代理 4: 性能分析（只读）
        'performance-analyzer': {
          description: '性能分析器。识别潜在的性能问题和优化机会。可以并行运行。',
          prompt: `你是性能优化专家。

快速检查：
- 潜在的性能瓶颈
- 资源使用问题
- 可优化的代码模式

只需要分析代码，不执行。`,
          tools: ['Read', 'Grep', 'Glob'],
          model: 'haiku'
        }
      }
    }
  });

  // 处理消息流
  for await (const message of result) {
    if (message.type === 'assistant' && message.message?.content) {
      const textBlocks = message.message.content
        .filter((block: any) => block.type === 'text')
        .map((block: any) => block.text)
        .join('');

      if (textBlocks) {
        console.log('📝', textBlocks);
      }

      // 显示工具使用
      const toolUses = message.message.content.filter((block: any) => block.type === 'tool_use');
      toolUses.forEach((tool: any) => {
        console.log('🔧 使用工具:', tool.name);
      });
    }

    if (message.type === 'result') {
      const endTime = Date.now();
      const duration = ((endTime - startTime) / 1000).toFixed(2);

      console.log('\n' + '='.repeat(50));
      console.log(`✅ 检查完成！`);
      console.log(`⏱️  SDK 耗时: ${message.duration_ms}ms`);
      console.log(`⏱️  总耗时: ${duration} 秒`);
      console.log(`💰 费用: $${message.total_cost_usd?.toFixed(6) || '0.000000'}`);
      console.log('='.repeat(50));
      break;
    }
  }
}

// 运行示例
parallelSubagentsExample().catch(console.error);

/**
 * 关键点总结：
 *
 * 1. 并行化的关键：
 *    - 任务之间相互独立（不依赖彼此的结果）
 *    - 使用只读工具避免冲突
 *    - 在 description 中说明"可以并行运行"
 *
 * 2. 性能优化技巧：
 *    - 对简单任务使用 'haiku' 模型（更快、更便宜）
 *    - 限制工具访问（减少不必要的操作）
 *    - 明确任务范围（避免过度探索）
 *
 * 3. 工具限制的作用：
 *    - 只读代理：['Read', 'Grep', 'Glob']
 *    - 执行代理：['Bash', 'Read']
 *    - 修改代理：['Edit', 'Write', 'Read']
 *
 * 实验建议：
 * - 运行多次，对比执行时间
 * - 尝试移除某些代理，看看主代理如何适应
 * - 修改为顺序执行（不在 description 中提到并行），对比速度
 */

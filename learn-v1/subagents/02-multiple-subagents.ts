/**
 * 示例 2: 使用多个子代理
 *
 * 学习目标：
 * 1. 定义多个不同职责的子代理
 * 2. 理解主代理如何选择合适的子代理
 * 3. 观察多个子代理的协作
 */

import { query } from '@anthropic-ai/claude-agent-sdk';

async function multipleSubagentsExample() {
  console.log('=== 示例 2: 使用多个子代理 ===\n');

  const result = query({
    prompt: `我想了解这个项目：
    1. 项目的代码质量如何？
    2. 是否有测试？测试覆盖率如何？
    3. 项目的文档是否完善？`,

    options: {
      permissionMode: "acceptEdits",
      canUseTool: async (toolName) => {
        const allowedTools = ['Read', 'Grep', 'Glob', 'WebSearch', 'Task', 'Bash'];
        return allowedTools.includes(toolName);
      },
      agents: {
        // 代理 1: 代码审查专家
        'code-reviewer': {
          description: '代码质量审查专家。用于检查代码质量、最佳实践和潜在问题。',
          prompt: `你是代码审查专家，专注于代码质量。

检查重点：
- 代码结构和组织
- 命名规范
- 潜在的 bug 或性能问题
- 最佳实践的遵循

给出简洁但具体的反馈。`,
          model: 'sonnet'
        },

        // 代理 2: 测试专家
        'test-expert': {
          description: '测试和质量保证专家。用于分析测试覆盖率、测试质量和测试策略。',
          prompt: `你是测试专家，专注于测试相关的所有方面。

检查重点：
- 测试文件的存在和位置
- 测试覆盖率
- 测试质量（单元测试、集成测试等）
- 测试配置和工具

提供测试相关的专业建议。`,
          model: 'sonnet'
        },

        // 代理 3: 文档专家
        'doc-reviewer': {
          description: '文档审查专家。用于评估项目文档的完整性和质量。',
          prompt: `你是文档专家，专注于项目文档。

检查重点：
- README 的完整性
- 代码注释质量
- API 文档
- 使用示例和教程

评估文档的可读性和实用性。`,
          model: 'sonnet'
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
      console.log('\n' + '='.repeat(50));
      console.log('✅ 完成!');
      console.log(`⏱️  耗时: ${message.duration_ms}ms`);
      console.log(`💰 费用: $${message.total_cost_usd?.toFixed(6) || '0.000000'}`);
      console.log('='.repeat(50));
      break;
    }
  }
}

// 运行示例
multipleSubagentsExample().catch(console.error);

/**
 * 关键点总结：
 *
 * 1. 多个子代理的协作：
 *    - 每个子代理有明确的职责范围
 *    - 主代理根据任务需求选择合适的子代理
 *    - 子代理可以顺序或并行执行
 *
 * 2. description 的重要性：
 *    - 这是主代理选择子代理的关键
 *    - 要清晰描述子代理的专长和适用场景
 *    - 避免职责重叠导致混淆
 *
 * 3. 专业化的优势：
 *    - 每个子代理有专门的 prompt
 *    - 可以针对特定任务优化
 *    - 上下文隔离，避免信息过载
 *
 * 实验建议：
 * - 尝试修改 prompt，只问其中一个方面的问题
 * - 观察主代理是否只调用相关的子代理
 * - 尝试让子代理的 description 重叠，看看会发生什么
 */

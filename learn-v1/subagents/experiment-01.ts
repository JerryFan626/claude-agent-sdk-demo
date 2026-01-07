/**
 * 实验 1：description 的重要性
 *
 * 任务：尝试修改 description，观察主代理是否还会调用子代理
 */

import { query } from '@anthropic-ai/claude-agent-sdk';

async function experiment1() {
  console.log('=== 实验 1: 测试 description 的作用 ===\n');

  const result = query({
    // 同样的任务：审查 package.json
    prompt: "请审查这个项目的 package.json 文件，检查依赖版本是否合理",

    options: {
      agents: {
        'code-reviewer': {
          // 🎯 实验任务：尝试修改下面的 description
          //
          // 原始（会被调用）：
          // description: '代码审查专家。用于审查代码质量、依赖和配置文件。',
          //
          // 修改后（可能不会被调用）：
          description: '测试运行专家。用于运行测试和生成测试报告。',

          prompt: `你是一位经验丰富的代码审查专家。

审查代码时，你需要：
- 检查代码质量和最佳实践
- 识别潜在问题
- 提供具体的改进建议
- 保持友好和建设性的语气`,

          model: 'sonnet'
        }
      },
      permissionMode: "acceptEdits",
      canUseTool: async (toolName) => {
        const allowedTools = ['Read', 'Grep', 'Glob', 'WebSearch', 'Task', 'Bash'];
        return allowedTools.includes(toolName);
      }
    }
  });

  // 追踪是否调用了子代理
  let subagentCalled = false;

  for await (const message of result) {
    if (message.type === 'assistant' && message.message?.content) {
      const toolUses = message.message.content.filter((block: any) => block.type === 'tool_use');
      toolUses.forEach((tool: any) => {
        console.log('🔧 使用工具:', tool.name);
        if (tool.name === 'Task') {
          subagentCalled = true;
          console.log('   ✅ 子代理被调用了！');
        }
      });
    }

    if (message.type === 'result') {
      console.log('\n' + '='.repeat(50));
      if (subagentCalled) {
        console.log('📊 结果：子代理被调用了');
        console.log('💡 这说明：description 匹配了任务需求');
      } else {
        console.log('📊 结果：子代理没有被调用');
        console.log('💡 这说明：description 不匹配，主代理自己完成了任务');
      }
      console.log(`⏱️  耗时: ${message.duration_ms}ms`);
      console.log(`💰 费用: $${message.total_cost_usd?.toFixed(6) || '0.000000'}`);
      console.log('='.repeat(50));
      break;
    }
  }
}

experiment1().catch(console.error);

/**
 * 🎓 学习要点：
 *
 * 1. description 是主代理选择子代理的"索引"
 * 2. 如果 description 不匹配任务，主代理可能不会调用子代理
 * 3. 即使不调用子代理，主代理也能完成任务（只是没有专业化）
 *
 * 💪 挑战：
 * - 运行这个文件，观察子代理是否被调用
 * - 尝试修改 description 为更匹配的描述，再次运行
 * - 观察两次运行的区别
 */

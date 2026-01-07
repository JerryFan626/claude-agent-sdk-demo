/**
 * 示例 1: 最基础的子代理
 *
 * 学习目标：
 * 1. 理解子代理的基本结构
 * 2. 学习如何定义一个简单的子代理
 * 3. 观察主代理如何调用子代理
 */

import { query } from '@anthropic-ai/claude-agent-sdk';

async function basicSubagentExample() {
  console.log('=== 示例 1: 最基础的子代理 ===\n');

  const result = query({
    // 我们给主代理一个需要代码审查的任务
    prompt: "请审查这个项目的 package.json 文件，检查依赖版本是否合理",
    options: {
      // 学习阶段：自动允许常用工具
      permissionMode: "bypassPermissions",
      canUseTool: async (toolName) => {
        // 允许只读工具、WebSearch 和 Task（子代理）
        const allowedTools = ['Read', 'Grep', 'Glob', 'WebSearch', 'Task', 'Bash'];
        return allowedTools.includes(toolName);
      },
      // 定义一个简单的代码审查子代理
      agents: {
        // 子代理的名称
        'code-reviewer': {
          // description: 告诉主代理什么时候应该使用这个子代理
          description: '代码审查专家。用于审查代码质量、依赖和配置文件。',

          // prompt: 子代理的系统提示，定义它的角色和行为
          prompt: `你是一位经验丰富的代码审查专家。

审查代码时，你需要：
- 检查代码质量和最佳实践
- 识别潜在问题
- 提供具体的改进建议
- 保持友好和建设性的语气`,

          // 可选：指定使用的模型（默认继承主代理的模型）
          model: 'sonnet'
        }
      }
    }
  });

  // 处理返回的消息
  for await (const message of result) {
    // 处理助手的文本回复
    if (message.type === 'assistant' && message.message?.content) {
      const textBlocks = message.message.content
        .filter((block: any) => block.type === 'text')
        .map((block: any) => block.text)
        .join('');

      if (textBlocks) {
        console.log('📝 助手:', textBlocks);
      }

      // 显示工具使用
      const toolUses = message.message.content.filter((block: any) => block.type === 'tool_use');
      toolUses.forEach((tool: any) => {
        console.log('🔧 使用工具:', tool.name);
      });
    }

    // 显示最终结果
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
basicSubagentExample().catch(console.error);

/**
 * 关键点总结：
 *
 * 1. 子代理定义包含三个核心字段：
 *    - description: 主代理用来判断何时调用这个子代理
 *    - prompt: 子代理的系统提示（它的"身份"和"职责"）
 *    - model: (可选) 使用的模型
 *
 * 2. 主代理会：
 *    - 读取你的 prompt
 *    - 查看可用的子代理
 *    - 根据 description 自动决定是否调用子代理
 *
 * 3. 子代理的上下文是独立的：
 *    - 它只看到主代理传给它的任务
 *    - 完成后将结果返回给主代理
 *    - 不会污染主对话的上下文
 */

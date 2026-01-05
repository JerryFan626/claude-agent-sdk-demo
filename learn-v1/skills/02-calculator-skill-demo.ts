/**
 * 02-calculator-skill-demo.ts
 *
 * 中等难度的 Skill 示例
 * 学习目标：
 * - 理解更复杂的 skill description
 * - 观察 skill 如何处理不同类型的请求
 * - 学习如何设计多功能的 skill
 */

import { query, ClaudeAgentOptions } from '@anthropic-ai/claude-agent-sdk';

async function runCalculatorSkillDemo() {
  console.log('='.repeat(60));
  console.log('📚 Skill 学习 - 02: Calculator Skill (中等难度)');
  console.log('='.repeat(60));
  console.log();

  const options: ClaudeAgentOptions = {
    cwd: '/Users/jerry/Program/Temp/agent-sdk-demo',
    settingSources: ['user', 'project'],
    allowedTools: ['Skill', 'Read', 'Bash'],
    model: 'haiku',
  };

  console.log('✅ SDK 配置完成\n');

  // 多样化的测试用例
  const testCases = [
    {
      prompt: '计算 123 + 456',
      category: '基础算术',
    },
    {
      prompt: '250 的 15% 是多少？',
      category: '百分比计算',
    },
    {
      prompt: '计算 (100 + 50) * 2 - 30',
      category: '复杂表达式',
    },
    {
      prompt: '5 英里是多少公里？',
      category: '单位转换',
    },
    {
      prompt: '今天天气怎么样？',
      category: '非计算请求（对照组）',
    },
  ];

  for (let i = 0; i < testCases.length; i++) {
    const { prompt, category } = testCases[i];
    console.log(`\n📝 测试 ${i + 1}/${testCases.length}: ${category}`);
    console.log(`   提示: "${prompt}"`);
    console.log('-'.repeat(60));

    try {
      let skillInvoked = false;
      let skillName = '';
      let response = '';
      let toolCalls = 0;

      for await (const message of query(prompt, options)) {
        // 监控所有工具使用
        if (message.type === 'tool_use') {
          toolCalls++;
          console.log(`   🔧 工具调用 #${toolCalls}: ${message.tool}`);

          if (message.tool === 'Skill') {
            skillInvoked = true;
            skillName = message.skill || '未知';
            console.log(`   🎯 Calculator Skill 被触发！`);
          }
        }

        // 收集响应
        if (message.type === 'text') {
          response += message.text;
        }
      }

      console.log();
      if (skillInvoked) {
        console.log(`   ✅ Skill 执行: ${skillName}`);
        console.log(`   ✅ 总工具调用: ${toolCalls}`);
      } else {
        console.log(`   ℹ️  Skill 未触发 (预期: ${category === '非计算请求（对照组）' ? '是' : '否'})`);
      }

      console.log(`   📤 响应: ${response.substring(0, 150)}${response.length > 150 ? '...' : ''}`);

    } catch (error) {
      console.error(`   ❌ 错误: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  console.log();
  console.log('='.repeat(60));
  console.log('🎓 学习要点：');
  console.log('1. Description 中使用多个关键词提高触发精确度');
  console.log('   - "calculate, compute, solve, mathematical"');
  console.log('2. Skill 会根据请求内容自动判断是否相关');
  console.log('3. 非相关请求不会触发 skill（如天气查询）');
  console.log('4. 可以在一个 skill 中处理多种相关任务');
  console.log('5. 结构化的指令帮助 Claude 更好地执行任务');
  console.log('='.repeat(60));
}

// 运行示例
runCalculatorSkillDemo().catch(console.error);

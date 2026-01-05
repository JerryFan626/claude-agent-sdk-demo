/**
 * 01-hello-skill-demo.ts
 *
 * 最简单的 Skill 示例
 * 学习目标：
 * - 了解如何配置 SDK 以加载 skills
 * - 理解 skill 的自动触发机制
 * - 观察 skill 的执行过程
 */

import { query, ClaudeAgentOptions } from '@anthropic-ai/claude-agent-sdk';

async function runHelloSkillDemo() {
  console.log('='.repeat(60));
  console.log('📚 Skill 学习 - 01: 最简单的 Hello Skill');
  console.log('='.repeat(60));
  console.log();

  // 关键配置：必须设置 settingSources 来加载 skills
  const options: ClaudeAgentOptions = {
    cwd: '/Users/jerry/Program/Temp/agent-sdk-demo',

    // 🔑 关键设置：加载项目级别的 skills
    settingSources: ['user', 'project'],

    // 🔑 必须允许使用 Skill 工具
    allowedTools: ['Skill', 'Read', 'Bash'],

    // 使用 Haiku 模型以降低成本（对于简单任务）
    model: 'haiku',
  };

  console.log('✅ SDK 配置：');
  console.log('   - settingSources: [user, project]');
  console.log('   - allowedTools: [Skill, Read, Bash]');
  console.log('   - model: haiku');
  console.log();

  // 测试用例
  const testCases = [
    '你好！',
    'Hello!',
    '请问候我',
    '打个招呼吧',
  ];

  for (let i = 0; i < testCases.length; i++) {
    const prompt = testCases[i];
    console.log(`\n📝 测试 ${i + 1}/${testCases.length}: "${prompt}"`);
    console.log('-'.repeat(60));

    try {
      let toolUsed = false;
      let response = '';

      for await (const message of query(prompt, options)) {
        // 检查是否使用了 Skill 工具
        if (message.type === 'tool_use' && message.tool === 'Skill') {
          toolUsed = true;
          console.log('   🎯 Skill 被触发！');
          console.log(`   📦 Skill 名称: ${message.skill || '未知'}`);
        }

        // 收集响应文本
        if (message.type === 'text') {
          response += message.text;
        }
      }

      console.log();
      if (toolUsed) {
        console.log('   ✅ Skill 执行成功');
      } else {
        console.log('   ⚠️  Skill 未被触发（可能需要更具体的提示）');
      }

      console.log(`   📤 响应: ${response.substring(0, 100)}${response.length > 100 ? '...' : ''}`);

    } catch (error) {
      console.error(`   ❌ 错误: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  console.log();
  console.log('='.repeat(60));
  console.log('🎓 学习要点：');
  console.log('1. settingSources 必须包含 "project" 才能加载项目 skills');
  console.log('2. allowedTools 必须包含 "Skill" 才能使用 skills');
  console.log('3. Claude 根据 SKILL.md 的 description 决定何时触发');
  console.log('4. Skill 的触发是自动的，不需要显式调用');
  console.log('='.repeat(60));
}

// 运行示例
runHelloSkillDemo().catch(console.error);

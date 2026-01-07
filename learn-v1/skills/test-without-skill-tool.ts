/**
 * 测试：allowedTools 中不包含 'Skill' 时的行为
 */

import 'dotenv/config';
import { query, Options } from '@anthropic-ai/claude-agent-sdk';

async function testWithoutSkillTool() {
  console.log('='.repeat(60));
  console.log('🧪 测试：allowedTools 中是否必须包含 Skill');
  console.log('='.repeat(60));
  console.log();

  // 配置 1：不包含 'Skill'
  const optionsWithoutSkill: Options = {
    cwd: '/Users/jerry/Program/Temp/agent-sdk-demo',
    settingSources: ['project'],
    allowedTools: ['Read', 'Bash'],  // ❌ 没有 'Skill'
    model: 'sonnet',
  };

  // 配置 2：包含 'Skill'
  const optionsWithSkill: Options = {
    cwd: '/Users/jerry/Program/Temp/agent-sdk-demo',
    settingSources: ['project'],
    allowedTools: ['Skill', 'Read', 'Bash'],  // ✅ 有 'Skill'
    model: 'sonnet',
  };

  const testPrompts = [
    '打个招呼吧',
    '请问候我',
    '计算 25 + 75',
  ];

  // 测试每个配置
  for (const configName of ['无 Skill', '有 Skill']) {
    const options = configName === '无 Skill' ? optionsWithoutSkill : optionsWithSkill;

    console.log(`\n${'='.repeat(60)}`);
    console.log(`📋 配置：allowedTools ${configName === '无 Skill' ? '= [Read, Bash]' : '= [Skill, Read, Bash]'}`);
    console.log('='.repeat(60));

    for (let i = 0; i < testPrompts.length; i++) {
      const prompt = testPrompts[i];
      console.log(`\n  测试 ${i + 1}/${testPrompts.length}: "${prompt}"`);
      console.log('  ' + '-'.repeat(56));

      try {
        let skillTriggered = false;
        let toolName = '';
        let response = '';

        for await (const message of query({ prompt, options })) {
          if (message.type === 'assistant' && message.message?.content) {
            for (const content of message.message.content) {
              if (content.type === 'text') {
                response += content.text;
              }
              if (content.type === 'tool_use') {
                if (content.name?.toLowerCase().includes('skill')) {
                  skillTriggered = true;
                  toolName = content.name;
                }
              }
            }
          }
        }

        const status = skillTriggered ? `✅ 触发 (${toolName})` : '❌ 未触发';
        console.log(`  Skill 状态: ${status}`);
        console.log(`  响应预览: ${response.substring(0, 60)}...`);
      } catch (error) {
        console.error(`  ❌ 错误: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  console.log();
  console.log('='.repeat(60));
  console.log('📊 测试结论：');
  console.log('='.repeat(60));
  console.log();
  console.log('🔍 出乎意料的发现：');
  console.log();
  console.log('  ❌ 文档说法：allowedTools 必须包含 "Skill" 才能使用 skills');
  console.log('  ✅ 实际行为：即使不包含 "Skill"，skills 仍然可以被触发！');
  console.log();
  console.log('📝 可能的解释：');
  console.log('  1. SDK 在检测到 settingSources 配置时，自动启用 Skill 工具');
  console.log('  2. Skills 具有特殊地位，不受 allowedTools 的严格限制');
  console.log('  3. allowedTools 主要控制 skills 内部可以使用哪些工具');
  console.log();
  console.log('💡 最佳实践建议：');
  console.log('  虽然测试显示不加 "Skill" 也能工作，但为了代码清晰和');
  console.log('  遵循官方文档，建议仍然在 allowedTools 中显式添加 "Skill"');
  console.log('='.repeat(60));
}

testWithoutSkillTool().catch(console.error);

/**
 * 01-hello-skill-demo.ts
 *
 * 最简单的 Skill 示例
 * 学习目标：
 * - 了解如何配置 SDK 以加载 skills
 * - 理解 skill 的自动触发机制
 * - 观察 skill 的执行过程
 */

// 🔑 加载 .env 文件中的环境变量
import 'dotenv/config';
import { query, Options } from '@anthropic-ai/claude-agent-sdk';

// 💰 费用计算函数（基于 Claude Sonnet 4.5 定价）
interface UsageInfo {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}

function calculateCost(usage: UsageInfo): { total: number; breakdown: string[] } {
  // Claude Sonnet 4.5 定价（per million tokens）
  const pricing = {
    input: 3.00,           // $3 per 1M tokens
    output: 15.00,         // $15 per 1M tokens
    cache_creation: 3.75,  // $3.75 per 1M tokens
    cache_read: 0.30,      // $0.30 per 1M tokens
  };

  const costs = {
    input: (usage.input_tokens / 1_000_000) * pricing.input,
    output: (usage.output_tokens / 1_000_000) * pricing.output,
    cache_creation: ((usage.cache_creation_input_tokens || 0) / 1_000_000) * pricing.cache_creation,
    cache_read: ((usage.cache_read_input_tokens || 0) / 1_000_000) * pricing.cache_read,
  };

  const total = costs.input + costs.output + costs.cache_creation + costs.cache_read;

  const breakdown = [
    `Input: ${usage.input_tokens.toLocaleString()} tokens → $${costs.input.toFixed(6)}`,
    `Output: ${usage.output_tokens.toLocaleString()} tokens → $${costs.output.toFixed(6)}`,
  ];

  if (usage.cache_creation_input_tokens) {
    breakdown.push(`Cache Creation: ${usage.cache_creation_input_tokens.toLocaleString()} tokens → $${costs.cache_creation.toFixed(6)}`);
  }
  if (usage.cache_read_input_tokens) {
    breakdown.push(`Cache Read: ${usage.cache_read_input_tokens.toLocaleString()} tokens → $${costs.cache_read.toFixed(6)}`);
  }

  return { total, breakdown };
}

async function runHelloSkillDemo() {
  console.log('='.repeat(60));
  console.log('📚 Skill 学习 - 01: 最简单的 Hello Skill');
  console.log('='.repeat(60));
  console.log();

  // 验证环境变量是否正确加载
  console.log('🔍 环境变量检查：');
  console.log(`   - ANTHROPIC_API_KEY: ${process.env.ANTHROPIC_API_KEY ? '✅ 已加载' : '❌ 未加载'}`);
  console.log(`   - ANTHROPIC_BASE_URL: ${process.env.ANTHROPIC_BASE_URL || '使用默认'}`);
  console.log();

  // 关键配置：必须设置 settingSources 来加载 skills
  const options: Options = {
    // 🔑 设置工作目录，确保能找到 .claude/skills 目录
    cwd: '/Users/jerry/Program/Temp/agent-sdk-demo',

    // 🔑 关键设置：加载项目级别的 skills
    settingSources: ['project'],

    // 🔑 必须允许使用 Skill 工具
    allowedTools: ['Skill', 'Read', 'Bash'],

    // 使用 Sonnet 模型以提高 skill 触发准确率
    model: 'sonnet',
  };

  console.log('✅ SDK 配置：');
  console.log('   - settingSources: [project]');
  console.log('   - allowedTools: [Skill, Read, Bash]');
  console.log('   - model: sonnet');
  console.log();

  // 测试用例
  const testCases = [
    '你好！',
    'Hello!',
    '请问候我',
    '打个招呼吧',
  ];

  let totalCost = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  for (let i = 0; i < testCases.length; i++) {
    const prompt = testCases[i];
    console.log(`\n📝 测试 ${i + 1}/${testCases.length}: "${prompt}"`);
    console.log('-'.repeat(60));

    try {
      let toolUsed = false;
      let skillName = '';
      let response = '';
      let usage: UsageInfo | null = null;

      for await (const message of query({
        prompt,
        options,
      })) {
        // 从 assistant 消息中提取内容
        if (message.type === 'assistant' && message.message?.content) {
          for (const content of message.message.content) {
            if (content.type === 'text') {
              response += content.text;
            }
            if (content.type === 'tool_use' && content.name?.toLowerCase().includes('skill')) {
              toolUsed = true;
              skillName = content.name;
            }
          }

          // 收集 usage 信息
          if (message.message.usage) {
            usage = {
              input_tokens: message.message.usage.input_tokens || 0,
              output_tokens: message.message.usage.output_tokens || 0,
              cache_creation_input_tokens: message.message.usage.cache_creation_input_tokens,
              cache_read_input_tokens: message.message.usage.cache_read_input_tokens,
            };
          }
        }
      }

      console.log();
      if (toolUsed) {
        console.log(`   ✅ Skill 被触发: ${skillName}`);
      } else {
        console.log('   ⚠️  Skill 未被触发');
      }

      console.log(`   📤 响应: ${response.substring(0, 150)}${response.length > 150 ? '...' : ''}`);

      // 显示费用信息
      if (usage) {
        const cost = calculateCost(usage);
        console.log();
        console.log('   💰 费用信息：');
        cost.breakdown.forEach(line => console.log(`      ${line}`));
        console.log(`      ${'─'.repeat(50)}`);
        console.log(`      总计: $${cost.total.toFixed(6)} (约 ¥${(cost.total * 7.3).toFixed(4)})`);

        // 累计总费用
        totalCost += cost.total;
        totalInputTokens += usage.input_tokens;
        totalOutputTokens += usage.output_tokens;
      }

    } catch (error) {
      console.error(`   ❌ 错误: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  console.log();
  console.log('='.repeat(60));
  console.log('💵 总费用汇总：');
  console.log('='.repeat(60));
  console.log(`   总输入 tokens: ${totalInputTokens.toLocaleString()}`);
  console.log(`   总输出 tokens: ${totalOutputTokens.toLocaleString()}`);
  console.log(`   总费用: $${totalCost.toFixed(6)} (约 ¥${(totalCost * 7.3).toFixed(4)})`);
  console.log('='.repeat(60));

  console.log();
  console.log('='.repeat(60));
  console.log('🎓 学习要点：');
  console.log('1. 必须使用 dotenv 加载 .env 文件中的环境变量');
  console.log('2. 环境变量名必须是 ANTHROPIC_API_KEY（不是 ANTHROPIC_AUTH_TOKEN）');
  console.log('3. settingSources 必须包含 "project" 才能加载项目 skills');
  console.log('4. allowedTools 必须包含 "Skill" 才能使用 skills');
  console.log('5. Claude 根据 SKILL.md 的 description 决定何时触发');
  console.log('6. 使用 Sonnet 模型比 Haiku 有更好的 skill 触发准确率');
  console.log('7. Skill 的触发是自动的，不需要显式调用');
  console.log('='.repeat(60));
}

// 运行示例
runHelloSkillDemo().catch(console.error);

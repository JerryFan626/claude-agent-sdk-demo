/**
 * 03-file-processor-skill-demo.ts
 *
 * 高级 Skill 示例
 * 学习目标：
 * - 理解复杂 skill 的结构
 * - 学习如何使用辅助资源文件
 * - 观察 skill 如何组合多个工具
 * - 掌握错误处理和性能考虑
 */

import { query, ClaudeAgentOptions } from '@anthropic-ai/claude-agent-sdk';
import { writeFileSync } from 'fs';
import { join } from 'path';

async function prepareTestFiles() {
  console.log('📝 准备测试文件...\n');

  const testDir = '/Users/jerry/Program/Temp/agent-sdk-demo/learn-v1/skills';

  // 创建测试文本文件
  const sampleText = `Hello World
This is a test file for the file processor skill.
It contains multiple lines.
Some lines have numbers: 123, 456, 789
And some have email addresses: test@example.com, user@domain.org
Error: Connection timeout
Warning: Low memory
Info: Task completed
Error: Invalid credentials
Total count: 42`;

  writeFileSync(join(testDir, 'sample.txt'), sampleText);

  // 创建测试 CSV 文件
  const sampleCSV = `name,age,email
John Doe,25,john@example.com
Jane Smith,30,jane@example.com
Bob Johnson,22,bob@example.com
Alice Williams,28,alice@example.com`;

  writeFileSync(join(testDir, 'sample.csv'), sampleCSV);

  console.log('✅ 测试文件创建完成');
  console.log(`   - ${testDir}/sample.txt`);
  console.log(`   - ${testDir}/sample.csv`);
  console.log();
}

async function runFileProcessorSkillDemo() {
  console.log('='.repeat(70));
  console.log('📚 Skill 学习 - 03: File Processor Skill (高级)');
  console.log('='.repeat(70));
  console.log();

  // 准备测试文件
  await prepareTestFiles();

  const options: ClaudeAgentOptions = {
    cwd: '/Users/jerry/Program/Temp/agent-sdk-demo',
    settingSources: ['user', 'project'],

    // 📝 注意：这个 skill 需要更多工具
    allowedTools: ['Skill', 'Read', 'Write', 'Grep', 'Glob', 'Bash'],

    // 使用更强大的模型处理复杂任务
    model: 'sonnet',
  };

  console.log('✅ SDK 配置：');
  console.log('   - 模型: sonnet (更适合复杂任务)');
  console.log('   - 工具: Skill, Read, Write, Grep, Glob, Bash');
  console.log();

  const testCases = [
    {
      prompt: '分析 learn-v1/skills/sample.txt 文件，给我统计信息',
      category: '基础文件统计',
      expectedSkill: true,
    },
    {
      prompt: '在 learn-v1/skills/sample.txt 中查找所有的错误信息',
      category: '模式查找',
      expectedSkill: true,
    },
    {
      prompt: '从 learn-v1/skills/sample.txt 中提取所有邮箱地址',
      category: '数据提取',
      expectedSkill: true,
    },
    {
      prompt: '分析 learn-v1/skills/sample.csv 文件的结构',
      category: 'CSV 文件分析',
      expectedSkill: true,
    },
  ];

  for (let i = 0; i < testCases.length; i++) {
    const { prompt, category, expectedSkill } = testCases[i];
    console.log(`\n${'='.repeat(70)}`);
    console.log(`📝 测试 ${i + 1}/${testCases.length}: ${category}`);
    console.log(`   提示: "${prompt}"`);
    console.log('-'.repeat(70));

    try {
      let skillInvoked = false;
      let toolsUsed: string[] = [];
      let response = '';

      for await (const message of query({
        prompt,
        options,
      })) {
        // 跟踪所有工具调用
        if (message.type === 'tool_use') {
          const toolName = message.tool_name || 'unknown';
          if (!toolsUsed.includes(toolName)) {
            toolsUsed.push(toolName);
          }

          if (toolName.includes('skill')) {
            skillInvoked = true;
            console.log(`   🎯 File Processor Skill 被触发！`);
            console.log(`   📦 Skill: ${toolName}`);
          } else {
            console.log(`   🔧 工具调用: ${toolName}`);
          }
        }

        // 显示工具结果的摘要
        if (message.type === 'tool_result') {
          const preview = String(message.result || '').substring(0, 80);
          console.log(`   📊 结果预览: ${preview}${String(message.result || '').length > 80 ? '...' : ''}`);
        }

        // 收集最终响应
        if (message.type === 'text') {
          response += message.text;
        }
      }

      console.log();
      console.log('   ' + '─'.repeat(66));
      console.log(`   ✅ Skill 触发: ${skillInvoked ? '是' : '否'} (预期: ${expectedSkill ? '是' : '否'})`);
      console.log(`   🔧 使用的工具: ${toolsUsed.join(', ')}`);
      console.log(`   📤 最终响应:\n`);

      // 格式化输出响应
      const lines = response.split('\n');
      lines.forEach(line => {
        console.log(`      ${line}`);
      });

    } catch (error) {
      console.error(`   ❌ 错误: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  console.log();
  console.log('='.repeat(70));
  console.log('🎓 学习要点：');
  console.log();
  console.log('1. 📁 复杂 Skill 的结构');
  console.log('   - 主文件: SKILL.md (核心指令和流程)');
  console.log('   - 辅助文件: supported-formats.md, advanced-examples.md');
  console.log('   - Claude 可以读取 skill 目录中的所有文件');
  console.log();
  console.log('2. 🔧 工具组合使用');
  console.log('   - Read: 读取文件内容');
  console.log('   - Grep: 搜索模式和关键词');
  console.log('   - Bash: 执行系统命令（如 wc, file）');
  console.log('   - Glob: 查找匹配的文件');
  console.log();
  console.log('3. 📝 详细的 Description');
  console.log('   - 包含所有主要功能关键词');
  console.log('   - 描述支持的操作类型');
  console.log('   - 使用动词增强匹配度');
  console.log();
  console.log('4. 🏗️ 结构化的文档');
  console.log('   - 清晰的章节划分');
  console.log('   - 详细的处理流程');
  console.log('   - 具体的使用示例');
  console.log('   - 错误处理指导');
  console.log();
  console.log('5. 🎯 适当的模型选择');
  console.log('   - 简单任务: haiku (快速、便宜)');
  console.log('   - 复杂任务: sonnet (更强大、更准确)');
  console.log('   - 关键任务: opus (最强大、最昂贵)');
  console.log('='.repeat(70));
}

// 运行示例
runFileProcessorSkillDemo().catch(console.error);

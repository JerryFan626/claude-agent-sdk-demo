/**
 * 示例 5: 动态配置子代理
 *
 * 学习目标：
 * 1. 根据运行时条件动态创建子代理
 * 2. 理解高级配置模式
 * 3. 学习实际应用场景
 */

import { query, type AgentDefinition } from '@anthropic-ai/claude-agent-sdk';

// 工具函数：根据安全等级创建审查代理
function createSecurityReviewer(level: 'basic' | 'strict' | 'paranoid'): AgentDefinition {
  const configs = {
    basic: {
      model: 'haiku' as const,
      prompt: `你是代码安全审查员（基础模式）。

检查常见安全问题：
- 明显的 SQL 注入
- XSS 漏洞
- 硬编码的密钥

快速扫描，关注高风险问题。`,
      description: '基础安全审查。快速检查常见安全问题。'
    },
    strict: {
      model: 'sonnet' as const,
      prompt: `你是代码安全审查员（严格模式）。

全面检查：
- 所有 OWASP Top 10 问题
- 输入验证
- 认证和授权
- 数据加密
- 依赖漏洞

提供详细的安全报告和修复建议。`,
      description: '严格安全审查。全面检查所有安全方面。'
    },
    paranoid: {
      model: 'opus' as const,
      prompt: `你是首席安全官（偏执模式）。

极其严格的审查：
- 所有可能的安全威胁
- 供应链安全
- 零信任架构
- 威胁建模
- 合规性检查
- 密码学实践

假设系统会被攻击，找出所有可能的漏洞。`,
      description: '偏执级安全审查。假设威胁无处不在。'
    }
  };

  const config = configs[level];
  return {
    description: config.description,
    prompt: config.prompt,
    tools: ['Read', 'Grep', 'Glob', 'Bash'],
    model: config.model
  };
}

// 工具函数：根据项目类型创建代码审查代理
function createCodeReviewer(projectType: 'frontend' | 'backend' | 'fullstack'): AgentDefinition {
  const basePrompt = '你是资深代码审查专家。\n\n';

  const typeSpecificPrompts = {
    frontend: `专注领域：前端代码

重点检查：
- React/Vue 最佳实践
- 组件设计
- 状态管理
- 性能优化（渲染、打包）
- 可访问性
- CSS 和样式`,

    backend: `专注领域：后端代码

重点检查：
- API 设计
- 数据库查询优化
- 错误处理
- 日志和监控
- 并发处理
- 资源管理`,

    fullstack: `专注领域：全栈代码

均衡检查：
- 前后端最佳实践
- API 契约
- 数据流
- 性能优化
- 安全性
- 整体架构`
  };

  return {
    description: `${projectType} 代码审查专家。专注于 ${projectType} 开发的最佳实践。`,
    prompt: basePrompt + typeSpecificPrompts[projectType],
    tools: ['Read', 'Grep', 'Glob'],
    model: 'sonnet'
  };
}

// 工具函数：根据环境创建测试代理
function createTestAgent(environment: 'development' | 'ci' | 'production'): AgentDefinition {
  const configs = {
    development: {
      prompt: `你是开发环境测试助手。

策略：
- 运行快速单元测试
- 跳过慢速集成测试
- 提供即时反馈
- 失败时显示详细错误

目标：快速迭代。`,
      tools: ['Bash', 'Read', 'Grep'] as const
    },
    ci: {
      prompt: `你是 CI/CD 测试协调器。

策略：
- 运行完整测试套件
- 生成覆盖率报告
- 检查测试稳定性
- 记录所有失败

目标：确保质量门禁。`,
      tools: ['Bash', 'Read', 'Grep', 'Write'] as const
    },
    production: {
      prompt: `你是生产环境测试验证器。

策略：
- 运行冒烟测试
- 验证关键路径
- 检查性能基线
- 监控错误率

目标：验证部署成功。`,
      tools: ['Bash', 'Read'] as const
    }
  };

  const config = configs[environment];
  return {
    description: `${environment} 环境的测试代理`,
    prompt: config.prompt,
    tools: config.tools,
    model: 'haiku'
  };
}

// 主函数：动态配置示例
async function dynamicConfigExample() {
  console.log('=== 示例 5: 动态配置子代理 ===\n');

  // 模拟运行时配置
  const runtime = {
    securityLevel: 'strict' as const,
    projectType: 'fullstack' as const,
    environment: 'ci' as const,
    enablePerformanceCheck: true
  };

  console.log('📋 运行时配置：');
  console.log(`   安全等级: ${runtime.securityLevel}`);
  console.log(`   项目类型: ${runtime.projectType}`);
  console.log(`   环境: ${runtime.environment}`);
  console.log(`   性能检查: ${runtime.enablePerformanceCheck ? '启用' : '禁用'}\n`);

  // 动态构建代理配置
  const agents: Record<string, AgentDefinition> = {
    'security-reviewer': createSecurityReviewer(runtime.securityLevel),
    'code-reviewer': createCodeReviewer(runtime.projectType),
    'test-agent': createTestAgent(runtime.environment)
  };

  // 条件添加性能代理
  if (runtime.enablePerformanceCheck) {
    agents['performance-optimizer'] = {
      description: '性能优化专家。识别和优化性能瓶颈。',
      prompt: `你是性能优化专家。

分析：
- 算法复杂度
- 内存使用
- I/O 操作
- 数据库查询
- 网络请求

提供具体的优化建议。`,
      tools: ['Read', 'Grep', 'Glob', 'Bash'],
      model: 'sonnet'
    };
  }

  const result = query({
    prompt: `请对这个项目进行全面评估，包括代码质量、安全性、测试和性能。`,
    options: {
      permissionMode: "acceptEdits",
      canUseTool: async (toolName) => {
        const allowedTools = ['Read', 'Grep', 'Glob', 'WebSearch', 'Task', 'Bash'];
        return allowedTools.includes(toolName);
      },
      agents
    }
  });

  // 处理结果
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
dynamicConfigExample().catch(console.error);

/**
 * 动态配置的实际应用场景：
 *
 * 1. 基于环境的配置：
 *    - 开发环境：快速反馈，详细错误
 *    - CI/CD：完整检查，生成报告
 *    - 生产：最小侵入，关键验证
 *
 * 2. 基于用户角色：
 *    - 初级开发：友好提示，详细解释
 *    - 高级开发：简洁输出，高级选项
 *    - 安全团队：深度扫描，合规检查
 *
 * 3. 基于项目特征：
 *    - 项目大小（小/中/大）调整并行度
 *    - 技术栈选择专业代理
 *    - 安全要求调整审查强度
 *
 * 4. 基于任务类型：
 *    - PR 审查：质量 + 测试
 *    - 部署前：安全 + 性能
 *    - 重构：架构 + 测试覆盖
 *
 * 高级技巧：
 *
 * 1. 配置继承：
 *    const baseConfig = { ... };
 *    const prodConfig = { ...baseConfig, model: 'opus' };
 *
 * 2. 配置组合：
 *    const agents = {
 *      ...securityAgents,
 *      ...performanceAgents,
 *      ...(needsCompliance ? complianceAgents : {})
 *    };
 *
 * 3. 配置验证：
 *    确保必需的代理存在
 *    验证工具组合的合理性
 *    检查模型选择的成本
 *
 * 实验建议：
 * - 修改 runtime 配置，观察代理行为变化
 * - 添加自己的配置函数
 * - 尝试根据文件类型动态选择代理
 * - 实现配置预设（presets）系统
 */

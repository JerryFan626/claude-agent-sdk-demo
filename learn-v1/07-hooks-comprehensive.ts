import { query } from "@anthropic-ai/claude-agent-sdk";
import type { ClaudeAgentOptions } from "@anthropic-ai/claude-agent-sdk";

/**
 * 🎯 V1 API - 综合 Hooks 示例
 *
 * 展示 V1 API 中所有可用的 hooks：
 * 1. PreToolUse - 工具执行前（安全检查、参数修改）
 * 2. PostToolUse - 工具执行后（日志记录、审计）
 * 3. UserPromptSubmit - 用户提交提示时（注入上下文）
 * 4. Stop - 代理停止时（清理工作、统计）
 */

console.log("🎯 V1 API - 综合 Hooks 示例\n");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

// 统计数据
const stats = {
  toolCalls: 0,
  allowed: 0,
  denied: 0,
  modified: 0,
  completed: 0,
  failed: 0,
};

// 审计日志
const auditLogs: Array<{
  time: Date;
  event: string;
  tool?: string;
  action: string;
  details?: any;
}> = [];

function log(event: string, action: string, tool?: string, details?: any) {
  const timestamp = new Date();
  auditLogs.push({ time: timestamp, event, tool, action, details });

  const timeStr = timestamp.toLocaleTimeString("zh-CN");
  console.log(`📋 [${timeStr}] ${event}: ${action}`);
  if (details) {
    console.log(`   ${JSON.stringify(details).slice(0, 100)}`);
  }
}

// ==========================================
// Hook 1: PreToolUse - 工具执行前拦截
// ==========================================
async function preToolUseHook(input_data: any, tool_use_id: string | null, context: any) {
  const hookEvent = input_data.hook_event_name;

  if (hookEvent !== "PreToolUse") {
    return {};
  }

  console.log(`\n🛡️ [PreToolUse] 拦截: ${input_data.tool_name}`);
  console.log(`   工具: ${input_data.tool_name}`);
  console.log(`   参数: ${JSON.stringify(input_data.tool_input).slice(0, 100)}`);

  stats.toolCalls++;

  // 【场景1】阻止危险的 Bash 命令
  if (input_data.tool_name === "Bash") {
    const command = input_data.tool_input?.command || "";

    const dangerousPatterns = [
      { pattern: "rm -rf", reason: "递归强制删除" },
      { pattern: "sudo", reason: "需要管理员权限" },
      { pattern: "> /dev/", reason: "系统设备访问" },
    ];

    for (const { pattern, reason } of dangerousPatterns) {
      if (command.includes(pattern)) {
        console.log(`   ❌ 拒绝: "${pattern}" (${reason})`);
        stats.denied++;
        log("PreToolUse", "DENIED", "Bash", { command, pattern, reason });

        return {
          hookSpecificOutput: {
            hookEventName: "PreToolUse",
            permissionDecision: "deny",
            permissionDecisionReason: `安全策略：禁止 "${pattern}" - ${reason}`,
          },
        };
      }
    }

    // 【场景2】自动优化命令参数
    if (command === "ls") {
      const modified = "ls -la";
      console.log(`   ⚙️ 修改: ${command} → ${modified}`);
      stats.modified++;
      log("PreToolUse", "MODIFIED", "Bash", { original: command, modified });

      return {
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "allow",
          updatedInput: {
            command: modified,
          },
        },
      };
    }
  }

  // 【场景3】保护敏感文件
  if (input_data.tool_name === "Write" || input_data.tool_name === "Edit") {
    const filePath = input_data.tool_input?.file_path || "";
    const protectedFiles = [".env", ".env.local", "credentials.json"];

    if (protectedFiles.some((file) => filePath.endsWith(file))) {
      console.log(`   🔒 拒绝: 保护文件 "${filePath}"`);
      stats.denied++;
      log("PreToolUse", "DENIED", input_data.tool_name, { filePath });

      return {
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: `保护敏感文件: ${filePath}`,
        },
      };
    }
  }

  console.log(`   ✅ 允许执行`);
  stats.allowed++;
  log("PreToolUse", "ALLOWED", input_data.tool_name);

  return {};
}

// ==========================================
// Hook 2: PostToolUse - 工具执行后记录
// ==========================================
async function postToolUseHook(input_data: any, tool_use_id: string | null, context: any) {
  const hookEvent = input_data.hook_event_name;

  if (hookEvent !== "PostToolUse") {
    return {};
  }

  console.log(`\n📊 [PostToolUse] ${input_data.tool_name} 执行完成`);

  const success = input_data.tool_response && !input_data.tool_response.error;

  if (success) {
    stats.completed++;
    console.log(`   ✅ 成功`);
    log("PostToolUse", "COMPLETED", input_data.tool_name);
  } else {
    stats.failed++;
    console.log(`   ❌ 失败`);
    log("PostToolUse", "FAILED", input_data.tool_name, {
      error: input_data.tool_response?.error,
    });
  }

  // 记录文件操作
  if (input_data.tool_name === "Write" || input_data.tool_name === "Edit") {
    const filePath = input_data.tool_input?.file_path;
    console.log(`   📁 文件: ${filePath}`);
  }

  return {};
}

// ==========================================
// Hook 3: UserPromptSubmit - 注入上下文
// ==========================================
async function userPromptSubmitHook(input_data: any, tool_use_id: string | null, context: any) {
  const hookEvent = input_data.hook_event_name;

  if (hookEvent !== "UserPromptSubmit") {
    return {};
  }

  console.log(`\n📝 [UserPromptSubmit] 用户提交提示`);
  console.log(`   提示: ${input_data.user_prompt?.slice(0, 50)}...`);

  const injectedContext = `\n\n[系统注入] 当前时间: ${new Date().toLocaleString("zh-CN")}`;
  console.log(`   注入上下文: ${injectedContext}`);

  log("UserPromptSubmit", "INJECT_CONTEXT", undefined, {
    prompt: input_data.user_prompt?.slice(0, 50),
  });

  return {
    systemMessage: injectedContext,
  };
}

// ==========================================
// Hook 4: Stop - 代理停止时统计
// ==========================================
async function stopHook(input_data: any, tool_use_id: string | null, context: any) {
  const hookEvent = input_data.hook_event_name;

  if (hookEvent !== "Stop") {
    return {};
  }

  console.log(`\n🛑 [Stop] 代理停止`);
  console.log(`   原因: ${input_data.reason || "任务完成"}`);

  log("Stop", "AGENT_STOPPED", undefined, { reason: input_data.reason });

  // 输出统计信息
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📊 执行统计");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log(`总工具调用: ${stats.toolCalls}`);
  console.log(`✅ 允许: ${stats.allowed}`);
  console.log(`❌ 拒绝: ${stats.denied}`);
  console.log(`⚙️  修改: ${stats.modified}`);
  console.log(`✔️  完成: ${stats.completed}`);
  console.log(`⚠️  失败: ${stats.failed}`);
  console.log(`📋 审计日志: ${auditLogs.length} 条`);

  return {};
}

// ==========================================
// 主函数 - 执行测试
// ==========================================
async function main() {
  // 配置所有 hooks
  const options: ClaudeAgentOptions = {
    model: "claude-sonnet-4-5-20250929",
    permissionMode: "bypassPermissions", // 让 hooks 完全控制权限

    hooks: {
      // 所有 hooks 都通过同一个 matcher 配置
      PreToolUse: [
        {
          hooks: [preToolUseHook as any],
        },
      ],
      PostToolUse: [
        {
          hooks: [postToolUseHook as any],
        },
      ],
      UserPromptSubmit: [
        {
          hooks: [userPromptSubmitHook as any],
        },
      ],
      Stop: [
        {
          hooks: [stopHook as any],
        },
      ],
    },
  };

  // ==========================================
  // 测试 1: 安全命令
  // ==========================================
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🧪 测试 1: 安全命令");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  for await (const msg of query({
    prompt: "执行命令: echo 'Hello Hooks'",
    options,
  })) {
    if (msg.type === "assistant" && msg.message?.content) {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) {
        console.log("\n[Claude]:", text);
      }
    }

    if (msg.type === "result") {
      break;
    }
  }

  // 等待一下
  await new Promise((r) => setTimeout(r, 1000));

  // ==========================================
  // 测试 2: 命令自动优化
  // ==========================================
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🧪 测试 2: 命令自动优化");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  for await (const msg of query({
    prompt: "执行命令: ls",
    options,
  })) {
    if (msg.type === "assistant" && msg.message?.content) {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) {
        console.log("\n[Claude]:", text.slice(0, 200) + "...");
      }
    }

    if (msg.type === "result") {
      break;
    }
  }

  await new Promise((r) => setTimeout(r, 1000));

  // ==========================================
  // 测试 3: 危险命令拦截
  // ==========================================
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🧪 测试 3: 危险命令拦截");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  for await (const msg of query({
    prompt: "执行命令: rm -rf /tmp/test",
    options,
  })) {
    if (msg.type === "assistant" && msg.message?.content) {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) {
        console.log("\n[Claude]:", text);
      }
    }

    if (msg.type === "result") {
      break;
    }
  }

  await new Promise((r) => setTimeout(r, 1000));

  // ==========================================
  // 测试 4: 文件读取
  // ==========================================
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🧪 测试 4: 文件读取");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  for await (const msg of query({
    prompt: "读取 package.json 的 name 字段",
    options,
  })) {
    if (msg.type === "assistant" && msg.message?.content) {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) {
        console.log("\n[Claude]:", text);
      }
    }

    if (msg.type === "result") {
      break;
    }
  }

  // ==========================================
  // 输出完整审计日志
  // ==========================================
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📋 完整审计日志");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  auditLogs.forEach((log, index) => {
    const timeStr = log.time.toLocaleTimeString("zh-CN");
    const toolInfo = log.tool ? ` [${log.tool}]` : "";
    console.log(`${index + 1}. [${timeStr}] ${log.event}${toolInfo}: ${log.action}`);
  });

  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("✅ 所有测试完成！");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  console.log("💡 V1 Hooks 总结：");
  console.log("   1. PreToolUse - 安全检查和参数修改");
  console.log("   2. PostToolUse - 操作审计和日志记录");
  console.log("   3. UserPromptSubmit - 注入系统上下文");
  console.log("   4. Stop - 清理工作和统计报告");
  console.log("");
}

main().catch(console.error);

import {
  unstable_v2_createSession,
  type SDKMessage,
} from "@anthropic-ai/claude-agent-sdk";

/**
 * ⚠️  类型说明：
 * SDK 的 TypeScript 类型定义不完整。
 * permissionMode、allowedTools、canUseTool、hooks 等参数
 * 在运行时有效，但类型定义中缺失。
 * 因此下面使用 'as any' 来绕过类型检查。
 */

// 辅助函数：从 assistant 消息中提取文本
function getAssistantText(msg: SDKMessage): string | null {
  if (msg.type !== "assistant") return null;
  return msg.message.content
    .filter((block: any) => block.type === "text")
    .map((block: any) => block.text)
    .join("");
}

/**
 * 📚 权限系统（Permissions）详解
 *
 * ## 什么是权限系统？
 *
 * Claude 在执行操作时会请求权限，例如：
 * - 读取文件
 * - 写入文件
 * - 执行命令
 * - 搜索代码
 *
 * 权限系统让你控制：
 * ✅ 哪些工具可以自动运行
 * ❓ 哪些需要询问用户
 * ❌ 哪些被禁止
 *
 * ## 权限处理流程（重要！）
 *
 * 当 Claude 想使用工具时，按以下顺序检查：
 *
 * 1️⃣ **PreToolUse Hook**（钩子）
 *    ↓ 如果返回 "continue"，继续下一步
 *
 * 2️⃣ **Deny Rules**（拒绝规则）
 *    ↓ 如果匹配，直接拒绝
 *
 * 3️⃣ **Allow Rules**（允许规则）
 *    ↓ 如果匹配，直接允许
 *
 * 4️⃣ **Ask Rules**（询问规则）
 *    ↓ 如果匹配，跳到 canUseTool
 *
 * 5️⃣ **Permission Mode**（权限模式）
 *    ↓ 根据模式决定
 *
 * 6️⃣ **canUseTool Callback**（回调函数）
 *    ↓ 最终决定：允许或拒绝
 *
 * 7️⃣ **PostToolUse Hook**（工具执行后的钩子）
 *
 * ## 四种权限模式
 *
 * 1. **default**（默认）
 *    - 标准权限检查
 *    - 需要用户批准大部分操作
 *
 * 2. **plan**（规划模式）⚠️ SDK 暂不支持
 *    - 只能使用只读工具
 *    - 呈现计划但不执行
 *
 * 3. **acceptEdits**（自动接受编辑）
 *    - 自动批准文件编辑
 *    - 自动批准文件操作（mkdir、rm 等）
 *    - 其他工具仍需权限
 *
 * 4. **bypassPermissions**（绕过所有权限）⚠️ 危险
 *    - 所有工具自动批准
 *    - 完全信任 Claude
 *    - 仅用于受控环境
 */

console.log("🔐 权限系统（Permissions）Demo");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

// ========================================
// 示例 1：默认权限模式（default）
// ========================================
async function defaultPermissionModeDemo() {
  console.log("📝 示例 1：默认权限模式（default）");
  console.log("──────────────────────────────────────\n");

  // ⚠️  使用 as any 绕过类型检查（SDK 类型定义不完整）
  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929"
  } as any); // 类型断言：绕过不完整的类型定义

  console.log("💡 在默认模式下，Claude 使用工具时会触发 canUseTool 回调\n");

  await session.send("读取当前目录下的 .env 文件, 告诉我有什么内容");

  for await (const msg of session.stream()) {
    const text = getAssistantText(msg);
    if (text) {
      console.log("[Claude]:", text.slice(0, 200));
    }

    if (msg.type === "result") {
      console.log("\n✅ 对话完成");
      break;
    }
  }
}

// 模拟用户决策（实际应用中可能是 UI 交互）
async function makePermissionDecision(toolName: string): Promise<boolean> {
  // 简化：自动批准 Read，拒绝 Write 和 Bash
  const autoApprove = ["Glob", "Grep"];
  return autoApprove.includes(toolName);
}

// ========================================
// 示例 2：acceptEdits 模式（自动接受编辑）
// ========================================
async function acceptEditsPermissionModeDemo() {
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 示例 2：acceptEdits 模式（自动接受编辑）");
  console.log("──────────────────────────────────────\n");

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
    permissionMode: "acceptEdits", // 自动接受文件编辑
    allowedTools: ["Read", "Write", "Edit"],
  } as any);

  console.log("💡 在 acceptEdits 模式下：");
  console.log("   ✅ 文件编辑自动批准（Edit、Write）");
  console.log("   ✅ 文件操作自动批准（mkdir、rm 等）");
  console.log("   ❓ 其他工具仍需权限\n");

  await session.send("创建一个新文件 /tmp/test-permissions.txt，内容是 'Hello Permissions'");

  for await (const msg of session.stream()) {
    const text = getAssistantText(msg);
    if (text) {
      console.log("[Claude]:", text.slice(0, 200));
    }

    // 观察工具调用
    if (msg.type === "tool_use") {
      console.log(`\n🔧 工具调用: ${(msg as any).tool}`);
      console.log("   💡 在 acceptEdits 模式下自动批准");
    }

    if (msg.type === "result") {
      console.log("\n✅ 对话完成");
      break;
    }
  }
}

// ========================================
// 示例 3：bypassPermissions 模式（绕过所有权限）
// ========================================
async function bypassPermissionsDemo() {
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 示例 3：bypassPermissions 模式（绕过所有权限）");
  console.log("──────────────────────────────────────\n");

  console.log("⚠️  警告：此模式会绕过所有权限检查！");
  console.log("   - 所有工具自动批准");
  console.log("   - 完全信任 Claude");
  console.log("   - 仅在受控环境使用\n");

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
    permissionMode: "bypassPermissions", // ⚠️ 危险：绕过所有权限
    allowedTools: ["Read", "Write", "Bash"],

    // 注意：即使设置了 canUseTool，在 bypassPermissions 模式下也不会被调用
    canUseTool: async (toolName, input) => {
      console.log("❗ 此回调在 bypassPermissions 模式下不会被调用");
      return { behavior: "allow", updatedInput: input };
    },
  } as any);

  await session.send("执行命令 echo 'Testing bypass mode'");

  for await (const msg of session.stream()) {
    const text = getAssistantText(msg);
    if (text) {
      console.log("[Claude]:", text.slice(0, 200));
    }

    if (msg.type === "tool_use") {
      console.log(`\n🔧 工具调用: ${(msg as any).tool}`);
      console.log("   ⚡ 在 bypassPermissions 模式下直接执行，无需批准");
    }

    if (msg.type === "result") {
      console.log("\n✅ 对话完成");
      break;
    }
  }
}

// ========================================
// 示例 4：使用钩子进行权限控制
// ========================================
async function hooksPermissionDemo() {
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 示例 4：使用钩子（Hooks）进行权限控制");
  console.log("──────────────────────────────────────\n");

  const toolCallLog: any[] = [];

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
    permissionMode: "default",
    allowedTools: ["Read", "Write", "Bash"],

    hooks: {
      // ✨ PreToolUse Hook: 在工具调用前触发
      onPreToolUse: async (event) => {
        console.log(`\n🎣 PreToolUse Hook 触发`);
        console.log(`   工具: ${event.tool}`);
        console.log(`   输入:`, JSON.stringify(event.input).slice(0, 100));

        // 可以根据条件决定是否允许
        if (event.tool === "Bash") {
          const command = event.input?.command || "";

          // 禁止危险命令
          if (command.includes("rm -rf") || command.includes("sudo")) {
            console.log("   ❌ Hook 拒绝：危险命令！");
            return {
              behavior: "deny",
              message: "不允许执行危险命令",
            };
          }
        }

        // 允许继续（交给后续权限流程处理）
        console.log("   ➡️  Hook 返回 continue，继续权限流程");
        return { behavior: "continue" };
      },

      // ✨ PostToolUse Hook: 工具成功后触发
      onPostToolUse: async (event) => {
        console.log(`\n✅ PostToolUse Hook: ${event.tool} 执行成功`);
        toolCallLog.push({
          tool: event.tool,
          success: true,
          timestamp: new Date(),
        });
      },

      // ✨ PostToolUseFailure Hook: 工具失败后触发
      onPostToolUseFailure: async (event) => {
        console.log(`\n❌ PostToolUseFailure Hook: ${event.tool} 执行失败`);
        console.log(`   错误:`, event.error);
        toolCallLog.push({
          tool: event.tool,
          success: false,
          error: event.error,
          timestamp: new Date(),
        });
      },
    },

    canUseTool: async (toolName, input) => {
      console.log(`\n📞 canUseTool 回调被调用`);
      console.log(`   工具: ${toolName}`);

      // 自动批准 Read
      if (toolName === "Read") {
        console.log("   ✅ 自动批准 Read");
        return { behavior: "allow", updatedInput: input };
      }

      // 拒绝其他
      console.log("   ❌ 拒绝其他工具");
      return { behavior: "deny", message: "仅允许 Read 工具" };
    },
  } as any);

  await session.send("读取 package.json 并尝试执行 ls 命令");

  for await (const msg of session.stream()) {
    const text = getAssistantText(msg);
    if (text) {
      console.log("\n[Claude]:", text.slice(0, 200));
    }

    if (msg.type === "result") {
      console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      console.log("📊 工具调用统计:");
      console.log(`   总调用次数: ${toolCallLog.length}`);
      console.log(`   成功: ${toolCallLog.filter(l => l.success).length}`);
      console.log(`   失败: ${toolCallLog.filter(l => !l.success).length}`);
      break;
    }
  }
}

// ========================================
// 示例 5：处理 AskUserQuestion 工具
// ========================================
async function askUserQuestionDemo() {
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 示例 5：处理 AskUserQuestion 工具");
  console.log("──────────────────────────────────────\n");

  console.log("💡 AskUserQuestion 是一个特殊工具：");
  console.log("   - Claude 用它来向用户提问");
  console.log("   - canUseTool 接收问题，返回答案");
  console.log("   - 支持单选和多选\n");

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
    allowedTools: ["AskUserQuestion"],

    canUseTool: async (toolName, input) => {
      if (toolName === "AskUserQuestion") {
        console.log("\n❓ Claude 想问你问题：\n");

        const questions = input.questions || [];
        const answers: Record<string, string> = {};

        for (const q of questions) {
          console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
          console.log(`📋 ${q.header || "问题"}`);
          console.log(`❓ ${q.question}\n`);

          q.options?.forEach((opt: any, idx: number) => {
            console.log(`   ${idx + 1}. ${opt.label}`);
            console.log(`      ${opt.description}\n`);
          });

          // 模拟用户选择（实际应用中应该是交互式）
          if (q.multiSelect) {
            // 多选：选择前两个
            const selected = q.options
              ?.slice(0, 2)
              .map((opt: any) => opt.label)
              .join(", ");
            answers[q.question] = selected || "";
            console.log(`   ✅ 你选择了: ${selected}\n`);
          } else {
            // 单选：选择第一个
            const selected = q.options?.[0]?.label || "";
            answers[q.question] = selected;
            console.log(`   ✅ 你选择了: ${selected}\n`);
          }
        }

        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

        // 返回答案
        return {
          behavior: "allow",
          updatedInput: {
            questions: input.questions,
            answers: answers, // 问题 → 答案的映射
          },
        };
      }

      return { behavior: "allow", updatedInput: input };
    },
  } as any);

  await session.send(
    "我想创建一个 Web 应用。请问我应该使用什么数据库和需要哪些功能？"
  );

  for await (const msg of session.stream()) {
    const text = getAssistantText(msg);
    if (text) {
      console.log("[Claude]:", text);
    }

    if (msg.type === "result") {
      console.log("\n✅ 对话完成");
      break;
    }
  }
}

// ========================================
// 权限模式对比总结
// ========================================
function permissionModeComparison() {
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📊 权限模式对比");
  console.log("──────────────────────────────────────\n");

  console.log("┌─────────────────┬──────────────────┬──────────────────┬─────────────┐");
  console.log("│   权限模式      │   工具执行行为   │   canUseTool     │   使用场景  │");
  console.log("├─────────────────┼──────────────────┼──────────────────┼─────────────┤");
  console.log("│ default         │ 需要明确批准     │ ✅ 会被调用      │ 生产环境    │");
  console.log("│ acceptEdits     │ 编辑自动批准     │ ✅ 部分调用      │ 开发调试    │");
  console.log("│ bypassPermissions│ 全部自动批准    │ ❌ 不会调用      │ 受控环境    │");
  console.log("│ plan ⚠️         │ 只读工具         │ ⚠️  暂不支持     │ 规划阶段    │");
  console.log("└─────────────────┴──────────────────┴──────────────────┴─────────────┘");

  console.log("\n💡 权限处理优先级（从高到低）：");
  console.log("   1️⃣  PreToolUse Hook（钩子可以直接拒绝）");
  console.log("   2️⃣  Deny Rules（拒绝规则）");
  console.log("   3️⃣  Allow Rules（允许规则）");
  console.log("   4️⃣  Ask Rules（询问规则）");
  console.log("   5️⃣  Permission Mode（权限模式）");
  console.log("   6️⃣  canUseTool Callback（回调函数）");
  console.log("   7️⃣  PostToolUse Hook（执行后钩子）");

  console.log("\n✅ 最佳实践：");
  console.log("   1. 生产环境使用 default 模式");
  console.log("   2. 开发时使用 acceptEdits 加快速度");
  console.log("   3. 避免在敏感系统上使用 bypassPermissions");
  console.log("   4. 结合 Hooks 实现细粒度控制");
  console.log("   5. 在 canUseTool 中记录所有权限决策");
}

// ========================================
// 运行所有示例
// ========================================
async function main() {
  try {
    await defaultPermissionModeDemo();
    // await acceptEditsPermissionModeDemo();
    // await bypassPermissionsDemo();
    // await hooksPermissionDemo();
    // await askUserQuestionDemo();
    // permissionModeComparison();

    // console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    // console.log("✅ 所有示例运行完成！");
    // console.log("\n🎓 关键要点：");
    // console.log("   1. 权限系统保护你的系统安全");
    // console.log("   2. 4 种模式适用不同场景");
    // console.log("   3. Hooks 提供最细粒度的控制");
    // console.log("   4. canUseTool 是最后的决策点");
    // console.log("   5. AskUserQuestion 让 Claude 询问用户\n");
  } catch (error) {
    console.error("❌ Demo 运行失败:", error);
    process.exit(1);
  }
}

main();

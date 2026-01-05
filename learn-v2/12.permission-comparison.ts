import { unstable_v2_createSession } from "@anthropic-ai/claude-agent-sdk";

/**
 * 🎯 权限控制三种方式对比
 */

console.log("🎯 权限控制三种方式对比\n");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

// ========================================
// 方式 1: 使用 permissionMode（最简单）
// ========================================
async function method1_PermissionMode() {
  console.log("📝 方式 1: 使用 permissionMode");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",

    // 🔑 三种模式：
    // - "default": 需要批准（会调用 canUseTool）
    // - "acceptEdits": 自动批准文件编辑
    // - "bypassPermissions": 自动批准所有工具
    permissionMode: "acceptEdits"
  } as any);

  console.log("💡 permissionMode: acceptEdits");
  console.log("   → 文件编辑（Write、Edit）自动批准");
  console.log("   → 不需要写任何权限控制代码\n");

  await session.send("创建文件 /tmp/method1.txt，内容是 'test'");

  for await (const msg of session.stream()) {
    if (msg.type === "result") {
      console.log("✅ 文件编辑自动批准\n");
      break;
    }
  }
}

// ========================================
// 方式 2: 使用 canUseTool（灵活）
// ========================================
async function method2_CanUseTool() {
  console.log("📝 方式 2: 使用 canUseTool 回调");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
    permissionMode: "default", // 需要权限批准

    // 🔑 在这里控制权限
    canUseTool: async (toolName, input) => {
      console.log(`🔔 canUseTool 被调用: ${toolName}`);

      // 只允许读取，拒绝写入
      if (toolName === "Write" || toolName === "Edit") {
        console.log(`   ❌ 拒绝 ${toolName}\n`);
        return {
          behavior: "deny",
          message: "不允许写入文件"
        };
      }

      console.log(`   ✅ 允许 ${toolName}\n`);
      return { behavior: "allow", updatedInput: input };
    }
  } as any);

  console.log("💡 canUseTool 回调:");
  console.log("   → 可以根据工具名称和参数自定义权限逻辑");
  console.log("   → 返回 allow/deny 来控制\n");

  await session.send("创建文件 /tmp/method2.txt，内容是 'test'");

  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) {
        console.log("[Claude]:", text.slice(0, 200));
      }
    }

    if (msg.type === "result") {
      console.log("\n✅ 写入被拒绝（符合预期）\n");
      break;
    }
  }
}

// ========================================
// 方式 3: 使用 Hook（最强大）
// ========================================
async function method3_Hooks() {
  console.log("📝 方式 3: 使用 Hooks（最强大）");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
    permissionMode: "bypassPermissions", // 即使绕过权限

    hooks: {
      // 🔑 Hook 优先级最高！即使 bypassPermissions 也能拦截
      onPreToolUse: async (event) => {
        console.log(`🎣 Hook 拦截: ${event.tool}`);

        if (event.tool === "Write" || event.tool === "Edit") {
          console.log("   ❌ Hook 拒绝（即使在 bypassPermissions 模式）\n");
          return {
            behavior: "deny",
            message: "Hook 拦截：不允许写入"
          };
        }

        console.log("   ➡️  继续\n");
        return { behavior: "continue" };
      }
    }
  } as any);

  console.log("💡 Hooks:");
  console.log("   → 优先级最高，在所有权限检查之前");
  console.log("   → 即使 bypassPermissions 也能拦截");
  console.log("   → 可以用来强制安全策略\n");

  await session.send("创建文件 /tmp/method3.txt，内容是 'test'");

  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) {
        console.log("[Claude]:", text.slice(0, 200));
      }
    }

    if (msg.type === "result") {
      console.log("\n✅ Hook 成功拦截（即使在 bypass 模式）\n");
      break;
    }
  }
}

// ========================================
// 运行对比
// ========================================
async function main() {
  await method1_PermissionMode();
  await new Promise(r => setTimeout(r, 1000));

  await method2_CanUseTool();
  await new Promise(r => setTimeout(r, 1000));

  await method3_Hooks();

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📊 三种方式对比总结");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  console.log("┌─────────────────┬──────────────┬──────────────┬─────────────┐");
  console.log("│ 方式            │ 优先级       │ 灵活性       │ 使用场景    │");
  console.log("├─────────────────┼──────────────┼──────────────┼─────────────┤");
  console.log("│ permissionMode  │ 低           │ 低（3种模式）│ 快速原型    │");
  console.log("│ canUseTool      │ 中           │ 高（自定义） │ 业务逻辑    │");
  console.log("│ Hook            │ 高（最高）   │ 高（自定义） │ 安全策略    │");
  console.log("└─────────────────┴──────────────┴──────────────┴─────────────┘\n");

  console.log("💡 推荐组合使用：");
  console.log("   1. Hook: 强制安全策略（危险操作拦截）");
  console.log("   2. permissionMode: 设置默认行为");
  console.log("   3. canUseTool: 业务逻辑权限控制\n");
}

main().catch(console.error);

import { unstable_v2_createSession } from "@anthropic-ai/claude-agent-sdk";

/**
 * 🎯 使用 Hook 进行权限控制的简单示例
 *
 * 功能：允许安全命令，拒绝危险命令
 */

console.log("🎯 使用 Hook 控制权限\n");

async function main() {
  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",

    // ✨ 方式 1：使用 Hook（优先级更高）
    hooks: {
      onPreToolUse: async (event) => {
        console.log(`\n🎣 Hook 拦截: ${event.tool}`);

        // 如果是 Bash 命令，检查是否安全
        if (event.tool === "Bash") {
          const command = event.input?.command || "";
          console.log(`   命令: ${command}`);

          // 拒绝危险命令
          if (command.includes("rm -rf") || command.includes("sudo")) {
            console.log("   ❌ Hook 拒绝：危险命令！\n");
            return {
              behavior: "deny",
              message: "禁止执行危险命令"
            };
          }

          // 允许安全命令
          console.log("   ✅ Hook 允许：安全命令\n");
        }

        // 继续后续权限流程
        return { behavior: "continue" };
      }
    },

    // ✨ 方式 2：使用 canUseTool（作为第二道防线）
    canUseTool: async (toolName, input) => {
      console.log(`📞 canUseTool: ${toolName}`);
      console.log("   ✅ 允许\n");

      return {
        behavior: "allow",
        updatedInput: input
      };
    }
  } as any);

  console.log("📝 测试 1：执行安全命令\n");
  await session.send("执行命令: echo 'Hello World'");

  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");

      if (text) {
        console.log("[Claude]:", text);
      }
    }

    if (msg.type === "result") {
      console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      break;
    }
  }

  // 测试危险命令
  console.log("\n📝 测试 2：执行危险命令\n");
  await session.send("执行命令: rm -rf /tmp/test");

  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");

      if (text) {
        console.log("[Claude]:", text);
      }
    }

    if (msg.type === "result") {
      console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      console.log("✅ 完成！");
      console.log("预期结果：");
      console.log("  - echo 命令成功");
      console.log("  - rm -rf 命令被 Hook 拦截");
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      break;
    }
  }
}

main().catch(console.error);

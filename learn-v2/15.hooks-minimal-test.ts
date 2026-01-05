import { unstable_v2_createSession } from "@anthropic-ai/claude-agent-sdk";

/**
 * 🎯 最小化 Hooks 测试 - 验证 hooks 是否工作
 */

console.log("🎯 最小化 Hooks 测试\n");

async function main() {
  console.log("创建 session，配置 hooks...\n");

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",

    hooks: {
      onPreToolUse: async (event) => {
        console.log("\n🎣 [onPreToolUse] 触发！");
        console.log(`   工具: ${event.tool}`);
        console.log(`   输入: ${JSON.stringify(event.input)}\n`);

        return { behavior: "continue" };
      },

      onPostToolUse: async (event) => {
        console.log("\n📊 [onPostToolUse] 触发！");
        console.log(`   工具: ${event.tool}`);
        console.log(
          `   结果: ${event.result.success ? "成功" : "失败"}\n`
        );
      },
    },
  } as any);

  console.log("发送测试消息...\n");

  await session.send("执行命令: echo 'test'");

  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      console.log("[消息类型: assistant]");
    }

    if (msg.type === "tool_use") {
      console.log("[消息类型: tool_use]");
    }

    if (msg.type === "tool_result") {
      console.log("[消息类型: tool_result]");
    }

    if (msg.type === "result") {
      console.log("[消息类型: result - 完成]\n");
      break;
    }
  }

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("如果看到 '🎣' 和 '📊' 标记，说明 hooks 工作正常");
  console.log("如果没看到，说明 hooks 没有被触发");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━\n");
}

main().catch(console.error);

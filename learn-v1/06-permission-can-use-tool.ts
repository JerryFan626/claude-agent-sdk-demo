import { query } from "@anthropic-ai/claude-agent-sdk";
import * as readline from "readline";

/**
 * Demo 5.2: canUseTool 回调
 *
 * 这个 demo 展示如何使用 canUseTool 回调来动态控制工具使用权限
 */

// 创建 readline 接口用于获取用户输入
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

// 封装为 Promise 的输入函数
const askQuestion = (prompt: string): Promise<string> => {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      resolve(answer);
    });
  });
};

async function testCanUseTool() {
  console.log("🔐 canUseTool 回调 Demo");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  console.log("💡 说明：");
  console.log(
    "   canUseTool 会在 Claude 需要使用工具时被调用，让你决定是否批准\n"
  );

  for await (const msg of query({
    prompt: "读取 package.json 文件并告诉我项目名称",
    options: {
      model: "claude-sonnet-4-5-20250929",
      permissionMode: "default", // 使用默认模式，触发 canUseTool
      allowedTools: ["Read"],

      // canUseTool 回调函数
      canUseTool: async (toolName, input) => {
        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("🔧 Claude 请求使用工具：");
        console.log(`   工具名称: ${toolName}`);

        // 显示工具参数
        if (input && Object.keys(input).length > 0) {
          console.log("   参数:");
          for (const [key, value] of Object.entries(input)) {
            let displayValue = value;
            if (typeof value === "string" && value.length > 100) {
              displayValue = value.substring(0, 100) + "...";
            }
            console.log(`     ${key}: ${displayValue}`);
          }
        }

        // 询问用户是否批准
        const answer = await askQuestion(
          "\n   ❓ 是否批准这个工具使用？(y/n): "
        );

        if (answer.toLowerCase() === "y" || answer.toLowerCase() === "yes") {
          console.log("   ✅ 已批准\n");
          return {
            behavior: "allow",
            updatedInput: input, // 可以修改输入参数
          };
        } else {
          console.log("   ❌ 已拒绝\n");
          return {
            behavior: "deny",
            message: "用户拒绝了这个工具的使用",
          };
        }
      },
    },
  })) {
    // 显示 assistant 的回复
    if (msg.type === "assistant" && msg.message?.content) {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) {
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("💬 Claude 的回复:");
        console.log(text);
      }
    }

    if (msg.type === "result") {
      console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      console.log("✅ 完成");
      break;
    }
  }

  rl.close();

  console.log("\n💡 总结：");
  console.log("   • canUseTool 在工具使用前被调用");
  console.log("   • 你可以检查工具名称和参数");
  console.log("   • 返回 'allow' 批准，'deny' 拒绝");
  console.log("   • 可以修改参数（updatedInput）");
}

testCanUseTool().catch(console.error);

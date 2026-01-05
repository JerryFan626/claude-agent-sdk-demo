import { query } from "@anthropic-ai/claude-agent-sdk";
import * as readline from "readline";

/**
 * Demo 5: 权限模式基础
 *
 * 这个 demo 展示不同的权限模式如何影响 Claude 的工具使用
 * 每个测试函数可以单独运行
 */

// 创建 readline 接口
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

// ========== 测试 1: default 模式 ==========
async function testDefaultMode() {
  console.log("🔐 测试 1: default 模式 - 创建文件");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("   说明: 需要正常的权限检查");
  console.log("   行为: 使用工具时会询问用户是否批准\n");

  for await (const msg of query({
    prompt: "在当前项目，帮我创建一个 test.txt文件",
    options: {
      model: "claude-sonnet-4-5-20250929",
      permissionMode: "default", // 默认模式

      // canUseTool 回调：让用户决定是否批准工具使用
      canUseTool: async (toolName, input) => {
        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("🔧 权限请求：");
        console.log(`   工具: ${toolName}`);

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
        const answer = await askQuestion("   ❓ 是否批准？(y/n): ");

        if (answer.toLowerCase() === "y" || answer.toLowerCase() === "yes") {
          console.log("   ✅ 已批准");
          console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
          return {
            behavior: "allow",
            updatedInput: input,
          };
        } else {
          console.log("   ❌ 已拒绝");
          console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
          return {
            behavior: "deny",
            message: "用户拒绝了这个工具的使用",
          };
        }
      },
    },
  })) {
    if (msg.type === "assistant" && msg.message?.content) {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) console.log("💬 Claude:", text);
    }

    if (msg.type === "result") {
      console.log("\n✅ 完成");
      console.log("💡 观察: 在 default 模式下，每个工具使用都需要用户确认\n");
      break;
    }
  }
}

// ========== 测试 2: acceptEdits 模式 ==========
async function testAcceptEditsMode() {
  console.log("🔐 测试 2: acceptEdits 模式 - 创建文件");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("   说明: 自动批准文件编辑和文件系统操作");
  console.log("   行为: Write/Edit 工具会自动批准，不会询问\n");

  for await (const msg of query({
    prompt:
      "在 learn-v1 目录创建一个 test-accept-edits.txt 文件，内容写 'Hello from acceptEdits mode'",
    options: {
      model: "claude-sonnet-4-5-20250929",
      permissionMode: "acceptEdits", // 自动接受编辑模式
      allowedTools: ["Write", "Bash"],
    },
  })) {
    if (msg.type === "assistant" && msg.message?.content) {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) console.log("Claude:", text);
    }

    if (msg.type === "result") {
      console.log("\n✅ 完成");
      console.log(
        "💡 观察: 在 acceptEdits 模式下，文件编辑自动批准，无需确认\n"
      );
      break;
    }
  }
}

// ========== 测试 3: bypassPermissions 模式 ==========
async function testBypassPermissionsMode() {
  console.log("🔐 测试 3: bypassPermissions 模式 - 执行命令");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("   说明: 绕过所有权限检查");
  console.log("   行为: 包括 Bash 在内的所有工具都自动批准（⚠️ 谨慎使用！）\n");

  for await (const msg of query({
    prompt: "执行 ls -la learn-v1 命令查看文件列表",
    options: {
      model: "claude-sonnet-4-5-20250929",
      permissionMode: "bypassPermissions", // 绕过权限
      allowedTools: ["Bash"],
    },
  })) {
    if (msg.type === "assistant" && msg.message?.content) {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) console.log("Claude:", text);
    }

    if (msg.type === "result") {
      console.log("\n✅ 完成");
      console.log(
        "💡 观察: 在 bypassPermissions 模式下，所有操作自动批准（危险！）\n"
      );
      break;
    }
  }
}

// ========== 主函数：运行所有测试或单个测试 ==========
async function main() {
  const testName = process.argv[2]; // 从命令行参数获取要运行的测试

  if (testName === "default") {
    await testDefaultMode();
  } else if (testName === "acceptEdits") {
    await testAcceptEditsMode();
  } else if (testName === "bypass") {
    await testBypassPermissionsMode();
  } else {
    // 运行所有测试
    console.log("🔐 权限模式基础 Demo");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    await testDefaultMode();
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    await testAcceptEditsMode();
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    await testBypassPermissionsMode();

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("💡 总结：");
    console.log("   • default: Read 会询问权限");
    console.log("   • acceptEdits: Write/Edit 等文件操作自动批准");
    console.log("   • bypassPermissions: Bash 等所有操作自动批准（危险！）");
    console.log("\n📝 单独运行测试：");
    console.log("   npx tsx learn-v1/05-permission-mode-basic.ts default");
    console.log("   npx tsx learn-v1/05-permission-mode-basic.ts acceptEdits");
    console.log("   npx tsx learn-v1/05-permission-mode-basic.ts bypass");
  }

  // 关闭 readline 接口
  rl.close();
}

main().catch(console.error);

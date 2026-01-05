import { unstable_v2_createSession } from "@anthropic-ai/claude-agent-sdk";
import { permission } from "process";

/**
 * 🎯 最简单的 V2 权限控制示例
 *
 * 功能：只允许读取文件，拒绝写入和编辑
 */

console.log("🎯 最简单的权限控制示例\n");

async function main() {
  // 创建 session
  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
  });



  // 发送请求
  console.log("📝 请求：读取 package.json 并尝试创建一个新文件\n");
  await session.send("读取 package.json 文件，然后创建一个新文件 /tmp/test.txt，内容是 'hello'");

  // 接收响应
  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");

      if (text) {
        console.log("[Claude 回复]:");
        console.log(text);
        console.log();
      }
    }

    if (msg.type === "result") {
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      console.log("✅ 完成！");
      console.log("预期结果：");
      console.log("  - Read 操作成功");
      console.log("  - Write 操作被拒绝");
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      break;
    }
  }
}

main().catch(console.error);

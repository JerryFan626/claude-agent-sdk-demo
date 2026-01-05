import { unstable_v2_createSession } from "@anthropic-ai/claude-agent-sdk";
import * as readline from "readline";

async function multiTurnChat() {
  console.log("🤖 多轮对话 Demo");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("💡 输入 'exit' 或 'quit' 退出对话\n");

  // 创建会话
  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
  });

  // 创建 readline 接口用于读取用户输入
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

  let turnCount = 0;

  // 主对话循环
  while (true) {
    turnCount++;

    // 获取用户输入
    const userInput = await askQuestion(`\n[你 #${turnCount}]: `);

    // 检查退出命令
    if (userInput.toLowerCase() === "exit" || userInput.toLowerCase() === "quit") {
      console.log("\n👋 再见！");
      break;
    }

    // 跳过空输入
    if (!userInput.trim()) {
      turnCount--;
      continue;
    }

    // 发送消息
    await session.send(userInput);

    // 接收并显示响应
    console.log(`\n[Claude #${turnCount}]: `);

    for await (const msg of session.stream()) {
      if (msg.type === "assistant") {
  console.log();
        const text = msg.message.content
          .filter((block: any) => block.type === "text")
          .map((block: any) => block.text)
          .join("");
        console.log(text);
      }

      // 遇到 result 消息，显示统计信息后跳出
      if (msg.type === "result") {
        console.log(
          `\n📊 [本轮统计] 输入: ${msg.usage?.input_tokens || 0} tokens | 输出: ${msg.usage?.output_tokens || 0} tokens | 成本: $${msg.total_cost_usd?.toFixed(6) || 0}`
        );
        break;
      }
    }
  }

  // 关闭 readline
  rl.close();

  console.log("\n✅ 会话已结束");
}

multiTurnChat().catch(console.error);

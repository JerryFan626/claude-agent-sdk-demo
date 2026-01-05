import { query } from "@anthropic-ai/claude-agent-sdk";
import * as readline from "readline";

async function streamingInputChat() {
  console.log("🤖 流式输入多轮对话 Demo (v1)");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("💡 输入 'exit' 或 'quit' 退出对话\n");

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

  // 用于同步生成器和主循环的 Promise
  let waitForResponse: (() => void) | null = null;
  let responsePromise: Promise<void> | null = null;

  // 异步生成器：持续生成用户消息
  async function* userMessageGenerator() {
    let turnCount = 0;

    while (true) {
      turnCount++;

      // 等待用户输入
      const userInput = await askQuestion(`\n[你 #${turnCount}]: `);

      // 检查退出命令
      if (
        userInput.toLowerCase() === "exit" ||
        userInput.toLowerCase() === "quit"
      ) {
        console.log("\n👋 再见！");
        rl.close();
        return; // 结束生成器
      }

      // 跳过空输入
      if (!userInput.trim()) {
        turnCount--;
        continue;
      }

      // yield 用户消息
      yield {
        type: "user" as const,
        session_id: "",
        message: {
          role: "user" as const,
          content: [
            {
              type: "text" as const,
              text: userInput,
            },
          ],
        },
        parent_tool_use_id: null,
      };

      // 等待 Claude 回复完成后再继续
      responsePromise = new Promise<void>((resolve) => {
        waitForResponse = resolve;
      });
      await responsePromise;
    }
  }

  let currentTurn = 0;
  let lastMessageWasAssistant = false;

  // 使用流式输入启动 query
  for await (const message of query({
    prompt: userMessageGenerator(),
    options: {
      model: "claude-sonnet-4-5-20250929",
      maxTurns: 50, // 允许多轮对话
    },
  })) {
    // 当收到用户消息时，增加回合计数
    if (message.type === "user") {
      currentTurn++;
      console.log(`\n[Claude #${currentTurn}]: `);
      lastMessageWasAssistant = false;
    }

    // 显示 assistant 的文本回复
    if (message.type === "assistant" && message.message?.content) {
      const text = message.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");

      if (text) {
        console.log(text);
      }

      // 显示工具使用
      const toolUses = message.message.content.filter(
        (block: any) => "name" in block
      );
      if (toolUses.length > 0) {
        toolUses.forEach((tool: any) => {
          console.log(`🔧 使用工具: ${tool.name}`);
        });
      }

      lastMessageWasAssistant = true;
    }

    // 如果上一条消息是 assistant，并且当前消息不是 assistant，
    // 说明 Claude 的回复已经完成，可以继续接收用户输入
    if (lastMessageWasAssistant && message.type !== "assistant") {
      if (waitForResponse) {
        waitForResponse();
        waitForResponse = null;
      }
    }

    // 显示最终结果
    if (message.type === "result") {
      console.log("\n✅ 会话已结束");
      console.log(`⏱️  总执行时间: ${message.duration_ms}ms`);
      console.log(
        `💰 总成本: $${message.total_cost_usd?.toFixed(6) || "0"}`
      );
      console.log(
        `📊 总 tokens: 输入 ${message.usage?.input_tokens || 0} | 输出 ${message.usage?.output_tokens || 0}`
      );
      break;
    }
  }

  rl.close();
}

streamingInputChat().catch(console.error);

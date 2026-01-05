import { query } from "@anthropic-ai/claude-agent-sdk";

async function handleMessages() {
  console.log("开始处理消息流...\n");

  for await (const message of query({
    prompt: "查看下 package.json 文件，并且给出总结",
    options: {
      model: "claude-sonnet-4-5-20250929",
    },
  })) {
    // 过滤并显示 assistant 类型的消息
    if (message.type === "assistant" && message.message?.content) {
      const text = message.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");

      if (text) {
        console.log("Assistant:\n", text);
      }
    }

    // 显示工具使用信息
    if (message.type === "assistant" && message.message?.content) {
      const toolUses = message.message.content.filter(
        (block: any) => "name" in block
      );
      if (toolUses.length > 0) {
        toolUses.forEach((tool: any) => {
          console.log(`🔧 使用工具:\n ${tool.name}`);
        });
      }
    }

    // 显示最终结果
    if (message.type === "result") {
      console.log("\n✅ 查询完成");
      console.log(`⏱️  执行时间: ${message.duration_ms}ms`);
      console.log(`💰 成本: $${message.total_cost_usd?.toFixed(6) || "0"}`);
      break;
    }
  }
}

handleMessages().catch(console.error);

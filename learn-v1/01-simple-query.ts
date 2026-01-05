import { query } from "@anthropic-ai/claude-agent-sdk";

async function simpleQuery() {
  console.log("开始执行简单的 query...\n");

  for await (const message of query({
    prompt: "你好，请用一句话介绍你自己。",
    options:{
      
    }
  })) {
    console.log("收到消息:", message);
  }

  console.log("\n查询完成!");
}

simpleQuery().catch(console.error);

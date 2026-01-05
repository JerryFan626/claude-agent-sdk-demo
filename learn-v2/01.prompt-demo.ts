import { unstable_v2_prompt } from "@anthropic-ai/claude-agent-sdk";

async function testPrompt() {
  console.log("Testing unstable_v2_prompt()...\n");

  const response = await unstable_v2_prompt("Hello! Can you tell me a short joke?", {
    model: "claude-sonnet-4-5-20250929"
  });

  console.log("Response:", response);
}

testPrompt().catch(console.error);

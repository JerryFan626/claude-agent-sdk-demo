import { unstable_v2_createSession } from "@anthropic-ai/claude-agent-sdk";

async function testSession() {
  console.log("Testing unstable_v2_createSession()...\n");

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
  });

  await session.send("Hello!");

  for await (const msg of session.stream()) {
    // Filter for assistant messages to get human-readable output
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      console.log("Assistant:", text);
    }

    // Break when we get the result
    if (msg.type === "result") {
      console.log("\n✅ Session completed");
      break;
    }
  }
}

testSession().catch(console.error);

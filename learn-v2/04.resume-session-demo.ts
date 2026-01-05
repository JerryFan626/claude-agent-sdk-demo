import {
  unstable_v2_createSession,
  unstable_v2_resumeSession,
  type SDKMessage,
} from "@anthropic-ai/claude-agent-sdk";

// 辅助函数：从 assistant 消息中提取文本
function getAssistantText(msg: SDKMessage): string | null {
  if (msg.type !== "assistant") return null;
  return msg.message.content
    .filter((block: any) => block.type === "text")
    .map((block: any) => block.text)
    .join("");
}

async function sessionResumeDemo() {
  console.log("🔄 会话恢复 Demo");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  // ========== 第一部分：创建初始会话 ==========
  console.log("📝 第一步：创建新会话并进行对话");

  const session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
  });

  await session.send("请记住这个数字：42。同时告诉我你记住了。");

  // 从消息中获取 session ID
  let sessionId: string | undefined;

  for await (const msg of session.stream()) {
    // 保存 session ID（所有消息都包含）
    sessionId = msg.session_id;

    // 显示 assistant 的回复
    const text = getAssistantText(msg);
    if (text) {
      console.log("\n[Claude 回复]:", text);
    }

    // 显示统计信息
    if (msg.type === "result") {
      console.log(
        `\n📊 [统计] 输入: ${msg.usage?.input_tokens} tokens | 输出: ${msg.usage?.output_tokens} tokens`
      );
      break;
    }
  }

  console.log(`\n✅ Session ID: ${sessionId}`);
  console.log("🔒 关闭初始会话...\n");
  session.close();

  // 模拟一段时间后恢复会话
  console.log("⏳ 等待 2 秒，模拟稍后恢复会话...\n");
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // ========== 第二部分：恢复会话 ==========
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 第二步：使用 Session ID 恢复会话\n");

  await using resumedSession = unstable_v2_resumeSession(sessionId!, {
    model: "claude-sonnet-4-5-20250929",
  });

  await resumedSession.send("我刚才让你记住的数字是多少？");

  for await (const msg of resumedSession.stream()) {
    const text = getAssistantText(msg);
    if (text) {
      console.log("[Claude 恢复后的回复]:", text);
    }

    if (msg.type === "result") {
      console.log(
        `\n📊 [统计] 输入: ${msg.usage?.input_tokens} tokens | 输出: ${msg.usage?.output_tokens} tokens`
      );
      break;
    }
  }

  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("✅ 会话恢复成功！Claude 记住了之前的对话内容。");
  console.log("\n💡 关键点：");
  console.log("   1. 初始会话必须手动关闭（不能用 await using）");
  console.log("   2. 保存 msg.session_id 用于后续恢复");
  console.log("   3. 恢复后的会话保留完整的对话历史和上下文");
}

sessionResumeDemo().catch(console.error);

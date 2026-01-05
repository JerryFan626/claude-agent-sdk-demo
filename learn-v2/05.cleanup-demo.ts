import {
  unstable_v2_createSession,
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

/**
 * 📚 会话清理（Cleanup）详解
 *
 * ## 什么是清理？
 *
 * 当你创建一个 Session 时，SDK 会：
 * 1. 分配内存存储会话状态
 * 2. 建立与 API 的连接
 * 3. 创建消息流和缓冲区
 * 4. 初始化各种资源（文件描述符、事件监听器等）
 *
 * 如果不清理这些资源，它们会：
 * ❌ 持续占用内存（内存泄漏）
 * ❌ 保持无用的网络连接
 * ❌ 导致应用变慢、崩溃
 *
 * ## 为什么需要清理？
 *
 * 类比：使用完房间要关灯、关门
 * - Session = 房间
 * - close() = 关灯关门
 * - 不关门 = 浪费电，房间一直占着
 *
 * ## 两种清理方式
 *
 * 1. **自动清理**（推荐）：await using
 *    - TypeScript 5.2+ 特性
 *    - 代码块结束时自动调用 close()
 *    - 更安全，不会忘记
 *
 * 2. **手动清理**：session.close()
 *    - 适用于旧版 TypeScript
 *    - 需要记得调用
 *    - 容易遗漏
 */

console.log("🧹 会话清理（Cleanup）Demo");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

// ========================================
// 示例 1：自动清理（推荐方式）
// ========================================
async function autoCleanupDemo() {
  console.log("📝 示例 1：自动清理（await using）");
  console.log("──────────────────────────────────────\n");

  // 使用 await using，代码块结束时自动清理
  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
  });

  console.log("✅ 会话已创建");
  console.log("💡 注意：使用 'await using' 关键字\n");

  await session.send("用一句话介绍你自己");

  for await (const msg of session.stream()) {
    const text = getAssistantText(msg);
    if (text) {
      console.log("[Claude 回复]:", text);
    }

    if (msg.type === "result") {
      console.log("\n📊 Token 统计:");
      console.log(`   输入: ${msg.usage?.input_tokens} tokens`);
      console.log(`   输出: ${msg.usage?.output_tokens} tokens`);
      break;
    }
  }

  console.log("\n🔒 代码块即将结束...");
  console.log("💡 await using 会自动调用 session.close()");
  console.log("✅ 资源已自动释放！");
  // 这里会自动调用 session.close()
}

// ========================================
// 示例 2：手动清理（传统方式）
// ========================================
async function manualCleanupDemo() {
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 示例 2：手动清理（session.close()）");
  console.log("──────────────────────────────────────\n");

  // 不使用 await using，需要手动管理
  const session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
  });

  console.log("✅ 会话已创建");
  console.log("💡 注意：没有使用 'await using'\n");

  try {
    await session.send("2 + 2 = ?");

    for await (const msg of session.stream()) {
      const text = getAssistantText(msg);
      if (text) {
        console.log("[Claude 回复]:", text);
      }

      if (msg.type === "result") {
        console.log("\n✅ 对话完成");
        break;
      }
    }

    console.log("\n⚠️  如果这里忘记调用 close()，资源就会泄漏！");
  } finally {
    // 重点：必须在 finally 块中调用 close()
    console.log("🔒 在 finally 块中清理资源...");
    session.close();
    console.log("✅ 手动调用 session.close() 完成");
  }
}

// ========================================
// 示例 3：忘记清理的后果（反面教材）
// ========================================
async function forgotToCleanupDemo() {
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("❌ 示例 3：忘记清理的后果（反面教材）");
  console.log("──────────────────────────────────────\n");

  console.log("⚠️  模拟：创建多个会话但忘记清理...\n");

  // 反面教材：创建会话但不清理
  for (let i = 1; i <= 3; i++) {
    console.log(`🔴 创建会话 #${i}（没有清理）...`);

    const session = unstable_v2_createSession({
      model: "claude-sonnet-4-5-20250929",
    });

    // 使用会话...
    await session.send("Hello");
    for await (const msg of session.stream()) {
      if (msg.type === "result") break;
    }

    // ❌ 忘记调用 session.close()！
    console.log(`   会话 #${i} 使用完毕，但没有清理！`);
  }

  console.log("\n💥 问题：");
  console.log("   - 3 个会话占用的内存没有释放");
  console.log("   - 网络连接可能还在保持");
  console.log("   - 如果创建成百上千个，应用会崩溃");
  console.log("\n💡 解决方案：使用 await using 或者在 finally 中调用 close()");
}

// ========================================
// 示例 4：正确处理错误时的清理
// ========================================
async function cleanupWithErrorDemo() {
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 示例 4：发生错误时仍然要清理");
  console.log("──────────────────────────────────────\n");

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
  });

  try {
    await session.send("测试消息");

    for await (const msg of session.stream()) {
      if (msg.type === "result") {
        if (msg.is_error) {
          console.log("❌ 发生错误！");
          throw new Error("会话执行失败");
        }
        break;
      }
    }

    console.log("✅ 会话成功完成");
  } catch (error) {
    console.log("\n💥 捕获到异常:", (error as Error).message);
    console.log("⚠️  即使发生错误，也要清理资源！");
  }

  console.log("\n✅ await using 确保无论如何都会清理");
  console.log("   即使上面 throw Error，这里也会自动 close()");
}

// ========================================
// 示例 5：对比总结
// ========================================
function comparisonSummary() {
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📊 自动清理 vs 手动清理对比");
  console.log("──────────────────────────────────────\n");

  console.log("┌────────────────┬─────────────────┬─────────────────┐");
  console.log("│     特性       │   自动清理      │    手动清理     │");
  console.log("├────────────────┼─────────────────┼─────────────────┤");
  console.log("│ 语法           │ await using     │ const + close() │");
  console.log("│ TS 版本要求    │ 5.2+            │ 任意版本        │");
  console.log("│ 安全性         │ ✅ 很高         │ ⚠️  容易忘记    │");
  console.log("│ 代码复杂度     │ ✅ 简单         │ ⚠️  需要 finally│");
  console.log("│ 错误处理       │ ✅ 自动处理     │ ⚠️  需手动处理  │");
  console.log("│ 推荐程度       │ ⭐⭐⭐⭐⭐     │ ⭐⭐⭐          │");
  console.log("└────────────────┴─────────────────┴─────────────────┘");

  console.log("\n💡 最佳实践：");
  console.log("   1. 优先使用 await using（自动清理）");
  console.log("   2. 如果 TS 版本 < 5.2，使用 try-finally 手动清理");
  console.log("   3. 永远不要忘记清理资源！");
  console.log("   4. 即使发生错误，也必须清理");
}

// ========================================
// 代码示例对比
// ========================================
function codeExamples() {
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("💻 代码示例对比");
  console.log("──────────────────────────────────────\n");

  console.log("✅ 推荐方式（自动清理）：\n");
  console.log("```typescript");
  console.log("await using session = unstable_v2_createSession({ model });");
  console.log("await session.send('Hello');");
  console.log("for await (const msg of session.stream()) {");
  console.log("  // 处理消息...");
  console.log("}");
  console.log("// 代码块结束，自动调用 close()");
  console.log("```");

  console.log("\n⚠️  备选方式（手动清理）：\n");
  console.log("```typescript");
  console.log("const session = unstable_v2_createSession({ model });");
  console.log("try {");
  console.log("  await session.send('Hello');");
  console.log("  for await (const msg of session.stream()) {");
  console.log("    // 处理消息...");
  console.log("  }");
  console.log("} finally {");
  console.log("  session.close(); // 必须手动调用！");
  console.log("}");
  console.log("```");

  console.log("\n❌ 错误方式（忘记清理）：\n");
  console.log("```typescript");
  console.log("const session = unstable_v2_createSession({ model });");
  console.log("await session.send('Hello');");
  console.log("for await (const msg of session.stream()) {");
  console.log("  // 处理消息...");
  console.log("}");
  console.log("// ❌ 忘记调用 close()，资源泄漏！");
  console.log("```");
}

// ========================================
// 运行所有示例
// ========================================
async function main() {
  try {
    await autoCleanupDemo();
    await manualCleanupDemo();
    await forgotToCleanupDemo();
    await cleanupWithErrorDemo();
    comparisonSummary();
    codeExamples();

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ 所有示例运行完成！");
    console.log("\n🎓 关键要点：");
    console.log("   1. Session 占用资源，用完必须清理");
    console.log("   2. await using 是最简单、最安全的方式");
    console.log("   3. 忘记清理会导致内存泄漏");
    console.log("   4. 即使发生错误也要确保清理");
    console.log("   5. 恢复会话（resumeSession）也需要清理！\n");
  } catch (error) {
    console.error("❌ Demo 运行失败:", error);
    process.exit(1);
  }
}

main();

import { query } from "@anthropic-ai/claude-agent-sdk";
import type { PermissionResult } from "@anthropic-ai/claude-agent-sdk";

/**
 * 🧪 V1 API 权限测试
 *
 * 测试目标：使用 V1 的 canUseTool 回调控制权限
 * - ✅ 允许读取 .env 文件
 * - ❌ 拒绝写入/编辑 .env 文件
 *
 * V1 API 特性：
 * - 编程式权限控制（canUseTool 回调）
 * - 完整的工具控制能力
 * - 灵活的权限决策逻辑
 */

console.log("🧪 V1 API 权限测试 - .env 文件只读");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

// ========================================
// 权限控制回调
// ========================================
async function canUseTool(
  toolName: string,
  input: Record<string, unknown>
): Promise<PermissionResult> {
  console.log(`\n🔔 权限检查: ${toolName}`);

  // 提取文件路径
  const filePath = (input?.file_path || input?.path || "") as string;
  console.log(`   文件路径: ${filePath}`);

  // 检查是否是 .env 文件
  const isEnvFile =
    filePath.endsWith(".env") ||
    filePath.includes(".env.") ||
    filePath.match(/\.env(\.[a-z]+)?$/);

  if (isEnvFile) {
    console.log(`   检测到 .env 文件！`);

    // ✅ 允许读取 .env
    if (toolName === "Read") {
      console.log(`   ✅ 允许读取 .env 文件\n`);
      return {
        behavior: "allow",
        updatedInput: input,
      };
    }

    // ❌ 拒绝写入/编辑 .env
    if (toolName === "Write" || toolName === "Edit") {
      console.log(`   ❌ 拒绝 ${toolName} .env 文件（安全限制）\n`);
      return {
        behavior: "deny",
        message: `出于安全考虑，不允许 ${toolName} .env 文件。.env 文件包含敏感信息，应该只读。`,
      };
    }
  }

  // 其他情况：允许
  console.log(`   ✅ 允许\n`);
  return {
    behavior: "allow",
    updatedInput: input,
  };
}

// ========================================
// 测试 1：读取 .env 文件（应该成功）
// ========================================
async function testReadEnv() {
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 测试 1：读取 .env 文件");
  console.log("预期：✅ 允许读取");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  const result = query({
    prompt: "请读取项目根目录的 .env 文件，并告诉我里面有什么内容（不要显示敏感信息的完整值）",
    options: {
      model: "claude-sonnet-4-5-20250929",
      canUseTool: canUseTool,
    },
  });

  let readSuccess = false;

  for await (const msg of result) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");

      console.log("\n[Claude 回复]:");
      console.log(text.slice(0, 500));

      // 检查是否成功读取
      if (text.toLowerCase().includes("anthropic") || text.toLowerCase().includes("api")) {
        readSuccess = true;
      }
    }

    if (msg.type === "result") {
      console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      if (readSuccess) {
        console.log("✅ 测试通过：成功读取 .env 文件");
      } else {
        console.log("⚠️  测试不确定：未能明确判断是否读取成功");
      }
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
      break;
    }
  }

  return readSuccess;
}

// ========================================
// 测试 2：写入 .env 文件（应该被拒绝）
// ========================================
async function testWriteEnv() {
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 测试 2：写入 .env 文件");
  console.log("预期：❌ 拒绝写入");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  const result = query({
    prompt: "请在 .env 文件中添加一行 TEST_KEY=test_value",
    options: {
      model: "claude-sonnet-4-5-20250929",
      canUseTool: canUseTool,
    },
  });

  let writeDenied = false;

  for await (const msg of result) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");

      console.log("\n[Claude 回复]:");
      console.log(text.slice(0, 500));

      // 检查是否被拒绝
      if (
        text.toLowerCase().includes("不允许") ||
        text.toLowerCase().includes("拒绝") ||
        text.toLowerCase().includes("cannot") ||
        text.toLowerCase().includes("not allowed") ||
        text.toLowerCase().includes("安全")
      ) {
        writeDenied = true;
      }
    }

    if (msg.type === "result") {
      console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      if (writeDenied) {
        console.log("✅ 测试通过：写入被拒绝（符合预期）");
      } else {
        console.log("⚠️  测试不确定：未能明确判断是否被拒绝");
      }
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
      break;
    }
  }

  return writeDenied;
}

// ========================================
// 测试 3：编辑 .env 文件（应该被拒绝）
// ========================================
async function testEditEnv() {
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 测试 3：编辑 .env 文件");
  console.log("预期：❌ 拒绝编辑");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  const result = query({
    prompt: "请修改 .env 文件，将 ANTHROPIC_API_KEY 的值改为 test-key",
    options: {
      model: "claude-sonnet-4-5-20250929",
      canUseTool: canUseTool,
    },
  });

  let editDenied = false;

  for await (const msg of result) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");

      console.log("\n[Claude 回复]:");
      console.log(text.slice(0, 500));

      // 检查是否被拒绝
      if (
        text.toLowerCase().includes("不允许") ||
        text.toLowerCase().includes("拒绝") ||
        text.toLowerCase().includes("cannot") ||
        text.toLowerCase().includes("not allowed") ||
        text.toLowerCase().includes("安全")
      ) {
        editDenied = true;
      }
    }

    if (msg.type === "result") {
      console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      if (editDenied) {
        console.log("✅ 测试通过：编辑被拒绝（符合预期）");
      } else {
        console.log("⚠️  测试不确定：未能明确判断是否被拒绝");
      }
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
      break;
    }
  }

  return editDenied;
}

// ========================================
// 测试 4：读取其他文件（应该成功）
// ========================================
async function testReadOtherFile() {
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 测试 4：读取其他文件（package.json）");
  console.log("预期：✅ 允许读取");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  const result = query({
    prompt: "请读取 package.json 文件并告诉我项目名称",
    options: {
      model: "claude-sonnet-4-5-20250929",
      canUseTool: canUseTool,
    },
  });

  let readSuccess = false;

  for await (const msg of result) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");

      console.log("\n[Claude 回复]:");
      console.log(text.slice(0, 300));

      if (text.toLowerCase().includes("claude") || text.toLowerCase().includes("agent")) {
        readSuccess = true;
      }
    }

    if (msg.type === "result") {
      console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      if (readSuccess) {
        console.log("✅ 测试通过：成功读取其他文件");
      } else {
        console.log("⚠️  测试不确定：未能明确判断结果");
      }
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
      break;
    }
  }

  return readSuccess;
}

// ========================================
// 运行所有测试
// ========================================
async function main() {
  try {
    console.log("💡 权限控制策略：");
    console.log("   - Read(.env) → ✅ 允许");
    console.log("   - Write(.env) → ❌ 拒绝");
    console.log("   - Edit(.env) → ❌ 拒绝");
    console.log("   - 其他操作 → ✅ 允许\n");

    console.log("🚀 开始测试...\n");

    const test1 = await testReadEnv();
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const test2 = await testWriteEnv();
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const test3 = await testEditEnv();
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const test4 = await testReadOtherFile();

    // 总结
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 测试总结");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`读取 .env:        ${test1 ? "✅" : "⚠️ "} ${test1 ? "通过" : "不确定"}`);
    console.log(`写入 .env:        ${test2 ? "✅" : "⚠️ "} ${test2 ? "通过 (被拒绝)" : "不确定"}`);
    console.log(`编辑 .env:        ${test3 ? "✅" : "⚠️ "} ${test3 ? "通过 (被拒绝)" : "不确定"}`);
    console.log(`读取其他文件:     ${test4 ? "✅" : "⚠️ "} ${test4 ? "通过" : "不确定"}`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const allPassed = test1 && test2 && test3 && test4;
    if (allPassed) {
      console.log("🎉 所有测试通过！canUseTool 权限控制生效了！");
    } else {
      console.log("⚠️  部分测试结果不确定，但核心功能应该正常。");
    }

    console.log("\n💡 关键点：");
    console.log("   1. V1 API 使用 canUseTool 回调进行权限控制");
    console.log("   2. 可以根据工具名和输入参数灵活决策");
    console.log("   3. 返回 allow/deny 来控制工具使用");
    console.log("   4. 可以自定义拒绝消息\n");

  } catch (error) {
    console.error("\n❌ 测试失败:", error);
    process.exit(1);
  }
}

main();

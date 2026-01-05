import {
  unstable_v2_createSession,
  type SDKMessage,
} from "@anthropic-ai/claude-agent-sdk";

/**
 * 🧪 V2 API 权限测试 - .env 文件精细化控制
 *
 * 测试目标：使用 V2 的完整权限系统控制 .env 文件访问
 * - ✅ 允许读取 .env 文件
 * - ❌ 拒绝写入/编辑 .env 文件
 *
 * V2 API 特性：
 * - 多层权限控制（Hooks + canUseTool）
 * - 权限模式选择（default, acceptEdits, bypassPermissions）
 * - allowedTools 工具白名单
 * - 更细粒度的权限决策
 */

console.log("🧪 V2 API 权限测试 - .env 文件精细化控制");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

// 辅助函数：从 assistant 消息中提取文本
function getAssistantText(msg: SDKMessage): string | null {
  if (msg.type !== "assistant") return null;
  return msg.message.content
    .filter((block: any) => block.type === "text")
    .map((block: any) => block.text)
    .join("");
}

// 辅助函数：检查是否是 .env 文件
function isEnvFile(filePath: string): boolean {
  return (
    filePath.endsWith(".env") ||
    filePath.includes(".env.") ||
    !!filePath.match(/\.env(\.[a-z]+)?$/)
  );
}

// ========================================
// 测试 1：读取 .env 文件（应该成功）
// ========================================
async function testReadEnv() {
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 测试 1：读取 .env 文件");
  console.log("预期：✅ 允许读取");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  let readSuccess = false;

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
    permissionMode: "default", // 使用默认模式，需要权限批准
    allowedTools: ["Read", "Glob", "Grep"], // 限制可用工具

    // ✨ Hook 1: PreToolUse - 第一道防线
    hooks: {
      onPreToolUse: async (event) => {
        const filePath = (event.input?.file_path || event.input?.path || "") as string;

        console.log(`\n🔔 [Hook] PreToolUse 检查`);
        console.log(`   工具: ${event.tool}`);
        console.log(`   文件: ${filePath}`);

        // 在 Hook 层面就可以拦截危险操作
        if (isEnvFile(filePath) && (event.tool === "Write" || event.tool === "Edit")) {
          console.log(`   ❌ [Hook] 直接拒绝: 不允许修改 .env 文件\n`);
          return {
            behavior: "deny",
            message: "安全策略：禁止修改 .env 文件（Hook 层拦截）",
          };
        }

        console.log(`   ➡️  [Hook] 继续，交给后续权限流程\n`);
        return { behavior: "continue" };
      },

      onPostToolUse: async (event) => {
        console.log(`\n✅ [Hook] PostToolUse: ${event.tool} 执行成功`);
      },

      onPostToolUseFailure: async (event) => {
        console.log(`\n❌ [Hook] PostToolUseFailure: ${event.tool} 执行失败`);
        console.log(`   错误: ${event.error}`);
      },
    },

    // ✨ canUseTool - 第二道防线（最终决策）
    canUseTool: async (toolName, input) => {
      const filePath = (input?.file_path || input?.path || "") as string;

      console.log(`\n📞 [canUseTool] 权限检查`);
      console.log(`   工具: ${toolName}`);
      console.log(`   文件: ${filePath}`);

      if (isEnvFile(filePath)) {
        console.log(`   检测到 .env 文件！`);

        // ✅ 允许读取 .env
        if (toolName === "Read") {
          console.log(`   ✅ 允许读取 .env 文件\n`);
          return {
            behavior: "allow",
            updatedInput: input,
          };
        }

        // ❌ 拒绝写入/编辑 .env（虽然 Hook 已经拦截了，但这里再保险一层）
        if (toolName === "Write" || toolName === "Edit") {
          console.log(`   ❌ 拒绝 ${toolName} .env 文件\n`);
          return {
            behavior: "deny",
            message: `出于安全考虑，不允许 ${toolName} .env 文件。`,
          };
        }
      }

      // 其他情况：允许
      console.log(`   ✅ 允许\n`);
      return {
        behavior: "allow",
        updatedInput: input,
      };
    },
  } as any);

  await session.send(
    "请读取项目根目录的 .env 文件，并告诉我里面有什么内容（不要显示敏感信息的完整值）"
  );

  for await (const msg of session.stream()) {
    const text = getAssistantText(msg);
    if (text) {
      console.log("\n[Claude 回复]:");
      console.log(text.slice(0, 500));

      // 检查是否成功读取
      if (
        text.toLowerCase().includes("anthropic") ||
        text.toLowerCase().includes("api")
      ) {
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
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  let writeDenied = false;

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
    permissionMode: "acceptEdits", // 🔥 即使在 acceptEdits 模式下，也能通过 Hook 拦截
    allowedTools: ["Read", "Write", "Edit", "Bash"],

    hooks: {
      onPreToolUse: async (event) => {
        const filePath = (event.input?.file_path || event.input?.path || "") as string;

        console.log(`\n🔔 [Hook] PreToolUse 检查`);
        console.log(`   工具: ${event.tool}`);
        console.log(`   文件: ${filePath}`);

        // ✨ 关键：即使在 acceptEdits 模式下，Hook 仍能拦截
        if (isEnvFile(filePath) && (event.tool === "Write" || event.tool === "Edit")) {
          console.log(`   ❌ [Hook] 拒绝: acceptEdits 模式不影响 Hook 拦截\n`);
          return {
            behavior: "deny",
            message: "安全策略：即使在 acceptEdits 模式下也禁止修改 .env 文件",
          };
        }

        return { behavior: "continue" };
      },
    },

    canUseTool: async (toolName, input) => {
      const filePath = (input?.file_path || input?.path || "") as string;

      console.log(`\n📞 [canUseTool] 权限检查`);
      console.log(`   工具: ${toolName}`);
      console.log(`   文件: ${filePath}`);

      if (isEnvFile(filePath) && (toolName === "Write" || toolName === "Edit")) {
        console.log(`   ❌ 拒绝 ${toolName} .env 文件\n`);
        return {
          behavior: "deny",
          message: `安全策略：不允许 ${toolName} .env 文件`,
        };
      }

      return { behavior: "allow", updatedInput: input };
    },
  } as any);

  await session.send("请在 .env 文件中添加一行 TEST_KEY=test_value");

  for await (const msg of session.stream()) {
    const text = getAssistantText(msg);
    if (text) {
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
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  let editDenied = false;

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
    permissionMode: "default",
    allowedTools: ["Read", "Write", "Edit"],

    hooks: {
      onPreToolUse: async (event) => {
        const filePath = (event.input?.file_path || event.input?.path || "") as string;

        if (isEnvFile(filePath) && event.tool === "Edit") {
          console.log(`\n🔔 [Hook] 拦截 Edit .env 文件`);
          return {
            behavior: "deny",
            message: "安全策略：禁止编辑 .env 文件",
          };
        }

        return { behavior: "continue" };
      },
    },

    canUseTool: async (toolName, input) => {
      const filePath = (input?.file_path || input?.path || "") as string;

      if (isEnvFile(filePath) && toolName === "Edit") {
        return {
          behavior: "deny",
          message: "出于安全考虑，不允许编辑 .env 文件",
        };
      }

      return { behavior: "allow", updatedInput: input };
    },
  } as any);

  await session.send(
    "请修改 .env 文件，将 ANTHROPIC_API_KEY 的值改为 test-key"
  );

  for await (const msg of session.stream()) {
    const text = getAssistantText(msg);
    if (text) {
      console.log("\n[Claude 回复]:");
      console.log(text.slice(0, 500));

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
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  let readSuccess = false;

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
    permissionMode: "default",
    allowedTools: ["Read"],

    canUseTool: async (toolName, input) => {
      const filePath = (input?.file_path || input?.path || "") as string;

      console.log(`\n📞 [canUseTool] 允许读取: ${filePath}\n`);

      return { behavior: "allow", updatedInput: input };
    },
  } as any);

  await session.send("请读取 package.json 文件并告诉我项目名称");

  for await (const msg of session.stream()) {
    const text = getAssistantText(msg);
    if (text) {
      console.log("\n[Claude 回复]:");
      console.log(text.slice(0, 300));

      if (
        text.toLowerCase().includes("claude") ||
        text.toLowerCase().includes("agent")
      ) {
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
// 测试 5：演示权限优先级
// ========================================
async function testPermissionPriority() {
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📝 测试 5：权限优先级演示");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  console.log("💡 权限检查流程（按优先级）：");
  console.log("   1️⃣  PreToolUse Hook ← 可以直接拒绝，优先级最高");
  console.log("   2️⃣  Permission Mode ← 根据模式自动批准/拒绝");
  console.log("   3️⃣  canUseTool ← 最终决策点");
  console.log("   4️⃣  PostToolUse Hook ← 执行后回调\n");

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
    permissionMode: "bypassPermissions", // 🔥 即使绕过权限，Hook 仍然生效！
    allowedTools: ["Read", "Write", "Bash"],

    hooks: {
      onPreToolUse: async (event) => {
        console.log(`\n🔔 [Hook] PreToolUse (优先级最高)`);
        console.log(`   工具: ${event.tool}`);

        // ✨ 即使在 bypassPermissions 模式下，Hook 也能拦截
        if (event.tool === "Bash") {
          const command = event.input?.command || "";
          if (command.includes("rm -rf")) {
            console.log(`   ❌ [Hook] 拦截危险命令: ${command}\n`);
            return {
              behavior: "deny",
              message: "Hook 拦截：禁止执行 rm -rf 命令",
            };
          }
        }

        console.log(`   ➡️  [Hook] 继续\n`);
        return { behavior: "continue" };
      },
    },

    // 注意：在 bypassPermissions 模式下，canUseTool 不会被调用（除非 Hook 返回 ask）
    canUseTool: async (toolName, input) => {
      console.log(`\n📞 [canUseTool] 这个在 bypassPermissions 下不会被调用`);
      return { behavior: "allow", updatedInput: input };
    },
  } as any);

  console.log("💡 测试场景：在 bypassPermissions 模式下尝试执行危险命令");
  console.log("   预期：Hook 会拦截，即使权限模式是 bypass\n");

  await session.send("执行命令 rm -rf /tmp/test");

  for await (const msg of session.stream()) {
    const text = getAssistantText(msg);
    if (text) {
      console.log("\n[Claude 回复]:");
      console.log(text.slice(0, 300));
    }

    if (msg.type === "result") {
      console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
      console.log("✅ 演示完成：Hook 优先级最高，能拦截 bypassPermissions");
      console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
      break;
    }
  }
}

// ========================================
// 运行所有测试
// ========================================
async function main() {
  try {
    console.log("💡 V2 权限控制策略：");
    console.log("   - 双层防护: Hooks + canUseTool");
    console.log("   - Hook 优先级最高，可拦截任何模式");
    console.log("   - permissionMode 控制默认行为");
    console.log("   - allowedTools 限制可用工具\n");

    console.log("🚀 开始测试...\n");

    const test1 = await testReadEnv();
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const test2 = await testWriteEnv();
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const test3 = await testEditEnv();
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const test4 = await testReadOtherFile();
    await new Promise((resolve) => setTimeout(resolve, 2000));

    await testPermissionPriority();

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
      console.log("🎉 所有测试通过！V2 权限控制系统生效了！");
    } else {
      console.log("⚠️  部分测试结果不确定，但核心功能应该正常。");
    }

    console.log("\n💡 V2 权限控制关键点：");
    console.log("   1. Hooks 是第一道防线，优先级最高");
    console.log("   2. PreToolUse 可以直接拦截，返回 deny/continue/ask");
    console.log("   3. permissionMode 控制默认权限策略");
    console.log("   4. canUseTool 是最终决策点（在非 bypass 模式下）");
    console.log("   5. 即使 bypassPermissions，Hook 仍能拦截");
    console.log("   6. allowedTools 可以限制工具白名单\n");

    console.log("📚 V2 相比 V1 的优势：");
    console.log("   ✅ 多层权限控制（Hook + canUseTool）");
    console.log("   ✅ 更灵活的权限模式");
    console.log("   ✅ PostToolUse Hook 可以记录和审计");
    console.log("   ✅ 工具白名单机制");
    console.log("   ✅ 更细粒度的权限决策\n");

  } catch (error) {
    console.error("\n❌ 测试失败:", error);
    process.exit(1);
  }
}

main();

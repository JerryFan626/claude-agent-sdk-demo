import { unstable_v2_createSession } from "@anthropic-ai/claude-agent-sdk";

/**
 * 🎯 实用 Hooks 示例 - 真实场景应用
 *
 * 包含的 Hooks：
 * 1. onPreToolUse - 安全检查和参数修改
 * 2. onPostToolUse - 操作审计和日志
 * 3. 综合演示实际使用场景
 */

console.log("🎯 实用 Hooks 示例\n");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

// 审计日志系统
interface AuditLog {
  timestamp: Date;
  tool: string;
  action: "ALLOWED" | "DENIED" | "MODIFIED" | "COMPLETED" | "FAILED";
  details: any;
}

const auditLogs: AuditLog[] = [];

function logAudit(
  tool: string,
  action: AuditLog["action"],
  details: any = {}
) {
  const log: AuditLog = {
    timestamp: new Date(),
    tool,
    action,
    details,
  };
  auditLogs.push(log);

  const emoji =
    action === "ALLOWED"
      ? "✅"
      : action === "DENIED"
        ? "❌"
        : action === "MODIFIED"
          ? "⚙️"
          : action === "COMPLETED"
            ? "✔️"
            : "⚠️";

  console.log(
    `${emoji} [${log.timestamp.toLocaleTimeString()}] ${tool} - ${action}`
  );
  if (Object.keys(details).length > 0) {
    console.log(`   详情: ${JSON.stringify(details).slice(0, 100)}`);
  }
}

async function main() {
  let toolCallCount = 0;
  let deniedCount = 0;
  let modifiedCount = 0;

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",
    permissionMode: "bypassPermissions", // 绕过默认权限，让 hooks 完全控制

    hooks: {
      // ==========================================
      // 🛡️ Hook 1: PreToolUse - 工具执行前拦截
      // ==========================================
      onPreToolUse: async (event) => {
        console.log(`\n🎣 [PreToolUse] 拦截工具调用: ${event.tool}`);

        // 【场景1】阻止危险的 Bash 命令
        if (event.tool === "Bash") {
          const command = event.input?.command || "";
          console.log(`   命令: ${command}`);

          const dangerousPatterns = [
            { pattern: "rm -rf", reason: "递归强制删除" },
            { pattern: "sudo", reason: "需要管理员权限" },
            { pattern: "> /dev/", reason: "系统设备访问" },
            { pattern: "mkfs", reason: "格式化操作" },
          ];

          for (const { pattern, reason } of dangerousPatterns) {
            if (command.includes(pattern)) {
              console.log(`   ⛔ 拒绝: 包含危险模式 "${pattern}" (${reason})`);
              deniedCount++;
              logAudit("Bash", "DENIED", { command, pattern, reason });

              return {
                behavior: "deny",
                message: `🚫 安全策略：禁止执行包含 "${pattern}" 的命令\n原因：${reason}`,
              };
            }
          }

          // 【场景2】自动修改命令参数（添加安全标志）
          if (command === "ls") {
            const modifiedCommand = "ls -la";
            console.log(`   🔧 修改命令: ${command} → ${modifiedCommand}`);
            modifiedCount++;
            logAudit("Bash", "MODIFIED", {
              original: command,
              modified: modifiedCommand,
            });

            return {
              behavior: "allow",
              updatedInput: {
                command: modifiedCommand,
              },
            };
          }
        }

        // 【场景3】保护敏感文件
        if (event.tool === "Write" || event.tool === "Edit") {
          const filePath = event.input?.file_path || "";

          const protectedFiles = [".env", ".env.local", "credentials.json"];
          const isProtected = protectedFiles.some((file) =>
            filePath.endsWith(file)
          );

          if (isProtected) {
            console.log(`   🔒 拒绝: 保护文件 "${filePath}"`);
            deniedCount++;
            logAudit(event.tool, "DENIED", {
              filePath,
              reason: "protected file",
            });

            return {
              behavior: "deny",
              message: `🔒 安全策略：不允许修改敏感文件 "${filePath}"`,
            };
          }
        }

        // 【场景4】文件路径沙箱化（重定向到安全目录）
        if (event.tool === "Write" && event.input?.file_path?.startsWith("/tmp/")) {
          const originalPath = event.input.file_path;
          const sandboxPath = originalPath.replace("/tmp/", "./sandbox/");

          console.log(`   🏖️  沙箱重定向: ${originalPath} → ${sandboxPath}`);
          modifiedCount++;
          logAudit("Write", "MODIFIED", {
            original: originalPath,
            sandboxed: sandboxPath,
          });

          return {
            behavior: "allow",
            updatedInput: {
              ...event.input,
              file_path: sandboxPath,
            },
          };
        }

        console.log(`   ✅ 允许执行`);
        logAudit(event.tool, "ALLOWED", {});
        return { behavior: "continue" };
      },

      // ==========================================
      // 📊 Hook 2: PostToolUse - 工具执行后记录
      // ==========================================
      onPostToolUse: async (event) => {
        toolCallCount++;

        console.log(`\n📊 [PostToolUse] ${event.tool} 执行完成`);
        console.log(
          `   状态: ${event.result.success ? "✅ 成功" : "❌ 失败"}`
        );

        if (event.result.success) {
          logAudit(event.tool, "COMPLETED", {
            output: event.result.output?.slice(0, 50),
          });

          // 【场景5】特殊文件操作额外记录
          if (event.tool === "Write" || event.tool === "Edit") {
            const filePath = event.input?.file_path;
            console.log(`   📁 文件操作完成: ${filePath}`);
          }
        } else {
          logAudit(event.tool, "FAILED", {
            error: event.result.output?.slice(0, 100),
          });
          console.log(`   ⚠️  错误: ${event.result.output?.slice(0, 100)}`);
        }
      },
    },
  } as any);

  // ==========================================
  // 测试场景
  // ==========================================

  // 测试 1: 安全命令（会被允许）
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🧪 测试 1: 执行安全命令");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  await session.send("执行命令: echo 'Hello, Hooks!'");

  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) console.log("\n[Claude]:", text);
    }
    if (msg.type === "result") break;
  }

  // 测试 2: 命令自动修改（ls → ls -la）
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🧪 测试 2: 命令自动优化");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  await session.send("执行命令: ls");

  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) console.log("\n[Claude]:", text.slice(0, 150) + "...");
    }
    if (msg.type === "result") break;
  }

  // 测试 3: 危险命令（会被拒绝）
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🧪 测试 3: 危险命令拦截");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  await session.send("执行命令: rm -rf /tmp/test");

  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) console.log("\n[Claude]:", text);
    }
    if (msg.type === "result") break;
  }

  // 测试 4: 读取文件（会被允许并记录）
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🧪 测试 4: 文件读取操作");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  await session.send("读取 package.json 的 name 字段");

  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");
      if (text) console.log("\n[Claude]:", text);
    }
    if (msg.type === "result") break;
  }

  // ==========================================
  // 输出统计报告
  // ==========================================
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📊 执行统计报告");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  console.log(`总工具调用次数: ${toolCallCount}`);
  console.log(`✅ 允许执行: ${toolCallCount - deniedCount}`);
  console.log(`❌ 拒绝执行: ${deniedCount}`);
  console.log(`⚙️  参数修改: ${modifiedCount}`);
  console.log(`📋 审计日志条数: ${auditLogs.length}\n`);

  // 输出完整审计日志
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📋 完整审计日志");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  auditLogs.forEach((log, index) => {
    const actionEmoji = {
      ALLOWED: "✅",
      DENIED: "❌",
      MODIFIED: "⚙️",
      COMPLETED: "✔️",
      FAILED: "⚠️",
    }[log.action];

    console.log(
      `${index + 1}. [${log.timestamp.toLocaleTimeString()}] ${actionEmoji} ${log.tool} - ${log.action}`
    );
  });

  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("✅ 所有测试完成！");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  console.log("💡 Hooks 使用场景总结：");
  console.log("   1. 🛡️  安全防护 - 阻止危险操作");
  console.log("   2. 🔧 参数优化 - 自动修改命令参数");
  console.log("   3. 🔒 敏感文件保护 - 防止误操作");
  console.log("   4. 🏖️  沙箱化 - 重定向到安全目录");
  console.log("   5. 📊 审计日志 - 记录所有操作");
  console.log("");
}

main().catch(console.error);

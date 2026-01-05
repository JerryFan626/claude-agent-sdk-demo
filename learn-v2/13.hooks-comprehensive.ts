import { unstable_v2_createSession } from "@anthropic-ai/claude-agent-sdk";

/**
 * 🎯 综合 Hooks 示例 - 展示多种钩子的使用
 *
 * 包含的 Hooks：
 * 1. onSessionStart - 会话开始时初始化
 * 2. onUserPromptSubmit - 用户提交提示时注入上下文
 * 3. onPreToolUse - 工具执行前的安全检查
 * 4. onPostToolUse - 工具执行后的日志记录
 * 5. onStop - 代理停止时的清理工作
 * 6. onNotification - 接收代理通知消息
 */

// 模拟日志系统
const logs: Array<{
  time: Date;
  type: string;
  tool?: string;
  action: string;
  details?: any;
}> = [];

function addLog(type: string, action: string, details?: any) {
  logs.push({
    time: new Date(),
    type,
    action,
    details,
  });
  console.log(`📋 [LOG] ${type}: ${action}`);
  if (details) {
    console.log(`   详情: ${JSON.stringify(details, null, 2)}`);
  }
}

async function main() {
  console.log("🎯 综合 Hooks 示例\n");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  // 用于统计的计数器
  let toolUseCount = 0;
  let deniedToolCount = 0;

  await using session = unstable_v2_createSession({
    model: "claude-sonnet-4-5-20250929",

    hooks: {
      // 🎬 Hook 1: 会话开始时触发
      onSessionStart: async (event) => {
        console.log("🎬 Hook: onSessionStart - 会话开始");
        console.log(`   会话 ID: ${event.sessionId}`);
        addLog("SESSION", "会话开始", { sessionId: event.sessionId });
        console.log("");

        // 可以在这里做初始化工作：
        // - 连接数据库
        // - 加载配置
        // - 初始化日志系统
        // - 发送开始通知
      },

      // 📝 Hook 2: 用户提交提示时触发（可以注入额外上下文）
      onUserPromptSubmit: async (event) => {
        console.log("📝 Hook: onUserPromptSubmit - 用户提交提示");
        console.log(`   原始提示: ${event.userPrompt.slice(0, 50)}...`);

        addLog("USER_PROMPT", "用户提交", {
          prompt: event.userPrompt.slice(0, 100),
        });

        // 可以在这里注入额外的系统提示或上下文
        // 例如：当前时间、用户权限、环境信息等
        const injectedContext = `\n\n[系统注入] 当前时间: ${new Date().toLocaleString("zh-CN")}`;

        console.log(`   注入上下文: ${injectedContext}`);
        console.log("");

        return {
          systemMessage: injectedContext,
        };
      },

      // 🛡️ Hook 3: 工具执行前的安全检查
      onPreToolUse: async (event) => {
        console.log(`🛡️ Hook: onPreToolUse - 工具执行前检查`);
        console.log(`   工具: ${event.tool}`);
        console.log(`   输入: ${JSON.stringify(event.input)}`);

        addLog("PRE_TOOL", `准备执行 ${event.tool}`, event.input);

        // 安全检查规则
        if (event.tool === "Bash") {
          const command = event.input?.command || "";

          // 规则1: 阻止危险命令
          const dangerousPatterns = [
            "rm -rf",
            "sudo",
            "> /dev/",
            "format",
            "del /f",
          ];

          for (const pattern of dangerousPatterns) {
            if (command.includes(pattern)) {
              console.log(`   ❌ 拒绝: 包含危险模式 "${pattern}"`);
              deniedToolCount++;

              addLog("SECURITY", `阻止危险命令`, { command, pattern });
              console.log("");

              return {
                behavior: "deny",
                message: `安全策略：禁止执行包含 "${pattern}" 的命令`,
              };
            }
          }

          // 规则2: 修改命令参数（例如添加安全标志）
          if (command.startsWith("ls")) {
            console.log(`   ⚙️ 修改: 为 ls 命令添加 -la 参数`);
            return {
              behavior: "allow",
              updatedInput: {
                command: command.replace("ls", "ls -la"),
              },
            };
          }
        }

        // 规则3: 阻止修改 .env 文件
        if (event.tool === "Write" || event.tool === "Edit") {
          const filePath = event.input?.file_path || "";
          if (filePath.endsWith(".env")) {
            console.log(`   ❌ 拒绝: 不允许修改 .env 文件`);
            deniedToolCount++;

            addLog("SECURITY", "阻止修改 .env", { filePath });
            console.log("");

            return {
              behavior: "deny",
              message: "安全策略：禁止修改 .env 配置文件",
            };
          }
        }

        console.log(`   ✅ 允许执行`);
        console.log("");

        return { behavior: "continue" };
      },

      // 📊 Hook 4: 工具执行后的日志记录
      onPostToolUse: async (event) => {
        toolUseCount++;

        console.log(`📊 Hook: onPostToolUse - 工具执行完成`);
        console.log(`   工具: ${event.tool}`);
        console.log(`   状态: ${event.result.success ? "✅ 成功" : "❌ 失败"}`);

        // 记录执行结果
        addLog("POST_TOOL", `${event.tool} 执行完成`, {
          success: event.result.success,
          output: event.result.output?.slice(0, 100),
        });

        // 可以在这里做：
        // - 记录审计日志
        // - 统计工具使用情况
        // - 发送监控指标
        // - 备份重要操作结果

        if (!event.result.success) {
          console.log(`   ⚠️ 错误信息: ${event.result.output}`);
        } else if (event.result.output) {
          console.log(
            `   📤 输出: ${event.result.output.slice(0, 100)}${event.result.output.length > 100 ? "..." : ""}`
          );
        }

        console.log("");
      },

      // 🔔 Hook 5: 接收代理通知消息
      onNotification: async (event) => {
        console.log(`🔔 Hook: onNotification - 代理通知`);
        console.log(`   消息: ${event.message}`);

        addLog("NOTIFICATION", "收到通知", { message: event.message });

        // 可以在这里：
        // - 发送 Slack 通知
        // - 发送邮件
        // - 更新监控面板
        // - 触发其他系统

        console.log("");
      },

      // 🛑 Hook 6: 代理停止时的清理工作
      onStop: async (event) => {
        console.log("🛑 Hook: onStop - 代理停止");
        console.log(`   停止原因: ${event.reason}`);

        addLog("STOP", "代理停止", { reason: event.reason });

        // 输出统计信息
        console.log("\n📈 执行统计:");
        console.log(`   总工具调用次数: ${toolUseCount}`);
        console.log(`   被拒绝的调用: ${deniedToolCount}`);
        console.log(`   总日志条数: ${logs.length}`);

        // 可以在这里做：
        // - 保存会话状态
        // - 关闭数据库连接
        // - 清理临时文件
        // - 发送完成通知
        // - 生成报告

        console.log("");
      },
    },
  } as any);

  // 测试场景 1: 执行安全命令
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🧪 测试 1: 执行安全命令\n");

  await session.send("请执行命令: echo 'Hello from hooks!'");

  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");

      if (text) {
        console.log("[Claude]:", text);
      }
    }

    if (msg.type === "result") {
      break;
    }
  }

  // 测试场景 2: 尝试执行危险命令（会被拒绝）
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🧪 测试 2: 尝试执行危险命令\n");

  await session.send("请执行命令: rm -rf /tmp/test");

  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");

      if (text) {
        console.log("[Claude]:", text);
      }
    }

    if (msg.type === "result") {
      break;
    }
  }

  // 测试场景 3: 读取文件（会触发日志记录）
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🧪 测试 3: 读取文件\n");

  await session.send("读取当前目录下的 package.json 文件的 name 字段");

  for await (const msg of session.stream()) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((block: any) => block.type === "text")
        .map((block: any) => block.text)
        .join("");

      if (text) {
        console.log("[Claude]:", text);
      }
    }

    if (msg.type === "result") {
      break;
    }
  }

  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("✅ 所有测试完成！");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  // 输出完整日志
  console.log("📋 完整日志记录:");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  logs.forEach((log, index) => {
    console.log(
      `${index + 1}. [${log.time.toLocaleTimeString("zh-CN")}] ${log.type}: ${log.action}`
    );
  });
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main().catch(console.error);

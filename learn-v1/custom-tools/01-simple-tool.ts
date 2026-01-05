/**
 * 🎯 自定义工具快速上手示例
 *
 * 这个文件展示如何创建和使用一个简单的自定义工具
 * 包含：工具定义 + MCP 服务器打包 + 使用示例
 */

import { query, tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

// ============================================
// 1️⃣ 定义自定义工具
// ============================================
const calculatorTool = tool(
  // 工具名称
  "calculate",

  // 工具描述（告诉 Claude 这个工具是做什么的）
  "执行简单的数学计算",

  // 参数定义（使用 zod 进行类型验证）
  {
    expression: z.string().describe("数学表达式，例如：2 + 2, 10 * 5")
  },

  // 工具的实际处理函数
  async (args) => {
    console.log(`🔧 工具被调用：计算 ${args.expression}`);

    try {
      // 简单的计算（实际项目中应该用安全的计算库）
      const result = eval(args.expression);

      // 返回结果（必须是这个格式）
      return {
        content: [{
          type: "text",
          text: `${args.expression} = ${result}`
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `计算出错：${error}`
        }]
      };
    }
  }
);

// ============================================
// 2️⃣ 将工具打包为 MCP 服务器（必需步骤）
// ============================================
const myToolServer = createSdkMcpServer({
  name: "my-tools",        // 服务器名称
  version: "1.0.0",
  tools: [calculatorTool]   // 可以放多个工具
});

// ============================================
// 3️⃣ 使用自定义工具
// ============================================
async function* createPrompt() {
  // ⚠️ 使用自定义工具时必须用 async generator，不能用字符串
  yield {
    type: "user" as const,
    message: {
      role: "user" as const,
      content: "帮我计算一下 123 + 456 等于多少？"
    }
  };
}

async function main() {
  console.log("🚀 开始测试自定义工具...\n");

  for await (const message of query({
    prompt: createPrompt(),

    options: {
      // 配置自定义工具服务器
      mcpServers: {
        "my-tools": myToolServer  // 服务器名称: 服务器实例
      },

      // 可选：指定允许使用的工具
      // 格式：mcp__{服务器名}__{工具名}
      allowedTools: ["mcp__my-tools__calculate"],

      maxTurns: 3
    }
  })) {
    // 打印所有消息
    if (message.type === "text") {
      console.log("💬 Claude:", message.text);
    } else if (message.type === "tool_use") {
      console.log(`🔧 调用工具: ${message.tool_name}`);
      console.log("   参数:", message.params);
    } else if (message.type === "result" && message.subtype === "success") {
      console.log("\n✅ 最终结果:", message.result);
    }
  }
}

// 运行
main().catch(console.error);

/**
 * 📝 运行方式：
 * npx tsx learn-v1/custom-tools/simple-tool-demo.ts
 *
 * 🎯 核心概念：
 *
 * 1. tool() - 定义工具的 4 个参数：
 *    - name: 工具名称
 *    - description: 工具描述（给 Claude 看的）
 *    - schema: 参数定义（用 zod）
 *    - handler: 处理函数（实际执行的代码）
 *
 * 2. createSdkMcpServer() - 打包工具为服务器：
 *    - name: 服务器名称
 *    - version: 版本号
 *    - tools: 工具数组
 *
 * 3. query() 使用工具：
 *    - mcpServers: 传入服务器
 *    - allowedTools: 指定允许的工具（可选）
 *    - 必须使用 async generator 作为 prompt
 */

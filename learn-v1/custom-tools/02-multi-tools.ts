/**
 * 🎯 多工具示例
 *
 * 这个示例展示：
 * 1. 如何在一个 MCP 服务器中定义多个工具
 * 2. 如何使用 allowedTools 控制哪些工具可用
 * 3. Claude 如何智能选择和组合使用多个工具
 */

import { query, tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

// ============================================
// 1️⃣ 定义多个工具
// ============================================

// 工具1：计算器
const calculatorTool = tool(
  "calculate",
  "执行数学计算",
  {
    expression: z.string().describe("数学表达式，例如：2 + 2")
  },
  async (args) => {
    console.log(`🔧 [计算器] 计算: ${args.expression}`);
    try {
      const result = eval(args.expression);
      return {
        content: [{
          type: "text",
          text: `计算结果: ${args.expression} = ${result}`
        }]
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `计算错误: ${error}` }]
      };
    }
  }
);

// 工具2：文本翻译（模拟）
const translateTool = tool(
  "translate",
  "将文本翻译成指定语言",
  {
    text: z.string().describe("要翻译的文本"),
    targetLang: z.enum(["en", "es", "fr", "de", "ja"]).describe("目标语言")
  },
  async (args) => {
    console.log(`🔧 [翻译器] 翻译 "${args.text}" 到 ${args.targetLang}`);

    // 模拟翻译（实际应该调用翻译 API）
    const translations: Record<string, Record<string, string>> = {
      "hello": { en: "hello", es: "hola", fr: "bonjour", de: "hallo", ja: "こんにちは" },
      "world": { en: "world", es: "mundo", fr: "monde", de: "welt", ja: "世界" }
    };

    const word = args.text.toLowerCase();
    const translated = translations[word]?.[args.targetLang] || `[${args.text}的${args.targetLang}翻译]`;

    return {
      content: [{
        type: "text",
        text: `翻译结果: "${args.text}" -> "${translated}" (${args.targetLang})`
      }]
    };
  }
);

// 工具3：获取当前时间
const timeTool = tool(
  "get_current_time",
  "获取当前日期和时间",
  {
    timezone: z.string().optional().describe("时区，例如：Asia/Shanghai")
  },
  async (args) => {
    console.log(`🔧 [时钟] 获取时间，时区: ${args.timezone || "本地"}`);

    const now = new Date();
    const timeStr = args.timezone
      ? now.toLocaleString("zh-CN", { timeZone: args.timezone })
      : now.toLocaleString("zh-CN");

    return {
      content: [{
        type: "text",
        text: `当前时间: ${timeStr}`
      }]
    };
  }
);

// 工具4：生成随机数
const randomTool = tool(
  "random_number",
  "生成指定范围内的随机数",
  {
    min: z.number().describe("最小值"),
    max: z.number().describe("最大值"),
    count: z.number().optional().default(1).describe("生成数量")
  },
  async (args) => {
    console.log(`🔧 [随机数] 生成 ${args.count} 个随机数 [${args.min}, ${args.max}]`);

    const numbers = Array.from({ length: args.count }, () =>
      Math.floor(Math.random() * (args.max - args.min + 1)) + args.min
    );

    return {
      content: [{
        type: "text",
        text: `随机数: ${numbers.join(", ")}`
      }]
    };
  }
);

// ============================================
// 2️⃣ 将所有工具打包到一个 MCP 服务器
// ============================================
const utilityServer = createSdkMcpServer({
  name: "utilities",
  version: "1.0.0",
  tools: [
    calculatorTool,
    translateTool,
    timeTool,
    randomTool
  ]
});

// ============================================
// 3️⃣ 使用多个工具
// ============================================

// 示例 A: 允许所有工具
async function* promptAllTools() {
  yield {
    type: "user" as const,
    message: {
      role: "user" as const,
      content: "请帮我：1) 计算 15 * 8，2) 获取当前时间，3) 生成一个1-100的随机数"
    }
  };
}

// 示例 B: 只允许部分工具
async function* promptLimitedTools() {
  yield {
    type: "user" as const,
    message: {
      role: "user" as const,
      content: "计算 100 / 4 的结果，然后把 'hello' 翻译成西班牙语"
    }
  };
}

async function runDemo(demoName: string, promptGen: any, allowedTools?: string[]) {
  console.log(`\n${"=".repeat(50)}`);
  console.log(`🎬 ${demoName}`);
  console.log(`${"=".repeat(50)}\n`);

  if (allowedTools) {
    console.log("✅ 允许的工具:", allowedTools.map(t => t.split("__")[2]).join(", "));
  } else {
    console.log("✅ 允许所有工具");
  }
  console.log();

  for await (const message of query({
    prompt: promptGen(),
    options: {
      mcpServers: {
        "utilities": utilityServer
      },
      allowedTools: allowedTools,  // 如果为 undefined，则允许所有工具
      maxTurns: 5
    }
  })) {
    if (message.type === "text") {
      console.log("💬 Claude:", message.text);
    } else if (message.type === "tool_use") {
      console.log(`   └─ 使用工具: ${message.tool_name.split("__")[2]}`);
    } else if (message.type === "result" && message.subtype === "success") {
      console.log("\n✅ 完成!\n");
    }
  }
}

async function main() {
  console.log("🚀 多工具演示开始...\n");

  // 演示 1: 使用所有工具
  await runDemo(
    "演示 1: 允许使用所有工具",
    promptAllTools
  );

  // 演示 2: 限制只能使用计算器和翻译器
  await runDemo(
    "演示 2: 只允许使用计算器和翻译器",
    promptLimitedTools,
    [
      "mcp__utilities__calculate",
      "mcp__utilities__translate"
    ]
  );

  console.log("\n🎉 所有演示完成!");
}

// 运行
main().catch(console.error);

/**
 * 📝 运行方式：
 * npx tsx learn-v1/custom-tools/02-multi-tools.ts
 *
 * 🎯 核心概念：
 *
 * 1. 多工具服务器：
 *    - 一个 MCP 服务器可以包含多个工具
 *    - 工具之间互相独立
 *    - Claude 会智能选择需要的工具
 *
 * 2. allowedTools 控制：
 *    - 不设置 = 允许所有工具
 *    - 设置数组 = 只允许指定的工具
 *    - 格式：mcp__{server_name}__{tool_name}
 *
 * 3. Claude 的工具使用：
 *    - 会根据用户请求自动选择合适的工具
 *    - 可以连续使用多个工具
 *    - 会组合多个工具的结果给出最终答案
 *
 * 💡 试试看：
 * - 修改提示词，让 Claude 使用不同的工具组合
 * - 添加你自己的自定义工具
 * - 尝试不同的 allowedTools 配置
 */

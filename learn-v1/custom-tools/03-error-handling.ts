/**
 * 🎯 错误处理与验证
 *
 * 这个示例展示：
 * 1. 如何在工具中进行输入验证
 * 2. 如何优雅地处理错误
 * 3. 如何返回有意义的错误信息给 Claude
 * 4. zod 的高级验证功能
 */

import { query, tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

// ============================================
// 1️⃣ 使用 zod 进行高级参数验证
// ============================================

const divisionTool = tool(
  "divide",
  "除法运算，支持保留小数位数",
  {
    // zod 可以做很多验证
    dividend: z.number().describe("被除数"),
    divisor: z.number()
      .refine(n => n !== 0, { message: "除数不能为0" })  // 自定义验证
      .describe("除数"),
    precision: z.number()
      .int()                    // 必须是整数
      .min(0)                   // 最小值
      .max(10)                  // 最大值
      .default(2)               // 默认值
      .describe("小数精度（0-10）")
  },
  async (args) => {
    console.log(`🔧 [除法] ${args.dividend} ÷ ${args.divisor}, 精度: ${args.precision}`);

    try {
      // 即使 zod 验证通过，我们也可以添加额外的业务逻辑验证
      if (!Number.isFinite(args.dividend) || !Number.isFinite(args.divisor)) {
        return {
          content: [{
            type: "text",
            text: "❌ 错误：输入包含无效数字（Infinity 或 NaN）"
          }]
        };
      }

      const result = args.dividend / args.divisor;
      const formatted = result.toFixed(args.precision);

      return {
        content: [{
          type: "text",
          text: `✅ 计算结果: ${args.dividend} ÷ ${args.divisor} = ${formatted}`
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `❌ 计算出错: ${error instanceof Error ? error.message : String(error)}`
        }]
      };
    }
  }
);

// ============================================
// 2️⃣ 处理外部 API 可能的错误
// ============================================

const weatherTool = tool(
  "get_weather",
  "获取指定城市的天气信息",
  {
    city: z.string()
      .min(1, "城市名不能为空")
      .max(100, "城市名太长")
      .describe("城市名称"),
    country: z.string()
      .length(2, "国家代码必须是2个字母")
      .toUpperCase()  // 自动转大写
      .optional()
      .describe("国家代码（例如：US, CN）")
  },
  async (args) => {
    console.log(`🔧 [天气] 查询: ${args.city}${args.country ? `, ${args.country}` : ''}`);

    try {
      // 模拟 API 调用（实际应该调用真实的天气 API）
      const cityData: Record<string, { temp: number, condition: string }> = {
        "beijing": { temp: 15, condition: "晴天" },
        "shanghai": { temp: 20, condition: "多云" },
        "guangzhou": { temp: 25, condition: "小雨" }
      };

      const data = cityData[args.city.toLowerCase()];

      if (!data) {
        return {
          content: [{
            type: "text",
            text: `❌ 错误：找不到城市 "${args.city}" 的天气信息。\n` +
                  `💡 支持的城市：Beijing, Shanghai, Guangzhou`
          }]
        };
      }

      return {
        content: [{
          type: "text",
          text: `🌤️ ${args.city} 的天气:\n` +
                `- 温度: ${data.temp}°C\n` +
                `- 状况: ${data.condition}`
        }]
      };
    } catch (error) {
      // 区分不同类型的错误
      if (error instanceof TypeError) {
        return {
          content: [{ type: "text", text: `❌ 网络错误：无法连接到天气服务` }]
        };
      }

      return {
        content: [{
          type: "text",
          text: `❌ 未知错误: ${error instanceof Error ? error.message : '发生了意外错误'}`
        }]
      };
    }
  }
);

// ============================================
// 3️⃣ 处理异步操作超时
// ============================================

const slowApiTool = tool(
  "slow_api_call",
  "模拟一个可能超时的慢速 API 调用",
  {
    delay: z.number()
      .min(0)
      .max(10000)
      .describe("延迟毫秒数（0-10000）"),
    shouldFail: z.boolean()
      .default(false)
      .describe("是否模拟失败")
  },
  async (args) => {
    console.log(`🔧 [慢速API] 延迟: ${args.delay}ms, 失败: ${args.shouldFail}`);

    try {
      // 设置超时
      const timeout = 5000; // 5秒超时
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      try {
        // 模拟异步操作
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            if (args.shouldFail) {
              reject(new Error("API 返回了错误"));
            } else {
              resolve("success");
            }
          }, args.delay);

          // 监听取消信号
          controller.signal.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(new Error("操作超时"));
          });
        });

        clearTimeout(timeoutId);

        return {
          content: [{
            type: "text",
            text: `✅ API 调用成功！（耗时 ${args.delay}ms）`
          }]
        };
      } catch (error) {
        clearTimeout(timeoutId);
        throw error;
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);

      if (errorMsg.includes("超时")) {
        return {
          content: [{
            type: "text",
            text: `⏱️ 错误：操作超时（超过 5 秒）\n💡 提示：尝试减少延迟时间`
          }]
        };
      }

      return {
        content: [{
          type: "text",
          text: `❌ API 调用失败: ${errorMsg}`
        }]
      };
    }
  }
);

// ============================================
// 4️⃣ 打包所有工具
// ============================================

const errorHandlingServer = createSdkMcpServer({
  name: "error-handling-demo",
  version: "1.0.0",
  tools: [divisionTool, weatherTool, slowApiTool]
});

// ============================================
// 5️⃣ 测试各种错误场景
// ============================================

async function* testScenario(scenario: string) {
  const scenarios: Record<string, string> = {
    "division-zero": "计算 10 除以 0",
    "division-ok": "计算 100 除以 3，保留 4 位小数",
    "weather-not-found": "查询 Tokyo 的天气",
    "weather-ok": "查询 Beijing 的天气",
    "slow-timeout": "调用慢速 API，延迟 6000 毫秒",
    "slow-ok": "调用慢速 API，延迟 1000 毫秒",
    "slow-fail": "调用慢速 API，延迟 500 毫秒，并让它失败"
  };

  yield {
    type: "user" as const,
    message: {
      role: "user" as const,
      content: scenarios[scenario] || "未知场景"
    }
  };
}

async function runTest(name: string, scenario: string) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`📝 测试: ${name}`);
  console.log(`${"=".repeat(60)}\n`);

  for await (const message of query({
    prompt: testScenario(scenario),
    options: {
      mcpServers: { "error-handling-demo": errorHandlingServer },
      maxTurns: 3
    }
  })) {
    if (message.type === "text") {
      console.log("💬 Claude:", message.text);
    } else if (message.type === "tool_use") {
      console.log(`🔧 调用: ${message.tool_name.split("__")[2]}`);
      console.log(`   参数: ${JSON.stringify(message.params)}`);
    } else if (message.type === "result" && message.subtype === "error") {
      console.log("❌ 错误:", message.error);
    }
  }
}

async function main() {
  console.log("🚀 错误处理演示开始...\n");
  console.log("这个示例会测试各种错误场景，观察工具如何处理它们。\n");

  // 测试除零错误
  await runTest("除零错误", "division-zero");

  // 测试正常除法
  await runTest("正常除法", "division-ok");

  // 测试城市不存在
  await runTest("城市不存在", "weather-not-found");

  // 测试正常天气查询
  await runTest("正常天气查询", "weather-ok");

  // 测试超时
  await runTest("API 超时", "slow-timeout");

  // 测试正常慢速调用
  await runTest("正常慢速调用", "slow-ok");

  // 测试 API 失败
  await runTest("API 失败", "slow-fail");

  console.log("\n🎉 所有测试完成!");
}

// 运行
main().catch(console.error);

/**
 * 📝 运行方式：
 * npx tsx learn-v1/custom-tools/03-error-handling.ts
 *
 * 🎯 核心学习点：
 *
 * 1. zod 验证功能：
 *    - .min(), .max() - 范围验证
 *    - .refine() - 自定义验证逻辑
 *    - .default() - 默认值
 *    - .optional() - 可选参数
 *    - .int() - 整数验证
 *
 * 2. 错误处理策略：
 *    - try-catch 捕获异常
 *    - 返回有意义的错误信息
 *    - 区分不同类型的错误
 *    - 提供解决建议
 *
 * 3. 超时处理：
 *    - 使用 AbortController
 *    - 设置合理的超时时间
 *    - 清理资源
 *
 * 4. 用户体验：
 *    - 清晰的错误消息
 *    - 使用 emoji 区分状态
 *    - 提供解决方案提示
 *
 * 💡 最佳实践：
 * - 永远不要让工具抛出未捕获的异常
 * - 返回的错误信息要对 Claude（和用户）有帮助
 * - 使用 zod 在参数层面就防止错误
 * - 为外部 API 调用设置超时
 */

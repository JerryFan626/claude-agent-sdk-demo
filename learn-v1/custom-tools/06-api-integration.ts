/**
 * 🎯 实际场景：API 集成
 *
 * 这个示例展示：
 * 1. 如何集成真实的外部 API
 * 2. 如何处理 API 认证
 * 3. 如何缓存 API 响应
 * 4. 如何处理 API 限流和重试
 * 5. 构建一个完整的 API 网关工具
 */

import { query, tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

// ============================================
// 简单的内存缓存
// ============================================
class SimpleCache {
  private cache = new Map<string, { data: any; timestamp: number }>();
  private ttl: number;

  constructor(ttlMinutes: number = 5) {
    this.ttl = ttlMinutes * 60 * 1000;
  }

  get(key: string): any | null {
    const item = this.cache.get(key);
    if (!item) return null;

    // 检查是否过期
    if (Date.now() - item.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }

    return item.data;
  }

  set(key: string, data: any): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    });
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }
}

const apiCache = new SimpleCache(5); // 5分钟缓存

// ============================================
// 重试逻辑
// ============================================
async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  maxRetries: number = 3
): Promise<Response> {
  let lastError: Error | null = null;

  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await fetch(url, options);

      // 如果是 429 (Too Many Requests)，等待后重试
      if (response.status === 429) {
        const retryAfter = parseInt(response.headers.get("Retry-After") || "5");
        console.log(`   ⏳ API 限流，等待 ${retryAfter} 秒后重试...`);
        await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
        continue;
      }

      return response;
    } catch (error) {
      lastError = error as Error;
      if (i < maxRetries - 1) {
        const delay = Math.pow(2, i) * 1000; // 指数退避
        console.log(`   ⚠️ 请求失败，${delay}ms 后重试... (${i + 1}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError || new Error("请求失败");
}

// ============================================
// 1️⃣ 天气 API（真实 API）
// ============================================
const weatherApiTool = tool(
  "get_weather",
  "获取指定地点的当前天气（使用 Open-Meteo 免费 API）",
  {
    latitude: z.number()
      .min(-90).max(90)
      .describe("纬度（-90 到 90）"),
    longitude: z.number()
      .min(-180).max(180)
      .describe("经度（-180 到 180）"),
    units: z.enum(["celsius", "fahrenheit"])
      .default("celsius")
      .describe("温度单位")
  },
  async (args) => {
    console.log(`🔧 [天气API] ${args.latitude}, ${args.longitude} (${args.units})`);

    // 检查缓存
    const cacheKey = `weather:${args.latitude}:${args.longitude}:${args.units}`;
    const cached = apiCache.get(cacheKey);
    if (cached) {
      console.log("   ✨ 使用缓存数据");
      return cached;
    }

    try {
      const tempUnit = args.units === "fahrenheit" ? "fahrenheit" : "celsius";
      const url = `https://api.open-meteo.com/v1/forecast?` +
        `latitude=${args.latitude}&` +
        `longitude=${args.longitude}&` +
        `current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&` +
        `temperature_unit=${tempUnit}`;

      const response = await fetchWithRetry(url);

      if (!response.ok) {
        throw new Error(`API 返回错误: ${response.status}`);
      }

      const data = await response.json();
      const current = data.current;

      // 天气代码映射
      const weatherCodes: Record<number, string> = {
        0: "晴天", 1: "基本晴朗", 2: "部分多云", 3: "多云",
        45: "有雾", 48: "霜雾",
        51: "小毛毛雨", 53: "中毛毛雨", 55: "大毛毛雨",
        61: "小雨", 63: "中雨", 65: "大雨",
        71: "小雪", 73: "中雪", 75: "大雪",
        95: "雷暴"
      };

      const weatherDesc = weatherCodes[current.weather_code] || "未知";
      const unit = args.units === "fahrenheit" ? "°F" : "°C";

      const result = {
        content: [{
          type: "text" as const,
          text: `🌤️ 天气信息\n\n` +
                `📍 位置: ${args.latitude}°, ${args.longitude}°\n` +
                `🌡️ 温度: ${current.temperature_2m}${unit}\n` +
                `💧 湿度: ${current.relative_humidity_2m}%\n` +
                `💨 风速: ${current.wind_speed_10m} km/h\n` +
                `☁️ 状况: ${weatherDesc}`
        }]
      };

      // 缓存结果
      apiCache.set(cacheKey, result);

      return result;
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `❌ 获取天气失败: ${error instanceof Error ? error.message : String(error)}`
        }]
      };
    }
  }
);

// ============================================
// 2️⃣ GitHub API（需要 token）
// ============================================
const githubRepoTool = tool(
  "get_github_repo",
  "获取 GitHub 仓库信息",
  {
    owner: z.string().describe("仓库所有者"),
    repo: z.string().describe("仓库名称")
  },
  async (args) => {
    console.log(`🔧 [GitHub] ${args.owner}/${args.repo}`);

    // 检查缓存
    const cacheKey = `github:${args.owner}:${args.repo}`;
    const cached = apiCache.get(cacheKey);
    if (cached) {
      console.log("   ✨ 使用缓存数据");
      return cached;
    }

    try {
      const url = `https://api.github.com/repos/${args.owner}/${args.repo}`;

      // GitHub API 建议添加 User-Agent
      const response = await fetchWithRetry(url, {
        headers: {
          "User-Agent": "Claude-Agent-SDK-Demo",
          // 如果有 GitHub token，可以添加：
          // "Authorization": `Bearer ${process.env.GITHUB_TOKEN}`
        }
      });

      if (response.status === 404) {
        return {
          content: [{
            type: "text",
            text: `❌ 仓库不存在: ${args.owner}/${args.repo}`
          }]
        };
      }

      if (!response.ok) {
        throw new Error(`GitHub API 错误: ${response.status}`);
      }

      const data = await response.json();

      const result = {
        content: [{
          type: "text" as const,
          text: `📦 GitHub 仓库信息\n\n` +
                `名称: ${data.full_name}\n` +
                `描述: ${data.description || "无描述"}\n` +
                `⭐ Stars: ${data.stargazers_count}\n` +
                `🍴 Forks: ${data.forks_count}\n` +
                `👁️ Watchers: ${data.watchers_count}\n` +
                `🐛 Issues: ${data.open_issues_count}\n` +
                `📝 语言: ${data.language || "未知"}\n` +
                `📅 创建: ${new Date(data.created_at).toLocaleDateString("zh-CN")}\n` +
                `🔄 更新: ${new Date(data.updated_at).toLocaleDateString("zh-CN")}\n` +
                `🔗 链接: ${data.html_url}`
        }]
      };

      apiCache.set(cacheKey, result);

      return result;
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `❌ 获取仓库信息失败: ${error instanceof Error ? error.message : String(error)}`
        }]
      };
    }
  }
);

// ============================================
// 3️⃣ 通用 HTTP 请求工具
// ============================================
const httpRequestTool = tool(
  "http_request",
  "发送 HTTP 请求（GET、POST 等）",
  {
    url: z.string().url().describe("请求 URL"),
    method: z.enum(["GET", "POST", "PUT", "DELETE", "PATCH"])
      .default("GET")
      .describe("HTTP 方法"),
    headers: z.record(z.string())
      .optional()
      .describe("请求头"),
    body: z.string()
      .optional()
      .describe("请求体（JSON 字符串）"),
    timeout: z.number()
      .default(10000)
      .describe("超时时间（毫秒）")
  },
  async (args) => {
    console.log(`🔧 [HTTP] ${args.method} ${args.url}`);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), args.timeout);

      const response = await fetch(args.url, {
        method: args.method,
        headers: {
          "Content-Type": "application/json",
          ...args.headers
        },
        body: args.body,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      const contentType = response.headers.get("content-type");
      let body: any;

      if (contentType?.includes("application/json")) {
        body = await response.json();
      } else {
        body = await response.text();
      }

      return {
        content: [{
          type: "text",
          text: `📡 HTTP 响应\n\n` +
                `状态: ${response.status} ${response.statusText}\n` +
                `类型: ${contentType || "未知"}\n\n` +
                `响应体:\n${"=".repeat(50)}\n` +
                `${typeof body === "string" ? body : JSON.stringify(body, null, 2)}\n` +
                `${"=".repeat(50)}`
        }]
      };
    } catch (error) {
      if ((error as Error).name === "AbortError") {
        return {
          content: [{
            type: "text",
            text: `⏱️ 请求超时（超过 ${args.timeout}ms）`
          }]
        };
      }

      return {
        content: [{
          type: "text",
          text: `❌ 请求失败: ${error instanceof Error ? error.message : String(error)}`
        }]
      };
    }
  }
);

// ============================================
// 4️⃣ 缓存管理工具
// ============================================
const cacheControlTool = tool(
  "cache_control",
  "管理 API 响应缓存",
  {
    action: z.enum(["clear", "stats"]).describe("操作类型")
  },
  async (args) => {
    console.log(`🔧 [缓存] ${args.action}`);

    if (args.action === "clear") {
      apiCache.clear();
      return {
        content: [{
          type: "text",
          text: "✅ 缓存已清空"
        }]
      };
    } else {
      return {
        content: [{
          type: "text",
          text: `📊 缓存统计\n\n缓存项数量: ${apiCache.size()}\nTTL: 5 分钟`
        }]
      };
    }
  }
);

// ============================================
// 5️⃣ 打包所有工具
// ============================================
const apiIntegrationServer = createSdkMcpServer({
  name: "api-integration",
  version: "1.0.0",
  tools: [
    weatherApiTool,
    githubRepoTool,
    httpRequestTool,
    cacheControlTool
  ]
});

// ============================================
// 6️⃣ 测试 API 集成
// ============================================
async function* testPrompt() {
  yield {
    type: "user" as const,
    message: {
      role: "user" as const,
      content: `请帮我完成以下任务：

1. 查询北京（纬度: 39.9042, 经度: 116.4074）的天气，使用摄氏度

2. 获取 GitHub 上 anthropics/anthropic-sdk-typescript 仓库的信息

3. 再次查询北京的天气（这次应该使用缓存）

4. 查看缓存统计信息`
    }
  };
}

async function main() {
  console.log("🚀 API 集成演示开始...\n");
  console.log("这个示例展示如何集成真实的外部 API\n");

  for await (const message of query({
    prompt: testPrompt(),
    options: {
      mcpServers: { "api-integration": apiIntegrationServer },
      maxTurns: 10
    }
  })) {
    if (message.type === "text") {
      console.log("\n💬 Claude:", message.text);
    } else if (message.type === "tool_use") {
      console.log(`\n🔧 调用: ${message.tool_name.split("__")[2]}`);
    } else if (message.type === "result" && message.subtype === "success") {
      console.log("\n✅ 所有任务完成!");
    }
  }
}

// 运行
main().catch(console.error);

/**
 * 📝 运行方式：
 * npx tsx learn-v1/custom-tools/06-api-integration.ts
 *
 * 🎯 核心学习点：
 *
 * 1. API 集成最佳实践：
 *    - 使用缓存减少 API 调用
 *    - 实现重试逻辑（指数退避）
 *    - 处理 API 限流 (429)
 *    - 设置超时避免长时间等待
 *
 * 2. 错误处理：
 *    - 网络错误
 *    - HTTP 错误状态码
 *    - 超时错误
 *    - JSON 解析错误
 *
 * 3. 性能优化：
 *    - 内存缓存（TTL）
 *    - 并发请求控制
 *    - 响应流式处理（大文件）
 *
 * 4. 安全性：
 *    - API 密钥管理（环境变量）
 *    - URL 验证
 *    - 请求头设置
 *    - 超时保护
 *
 * 5. 用户体验：
 *    - 清晰的进度提示
 *    - 重试时的等待提示
 *    - 缓存命中提示
 *    - 结构化的响应格式
 *
 * 💡 实际应用场景：
 * - API 网关/代理
 * - 数据聚合服务
 * - 第三方服务集成
 * - 监控和告警系统
 * - 自动化测试工具
 *
 * 🔐 安全提示：
 * - 永远不要在代码中硬编码 API 密钥
 * - 使用环境变量: process.env.API_KEY
 * - 对敏感数据进行加密
 * - 验证所有外部输入
 * - 限制 API 调用频率
 */

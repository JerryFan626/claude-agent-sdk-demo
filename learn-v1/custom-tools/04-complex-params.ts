/**
 * 🎯 复杂参数类型
 *
 * 这个示例展示：
 * 1. 如何使用嵌套对象作为参数
 * 2. 如何使用数组参数
 * 3. 如何使用枚举（enum）
 * 4. 如何组合多种复杂类型
 * 5. Claude 如何理解和填充这些复杂参数
 */

import { query, tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

// ============================================
// 1️⃣ 嵌套对象参数
// ============================================

const createUserTool = tool(
  "create_user",
  "创建一个新用户，包含个人信息和地址",
  {
    // 嵌套对象
    user: z.object({
      name: z.string().min(1).describe("用户姓名"),
      age: z.number().int().min(0).max(150).describe("年龄"),
      email: z.string().email().describe("邮箱地址"),
      // 再嵌套一层
      address: z.object({
        street: z.string().describe("街道地址"),
        city: z.string().describe("城市"),
        country: z.string().describe("国家"),
        zipCode: z.string().optional().describe("邮政编码（可选）")
      }).describe("地址信息")
    }).describe("用户信息"),

    sendWelcomeEmail: z.boolean()
      .default(true)
      .describe("是否发送欢迎邮件")
  },
  async (args) => {
    console.log("🔧 [创建用户] 接收到的参数:");
    console.log(JSON.stringify(args, null, 2));

    const { user, sendWelcomeEmail } = args;

    // 模拟创建用户
    const userId = Math.random().toString(36).substr(2, 9);

    let result = `✅ 用户创建成功！\n`;
    result += `- ID: ${userId}\n`;
    result += `- 姓名: ${user.name}\n`;
    result += `- 年龄: ${user.age}\n`;
    result += `- 邮箱: ${user.email}\n`;
    result += `- 地址: ${user.address.street}, ${user.address.city}, ${user.address.country}`;

    if (user.address.zipCode) {
      result += ` ${user.address.zipCode}`;
    }

    if (sendWelcomeEmail) {
      result += `\n📧 欢迎邮件已发送到 ${user.email}`;
    }

    return {
      content: [{ type: "text", text: result }]
    };
  }
);

// ============================================
// 2️⃣ 数组参数
// ============================================

const calculateStatsTool = tool(
  "calculate_stats",
  "计算一组数字的统计信息",
  {
    numbers: z.array(z.number())
      .min(1, "至少需要一个数字")
      .describe("数字数组"),
    operations: z.array(
      z.enum(["mean", "median", "sum", "min", "max", "count"])
    ).describe("要计算的统计项")
  },
  async (args) => {
    console.log(`🔧 [统计] 数字: [${args.numbers.join(", ")}]`);
    console.log(`   操作: [${args.operations.join(", ")}]`);

    const { numbers, operations } = args;
    const results: string[] = [];

    if (operations.includes("count")) {
      results.push(`数量: ${numbers.length}`);
    }

    if (operations.includes("sum")) {
      const sum = numbers.reduce((a, b) => a + b, 0);
      results.push(`总和: ${sum}`);
    }

    if (operations.includes("mean")) {
      const mean = numbers.reduce((a, b) => a + b, 0) / numbers.length;
      results.push(`平均值: ${mean.toFixed(2)}`);
    }

    if (operations.includes("min")) {
      results.push(`最小值: ${Math.min(...numbers)}`);
    }

    if (operations.includes("max")) {
      results.push(`最大值: ${Math.max(...numbers)}`);
    }

    if (operations.includes("median")) {
      const sorted = [...numbers].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      const median = sorted.length % 2 === 0
        ? (sorted[mid - 1] + sorted[mid]) / 2
        : sorted[mid];
      results.push(`中位数: ${median}`);
    }

    return {
      content: [{
        type: "text",
        text: `📊 统计结果:\n${results.map(r => `- ${r}`).join("\n")}`
      }]
    };
  }
);

// ============================================
// 3️⃣ 复杂的组合类型
// ============================================

const createOrderTool = tool(
  "create_order",
  "创建一个包含多个商品的订单",
  {
    customer: z.object({
      id: z.string().describe("客户ID"),
      name: z.string().describe("客户姓名")
    }).describe("客户信息"),

    // 对象数组
    items: z.array(
      z.object({
        productId: z.string().describe("商品ID"),
        name: z.string().describe("商品名称"),
        quantity: z.number().int().positive().describe("数量"),
        price: z.number().positive().describe("单价"),
        tags: z.array(z.string()).optional().describe("商品标签")
      })
    ).min(1, "至少需要一个商品").describe("商品列表"),

    shipping: z.object({
      method: z.enum(["standard", "express", "overnight"]).describe("配送方式"),
      address: z.string().describe("配送地址"),
      instructions: z.string().optional().describe("配送说明")
    }).describe("配送信息"),

    discount: z.object({
      type: z.enum(["percentage", "fixed"]).describe("折扣类型"),
      value: z.number().positive().describe("折扣值")
    }).optional().describe("折扣信息")
  },
  async (args) => {
    console.log("🔧 [创建订单] 接收到复杂订单数据");

    const { customer, items, shipping, discount } = args;

    // 计算总价
    let subtotal = items.reduce((sum, item) =>
      sum + (item.price * item.quantity), 0
    );

    let discountAmount = 0;
    if (discount) {
      if (discount.type === "percentage") {
        discountAmount = subtotal * (discount.value / 100);
      } else {
        discountAmount = discount.value;
      }
    }

    const total = subtotal - discountAmount;

    // 生成订单摘要
    let result = `🛒 订单创建成功！\n\n`;
    result += `客户: ${customer.name} (ID: ${customer.id})\n\n`;
    result += `商品列表:\n`;

    items.forEach((item, index) => {
      result += `${index + 1}. ${item.name}\n`;
      result += `   - 单价: ¥${item.price.toFixed(2)}\n`;
      result += `   - 数量: ${item.quantity}\n`;
      result += `   - 小计: ¥${(item.price * item.quantity).toFixed(2)}\n`;
      if (item.tags && item.tags.length > 0) {
        result += `   - 标签: ${item.tags.join(", ")}\n`;
      }
    });

    result += `\n小计: ¥${subtotal.toFixed(2)}\n`;

    if (discount) {
      result += `折扣 (${discount.type === "percentage" ? discount.value + "%" : "¥" + discount.value}): -¥${discountAmount.toFixed(2)}\n`;
    }

    result += `总计: ¥${total.toFixed(2)}\n\n`;
    result += `📦 配送方式: ${shipping.method}\n`;
    result += `📍 配送地址: ${shipping.address}\n`;

    if (shipping.instructions) {
      result += `📝 配送说明: ${shipping.instructions}`;
    }

    return {
      content: [{ type: "text", text: result }]
    };
  }
);

// ============================================
// 4️⃣ 联合类型和条件参数
// ============================================

const sendNotificationTool = tool(
  "send_notification",
  "发送通知，支持多种渠道",
  {
    userId: z.string().describe("用户ID"),
    message: z.string().min(1).describe("通知内容"),

    // 联合类型：通知可以通过不同渠道发送
    channel: z.discriminatedUnion("type", [
      z.object({
        type: z.literal("email"),
        email: z.string().email().describe("邮箱地址"),
        subject: z.string().describe("邮件主题")
      }),
      z.object({
        type: z.literal("sms"),
        phoneNumber: z.string().describe("手机号码")
      }),
      z.object({
        type: z.literal("push"),
        deviceId: z.string().describe("设备ID"),
        title: z.string().describe("推送标题")
      })
    ]).describe("通知渠道"),

    priority: z.enum(["low", "normal", "high", "urgent"])
      .default("normal")
      .describe("优先级")
  },
  async (args) => {
    console.log(`🔧 [通知] 用户: ${args.userId}, 渠道: ${args.channel.type}, 优先级: ${args.priority}`);

    let channelInfo = "";

    switch (args.channel.type) {
      case "email":
        channelInfo = `📧 邮件\n   收件人: ${args.channel.email}\n   主题: ${args.channel.subject}`;
        break;
      case "sms":
        channelInfo = `📱 短信\n   手机号: ${args.channel.phoneNumber}`;
        break;
      case "push":
        channelInfo = `🔔 推送通知\n   设备: ${args.channel.deviceId}\n   标题: ${args.channel.title}`;
        break;
    }

    const priorityEmoji = {
      low: "⬇️",
      normal: "➡️",
      high: "⬆️",
      urgent: "🚨"
    }[args.priority];

    return {
      content: [{
        type: "text",
        text: `✅ 通知已发送！\n\n` +
              `用户ID: ${args.userId}\n` +
              `优先级: ${priorityEmoji} ${args.priority}\n` +
              `${channelInfo}\n\n` +
              `内容: ${args.message}`
      }]
    };
  }
);

// ============================================
// 5️⃣ 打包工具
// ============================================

const complexParamsServer = createSdkMcpServer({
  name: "complex-params",
  version: "1.0.0",
  tools: [
    createUserTool,
    calculateStatsTool,
    createOrderTool,
    sendNotificationTool
  ]
});

// ============================================
// 6️⃣ 测试复杂参数
// ============================================

async function* testPrompt() {
  yield {
    type: "user" as const,
    message: {
      role: "user" as const,
      content: `请帮我完成以下任务：

1. 创建一个用户，名字叫张三，25岁，邮箱是 zhangsan@example.com，住在中国北京市朝阳区某某街道123号

2. 计算这些数字的统计信息：[10, 20, 30, 40, 50]，我需要平均值、最大值、最小值和总和

3. 创建一个订单：
   - 客户：ID是USER001，名字叫李四
   - 商品1：苹果，3个，单价5元
   - 商品2：香蕉，5个，单价3元
   - 配送方式：快递，地址是上海市浦东新区
   - 给10%的折扣

4. 给用户USER123发送一个推送通知，设备ID是DEV456，标题是"您有新消息"，内容是"您的订单已发货"，优先级设为高`
    }
  };
}

async function main() {
  console.log("🚀 复杂参数演示开始...\n");
  console.log("观察 Claude 如何理解和填充复杂的嵌套参数\n");

  for await (const message of query({
    prompt: testPrompt(),
    options: {
      mcpServers: { "complex-params": complexParamsServer },
      maxTurns: 10
    }
  })) {
    if (message.type === "text") {
      console.log("\n💬 Claude:", message.text);
    } else if (message.type === "tool_use") {
      console.log(`\n🔧 调用工具: ${message.tool_name.split("__")[2]}`);
    } else if (message.type === "result" && message.subtype === "success") {
      console.log("\n✅ 所有任务完成!");
    }
  }
}

// 运行
main().catch(console.error);

/**
 * 📝 运行方式：
 * npx tsx learn-v1/custom-tools/04-complex-params.ts
 *
 * 🎯 核心学习点：
 *
 * 1. 嵌套对象 (Nested Objects):
 *    z.object({ field: z.object({ ... }) })
 *    - 可以无限嵌套
 *    - Claude 能理解结构并正确填充
 *
 * 2. 数组类型 (Arrays):
 *    z.array(z.number()) - 数字数组
 *    z.array(z.object({ ... })) - 对象数组
 *    - 使用 .min() 设置最小长度
 *
 * 3. 枚举类型 (Enums):
 *    z.enum(["option1", "option2"])
 *    - 限制值的范围
 *    - 给 Claude 明确的选项
 *
 * 4. 联合类型 (Discriminated Unions):
 *    z.discriminatedUnion("type", [...])
 *    - 根据某个字段的值，决定其他字段的结构
 *    - 非常适合"多态"的场景
 *
 * 5. 可选字段 (Optional):
 *    .optional() - 字段可以不存在
 *    .default(value) - 提供默认值
 *
 * 💡 重要发现：
 * - Claude 非常擅长理解复杂的参数结构
 * - 良好的 description 帮助 Claude 正确填充参数
 * - TypeScript 会根据 zod schema 自动推断类型
 * - 复杂参数让工具更强大，但也要保持清晰
 */

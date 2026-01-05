/**
 * 🎯 实际场景：文件操作工具
 *
 * 这个示例展示：
 * 1. 如何创建实用的文件操作工具
 * 2. 如何处理文件系统的异步操作
 * 3. 如何进行权限检查和安全验证
 * 4. 如何返回结构化的文件信息
 * 5. 多个工具协同工作的实际案例
 */

import { query, tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import * as fs from "fs/promises";
import * as path from "path";

// 安全的工作目录（只允许在这个目录下操作）
const SAFE_DIR = path.join(process.cwd(), "learn-v1/custom-tools/test-files");

// ============================================
// 辅助函数：确保路径安全
// ============================================
function getSafePath(filePath: string): string {
  const absolutePath = path.resolve(SAFE_DIR, filePath);

  // 防止路径穿越攻击（例如：../../etc/passwd）
  if (!absolutePath.startsWith(SAFE_DIR)) {
    throw new Error(`不安全的路径：${filePath}。只允许访问 test-files 目录`);
  }

  return absolutePath;
}

// ============================================
// 1️⃣ 列出目录内容
// ============================================
const listFilesTool = tool(
  "list_files",
  "列出指定目录下的所有文件和文件夹",
  {
    directory: z.string()
      .default(".")
      .describe("目录路径（相对于 test-files）"),
    showDetails: z.boolean()
      .default(false)
      .describe("是否显示文件详细信息（大小、修改时间等）")
  },
  async (args) => {
    console.log(`🔧 [列表] 目录: ${args.directory}`);

    try {
      const safePath = getSafePath(args.directory);

      // 确保目录存在
      await fs.mkdir(safePath, { recursive: true });

      const entries = await fs.readdir(safePath, { withFileTypes: true });

      if (entries.length === 0) {
        return {
          content: [{ type: "text", text: "📁 目录为空" }]
        };
      }

      let result = `📁 目录: ${args.directory}\n\n`;

      if (args.showDetails) {
        // 显示详细信息
        for (const entry of entries) {
          const fullPath = path.join(safePath, entry.name);
          const stats = await fs.stat(fullPath);
          const type = entry.isDirectory() ? "📂" : "📄";
          const size = entry.isDirectory() ? "-" : `${stats.size} bytes`;
          const modified = stats.mtime.toLocaleString("zh-CN");

          result += `${type} ${entry.name}\n`;
          result += `   大小: ${size}\n`;
          result += `   修改: ${modified}\n\n`;
        }
      } else {
        // 简单列表
        const dirs = entries.filter(e => e.isDirectory()).map(e => `📂 ${e.name}`);
        const files = entries.filter(e => !e.isDirectory()).map(e => `📄 ${e.name}`);

        result += [...dirs, ...files].join("\n");
      }

      return {
        content: [{ type: "text", text: result }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `❌ 错误: ${error instanceof Error ? error.message : String(error)}`
        }]
      };
    }
  }
);

// ============================================
// 2️⃣ 读取文件内容
// ============================================
const readFileTool = tool(
  "read_file",
  "读取文件内容",
  {
    filePath: z.string().describe("文件路径（相对于 test-files）"),
    encoding: z.enum(["utf8", "base64"])
      .default("utf8")
      .describe("文件编码")
  },
  async (args) => {
    console.log(`🔧 [读取] 文件: ${args.filePath}`);

    try {
      const safePath = getSafePath(args.filePath);

      // 检查文件是否存在
      await fs.access(safePath);

      const content = await fs.readFile(safePath, { encoding: args.encoding as any });

      return {
        content: [{
          type: "text",
          text: `📄 文件: ${args.filePath}\n\n内容:\n${"=".repeat(50)}\n${content}\n${"=".repeat(50)}`
        }]
      };
    } catch (error) {
      if ((error as any).code === "ENOENT") {
        return {
          content: [{ type: "text", text: `❌ 文件不存在: ${args.filePath}` }]
        };
      }

      return {
        content: [{
          type: "text",
          text: `❌ 读取失败: ${error instanceof Error ? error.message : String(error)}`
        }]
      };
    }
  }
);

// ============================================
// 3️⃣ 写入文件
// ============================================
const writeFileTool = tool(
  "write_file",
  "写入内容到文件（会覆盖已存在的文件）",
  {
    filePath: z.string().describe("文件路径（相对于 test-files）"),
    content: z.string().describe("要写入的内容"),
    createDirs: z.boolean()
      .default(true)
      .describe("如果目录不存在，是否自动创建")
  },
  async (args) => {
    console.log(`🔧 [写入] 文件: ${args.filePath}`);

    try {
      const safePath = getSafePath(args.filePath);

      // 如果需要，创建父目录
      if (args.createDirs) {
        const dir = path.dirname(safePath);
        await fs.mkdir(dir, { recursive: true });
      }

      await fs.writeFile(safePath, args.content, "utf8");

      const stats = await fs.stat(safePath);

      return {
        content: [{
          type: "text",
          text: `✅ 文件写入成功！\n\n` +
                `路径: ${args.filePath}\n` +
                `大小: ${stats.size} bytes\n` +
                `内容长度: ${args.content.length} 字符`
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `❌ 写入失败: ${error instanceof Error ? error.message : String(error)}`
        }]
      };
    }
  }
);

// ============================================
// 4️⃣ 删除文件
// ============================================
const deleteFileTool = tool(
  "delete_file",
  "删除文件或空目录",
  {
    filePath: z.string().describe("文件或目录路径（相对于 test-files）")
  },
  async (args) => {
    console.log(`🔧 [删除] 路径: ${args.filePath}`);

    try {
      const safePath = getSafePath(args.filePath);

      // 检查是否存在
      const stats = await fs.stat(safePath);

      if (stats.isDirectory()) {
        await fs.rmdir(safePath);
        return {
          content: [{ type: "text", text: `✅ 目录已删除: ${args.filePath}` }]
        };
      } else {
        await fs.unlink(safePath);
        return {
          content: [{ type: "text", text: `✅ 文件已删除: ${args.filePath}` }]
        };
      }
    } catch (error) {
      if ((error as any).code === "ENOENT") {
        return {
          content: [{ type: "text", text: `❌ 路径不存在: ${args.filePath}` }]
        };
      }

      return {
        content: [{
          type: "text",
          text: `❌ 删除失败: ${error instanceof Error ? error.message : String(error)}`
        }]
      };
    }
  }
);

// ============================================
// 5️⃣ 搜索文件内容
// ============================================
const searchFilesTool = tool(
  "search_files",
  "在指定目录中搜索包含特定文本的文件",
  {
    directory: z.string()
      .default(".")
      .describe("搜索目录（相对于 test-files）"),
    searchText: z.string()
      .min(1)
      .describe("要搜索的文本"),
    caseSensitive: z.boolean()
      .default(false)
      .describe("是否区分大小写")
  },
  async (args) => {
    console.log(`🔧 [搜索] 目录: ${args.directory}, 文本: "${args.searchText}"`);

    try {
      const safePath = getSafePath(args.directory);
      const results: string[] = [];

      async function searchDir(dir: string) {
        const entries = await fs.readdir(dir, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);

          if (entry.isDirectory()) {
            await searchDir(fullPath);
          } else {
            try {
              const content = await fs.readFile(fullPath, "utf8");
              const searchIn = args.caseSensitive ? content : content.toLowerCase();
              const searchFor = args.caseSensitive ? args.searchText : args.searchText.toLowerCase();

              if (searchIn.includes(searchFor)) {
                const relativePath = path.relative(SAFE_DIR, fullPath);
                results.push(relativePath);
              }
            } catch {
              // 忽略无法读取的文件（可能是二进制文件）
            }
          }
        }
      }

      await searchDir(safePath);

      if (results.length === 0) {
        return {
          content: [{
            type: "text",
            text: `🔍 没有找到包含 "${args.searchText}" 的文件`
          }]
        };
      }

      return {
        content: [{
          type: "text",
          text: `🔍 找到 ${results.length} 个文件包含 "${args.searchText}":\n\n${results.map(r => `📄 ${r}`).join("\n")}`
        }]
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `❌ 搜索失败: ${error instanceof Error ? error.message : String(error)}`
        }]
      };
    }
  }
);

// ============================================
// 6️⃣ 打包所有工具
// ============================================
const fileOpsServer = createSdkMcpServer({
  name: "file-operations",
  version: "1.0.0",
  tools: [
    listFilesTool,
    readFileTool,
    writeFileTool,
    deleteFileTool,
    searchFilesTool
  ]
});

// ============================================
// 7️⃣ 测试文件操作
// ============================================
async function* testPrompt() {
  yield {
    type: "user" as const,
    message: {
      role: "user" as const,
      content: `请帮我完成以下文件操作任务：

1. 创建一个文件 notes/todo.txt，内容是：
   - 学习 Claude Agent SDK
   - 理解自定义工具
   - 完成项目

2. 创建另一个文件 notes/ideas.txt，内容是：
   - 想法1：构建一个AI助手
   - 想法2：自动化日常任务

3. 列出 notes 目录下的所有文件

4. 读取 notes/todo.txt 的内容

5. 在所有文件中搜索包含 "Claude" 的文件`
    }
  };
}

async function main() {
  console.log("🚀 文件操作演示开始...\n");
  console.log(`工作目录: ${SAFE_DIR}\n`);

  // 确保测试目录存在
  await fs.mkdir(SAFE_DIR, { recursive: true });

  for await (const message of query({
    prompt: testPrompt(),
    options: {
      mcpServers: { "file-operations": fileOpsServer },
      maxTurns: 15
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

  console.log(`\n📁 提示：所有文件都在 ${SAFE_DIR} 目录下`);
}

// 运行
main().catch(console.error);

/**
 * 📝 运行方式：
 * npx tsx learn-v1/custom-tools/05-file-operations.ts
 *
 * 🎯 核心学习点：
 *
 * 1. 安全性：
 *    - 使用 getSafePath() 防止路径穿越攻击
 *    - 限制操作在特定目录内
 *    - 检查文件权限和存在性
 *
 * 2. 异步文件操作：
 *    - 使用 fs/promises 的异步 API
 *    - 正确处理各种文件系统错误
 *    - ENOENT, EACCES 等错误码的处理
 *
 * 3. 实用功能：
 *    - 递归搜索目录
 *    - 自动创建父目录
 *    - 读取文件统计信息
 *
 * 4. 工具协同：
 *    - 多个工具配合完成复杂任务
 *    - Claude 自动选择合适的工具顺序
 *    - 工具之间可以传递信息（通过文件系统）
 *
 * 5. 用户体验：
 *    - 清晰的错误消息
 *    - 操作结果的详细反馈
 *    - 相对路径使输出更简洁
 *
 * 💡 实际应用场景：
 * - 文档管理系统
 * - 日志分析工具
 * - 代码生成器
 * - 配置文件管理
 * - 自动化脚本
 */

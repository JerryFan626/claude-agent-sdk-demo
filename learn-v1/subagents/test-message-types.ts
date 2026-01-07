/**
 * 测试：检查 SDK 返回的消息类型
 */

import { query } from '@anthropic-ai/claude-agent-sdk';

async function testMessageTypes() {
  console.log('=== 测试消息类型 ===\n');

  const messageTypes = new Set<string>();

  const result = query({
    prompt: "请读取 package.json 文件",
    options: {}
  });

  for await (const message of result) {
    messageTypes.add(message.type);
    console.log('消息类型:', message.type);
    console.log('消息内容:', JSON.stringify(message, null, 2).substring(0, 500));
    console.log('---');

    if (message.type === 'result') {
      break;
    }
  }

  console.log('\n所有消息类型:', Array.from(messageTypes));
}

testMessageTypes().catch(console.error);

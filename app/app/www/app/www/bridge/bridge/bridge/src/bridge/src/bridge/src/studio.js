import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

function command(env) {
  if (env.STUDIO_MCP_COMMAND) return { command: env.STUDIO_MCP_COMMAND, args: [] };
  if (process.platform === 'win32') {
    return { command: 'cmd.exe', args: ['/c', `${env.LOCALAPPDATA}\\Roblox\\mcp.bat`] };
  }
  if (process.platform === 'darwin') {
    return { command: '/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP', args: [] };
  }
  throw new Error('Roblox Studio chỉ chạy trên Windows/macOS. Dùng "npm run demo" để thử.');
}

export async function connectStudio(env) {
  const client = new Client({ name: 'roblox-ai-team', version: '0.1.0' });
  await client.connect(new StdioClientTransport(command(env)));
  const { tools } = await client.listTools();
  if (!tools.length) {
    await client.close();
    throw new Error('Studio MCP chưa có tool. Hãy mở Studio và bật "Enable Studio as MCP server".');
  }
  return {
    tools: tools.map((t) => ({ name: t.name, description: t.description || t.name, schema: t.inputSchema })),
    async call(name, args) {
      const res = await client.callTool({ name, arguments: args }, undefined, { timeout: 180_000 });
      const text = res.content.map((c) => (c.type === 'text' ? c.text : `[${c.type}]`)).join('\n');
      return { output: text.slice(0, 40_000), isError: Boolean(res.isError) };
    },
    close: () => client.close(),
  };
}

// Chế độ demo: không cần Studio hay API key, để xem app hoạt động ra sao
export const demoStudio = {
  tools: ['search_game_tree', 'multi_edit', 'start_stop_play'].map((name) => ({
    name, description: name, schema: { type: 'object', properties: {} },
  })),
  call: async (name) => ({ output: `demo: ${name} ok`, isError: false }),
  close: async () => {},
};

export function demoSession(member) {
  let step = 0;
  const call = (name, args = {}) => ({ id: `${member.id}-${step}`, name, args });
  const scripts = {
    lead: [
      { text: 'Kế hoạch: dựng khu làng, thêm NPC bán hàng, rồi kiểm thử.', calls: [call('search_game_tree')] },
      { text: '', calls: [call('delegate', { role: 'builder', task: 'Dựng khu làng nhỏ' })] },
      { text: '', calls: [call('delegate', { role: 'npc', task: 'Tạo NPC bán hàng biết đi tuần' })] },
      { text: '[DEMO] Xong. Đây là dữ liệu giả, chưa có gì thay đổi trong Studio.', calls: [] },
    ],
    default: [
      { text: 'Mình bắt đầu làm đây.', calls: [call('multi_edit')] },
      { text: `[DEMO] ${member.name} đã hoàn thành phần việc.`, calls: [] },
    ],
  };
  const script = scripts[member.id] || scripts.default;
  return async () => {
    await new Promise((r) => setTimeout(r, 700));
    const reply = script[Math.min(step, script.length - 1)];
    step++;
    return { ...reply, calls: reply.calls.map((c) => ({ ...c, id: `${member.id}-${step}` })) };
  };
}

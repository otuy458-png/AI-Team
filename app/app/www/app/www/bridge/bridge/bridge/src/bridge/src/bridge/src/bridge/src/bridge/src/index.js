import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Team, ROLES } from './team.js';
import { startServer } from './server.js';
import { connectStudio, demoStudio, demoSession } from './studio.js';

const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const demo = process.argv.includes('--demo');
const env = process.env;
const port = Number(env.PORT) || 8787;
const token = env.PAIR_TOKEN || randomBytes(9).toString('base64url');
if (token.length < 12) {
  console.error('PAIR_TOKEN phải dài ít nhất 12 ký tự.');
  process.exit(1);
}
if (!demo && !env.ANTHROPIC_API_KEY && !env.OPENAI_API_KEY && !env.GEMINI_API_KEY) {
  console.error('Chưa có API key. Chép .env.example thành .env và điền ít nhất một key.');
  process.exit(1);
}

const studio = demo ? demoStudio : await connectStudio(env);

startServer({
  port,
  token,
  makeTeam: ({ emit, approve }) => {
    const team = new Team({ env, studio, emit, approve, createSession: demo ? demoSession : undefined });
    if (demo) {
      for (const m of Object.values(team.members)) Object.assign(m, { provider: ROLES[m.id].provider, model: 'demo' });
    }
    return team;
  },
});

const ips = Object.values(networkInterfaces()).flat()
  .filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address);
console.log(`\nRoblox AI Team đã sẵn sàng${demo ? ' (DEMO)' : ''}. Nhập vào app:`);
ips.forEach((ip) => console.log(`  Địa chỉ: ${ip}:${port}`));
console.log(`  Mã ghép nối: ${token}\n`);

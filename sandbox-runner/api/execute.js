import { Sandbox } from '@vercel/sandbox';
import { timingSafeEqual } from 'node:crypto';

const MAX_CODE = 65536, MAX_INPUT = 262144, MAX_OUTPUT = 65536;
export const config = { maxDuration: 45 };
function authorized(req) {
  const secret = process.env.RUNNER_SECRET;
  const given = req.headers['x-runner-token'];
  if (!secret || typeof given !== 'string') return false;
  const a = Buffer.from(secret), b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a,b);
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST required' });
  if (!authorized(req)) return res.status(401).json({ error: 'Unauthorized' });
  const { code, stdin } = req.body || {};
  if (typeof code !== 'string' || typeof stdin !== 'string' ||
      Buffer.byteLength(code) > MAX_CODE || Buffer.byteLength(stdin) > MAX_INPUT) {
    return res.status(400).json({ error: 'Invalid or oversized input' });
  }
  let sandbox;
  try {
    sandbox = await Sandbox.create({
      image: 'vercel/sandbox/python:3.14', resources: { vcpus: 1 },
      timeout: 30000, persistent: false, networkPolicy: 'deny-all'
    });
    await sandbox.writeFiles([
      { path: '/tmp/bc-candidate.py', content: Buffer.from(code) },
      { path: '/tmp/bc-input.txt', content: Buffer.from(stdin) }
    ]);
    // Fixed command only: candidate bytes are data, never interpolated into shell.
    const run = await sandbox.runCommand('bash', ['-c',
      'ulimit -t 2; ulimit -v 262144; ulimit -f 128; timeout -k 1s 5s python3 -I /tmp/bc-candidate.py < /tmp/bc-input.txt > /tmp/bc-output.txt 2>/dev/null']);
    if (run.exitCode !== 0) return res.status(200).json({ status: run.exitCode === 124 ? 5 : 11, stdout: '' });
    const out = await sandbox.runCommand('head', ['-c', String(MAX_OUTPUT+1), '/tmp/bc-output.txt']);
    if (out.exitCode !== 0) return res.status(503).json({ error: 'Output unavailable' });
    const stdout = await out.stdout();
    if (Buffer.byteLength(stdout) > MAX_OUTPUT) return res.status(200).json({ status: 11, stdout: '' });
    return res.status(200).json({ status: 3, stdout });
  } catch {
    return res.status(503).json({ error: 'Isolated execution unavailable' });
  } finally {
    if (sandbox) { try { await sandbox.stop(); } catch {} }
  }
}

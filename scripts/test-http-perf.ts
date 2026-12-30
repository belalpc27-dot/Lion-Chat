import assert from 'node:assert/strict';
import http from 'node:http';
import zlib from 'node:zlib';
import express from 'express';
import { createGzipMiddleware, computeStateHash } from '../server/httpPerf.ts';

async function fetchRaw(url: string, headers: Record<string, string> = {}) {
  return new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }>((resolve, reject) => {
    const req = http.get(url, { headers }, (res) => {
      const parts: Buffer[] = [];
      res.on('data', (c) => parts.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
      res.on('end', () => resolve({ status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(parts) }));
    });
    req.on('error', reject);
  });
}

async function run() {
  const app = express();
  app.use(createGzipMiddleware({ thresholdBytes: 1024 }));

  const sampleRooms = Array.from({ length: 20 }, (_, i) => ({
    id: 100 + i,
    name: `غرفة الأسد رقم ${i}`,
    description: 'غرفة دردشة صوتية عربية تفاعلية ممتعة للجميع',
    image: '/assets/default-room.jpg',
    onlineCount: 15 + i,
  }));
  const sampleUsers = Array.from({ length: 50 }, (_, i) => ({
    user: { id: 1000 + i, name: `عضو ${i}`, level: (i % 30) + 1, gifts: 50000 + i * 100 },
  }));

  app.get('/api/state', (req, res) => {
    const stable = { rooms: sampleRooms, registeredUsers: sampleUsers };
    const stateHash = computeStateHash(stable);
    const sinceHash = typeof req.query.sinceHash === 'string' ? req.query.sinceHash : '';
    if (sinceHash && sinceHash === stateHash) {
      return res.json({ unchanged: true, stateHash, roomCounts: { 100: 15 } });
    }
    res.json({ ...stable, stateHash, roomCounts: { 100: 15 } });
  });

  app.get('/tiny', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/fake.mp4', (_req, res) => {
    res.setHeader('Content-Type', 'video/mp4');
    res.send(Buffer.alloc(4096, 0x42));
  });

  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as { port: number };
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    const raw = await fetchRaw(`${base}/api/state`);
    assert.equal(raw.status, 200);
    assert.equal(raw.headers['content-encoding'], undefined);
    const parsedRaw = JSON.parse(raw.body.toString('utf8'));
    assert.ok(parsedRaw.stateHash && typeof parsedRaw.stateHash === 'string');

    const gz = await fetchRaw(`${base}/api/state`, { 'Accept-Encoding': 'gzip' });
    assert.equal(gz.status, 200);
    assert.equal(gz.headers['content-encoding'], 'gzip');
    assert.match(String(gz.headers['vary'] || ''), /accept-encoding/i);
    const unzipped = zlib.gunzipSync(gz.body);
    assert.deepEqual(JSON.parse(unzipped.toString('utf8')), parsedRaw);
    const savedPct = Math.round(((raw.body.length - gz.body.length) / raw.body.length) * 100);
    assert.ok(savedPct >= 70, `Expected >=70% gzip savings, got ${savedPct}%`);
    console.log(`PASS: gzip /api/state ${raw.body.length}B -> ${gz.body.length}B (-${savedPct}%)`);

    const delta = await fetchRaw(`${base}/api/state?sinceHash=${encodeURIComponent(parsedRaw.stateHash)}`, {
      'Accept-Encoding': 'gzip',
    });
    assert.equal(delta.status, 200);
    const deltaJson = JSON.parse(delta.body.toString('utf8'));
    assert.equal(deltaJson.unchanged, true);
    assert.equal(deltaJson.stateHash, parsedRaw.stateHash);
    assert.ok(delta.body.length < 200, `Expected delta <200B, got ${delta.body.length}B`);
    console.log(`PASS: delta /api/state?sinceHash ${delta.body.length}B (unchanged=true)`);

    const tiny = await fetchRaw(`${base}/tiny`, { 'Accept-Encoding': 'gzip' });
    assert.equal(tiny.headers['content-encoding'], undefined);
    console.log('PASS: tiny responses stay uncompressed');

    const mp4 = await fetchRaw(`${base}/fake.mp4`, { 'Accept-Encoding': 'gzip' });
    assert.equal(mp4.headers['content-encoding'], undefined);
    assert.equal(mp4.body.length, 4096);
    console.log('PASS: binary media (.mp4) skipped from compression');

    console.log('ALL PHASE 4 HTTP PERF TESTS PASSED');
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

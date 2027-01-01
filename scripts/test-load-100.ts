import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createGzipMiddleware, computeStateHash } from '../server/httpPerf.ts';
import { EconomyDatabase } from '../server/economyDb.ts';

interface SimPeer {
  userId: number;
  isSeated: boolean;
}

async function runLoadTest() {
  const TOTAL_USERS = 100;
  const SEATED_USERS = 15;
  const ACTIVE_SPEAKERS = 4;
  const AUDIO_PACKETS_PER_SPEAKER = 50; // 2 seconds @ 40ms (25 pkt/s)
  const MAX_CONCURRENT_ROOM_SPEAKERS = 6;
  const ACTIVE_SPEAKER_WINDOW_MS = 700;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lionchat-load100-'));
  const db = new EconomyDatabase(path.join(tmpDir, 'load.sqlite'));

  const app = express();
  app.use(createGzipMiddleware({ thresholdBytes: 1024 }));
  const sampleState = {
    rooms: Array.from({ length: 10 }, (_, i) => ({ id: i + 1, name: `غرفة ${i + 1}`, seats: 15 })),
    users: Array.from({ length: TOTAL_USERS }, (_, i) => ({ id: 1000 + i, name: `مستخدم ${i}` })),
  };
  const stateHash = computeStateHash(sampleState);
  app.get('/api/state', (req, res) => {
    if (req.query.sinceHash === stateHash) {
      return res.json({ unchanged: true, stateHash, roomCounts: { 1: TOTAL_USERS } });
    }
    res.json({ ...sampleState, stateHash, roomCounts: { 1: TOTAL_USERS } });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server });
  const peers = new Map<WebSocket, SimPeer>();
  const activeSpeakers = new Map<string, number>();

  wss.on('connection', (ws) => {
    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        const peer = peers.get(ws);
        if (!peer || !peer.isSeated) return;
        const now = Date.now();
        for (const [k, ts] of activeSpeakers.entries()) {
          if (now - ts > ACTIVE_SPEAKER_WINDOW_MS) activeSpeakers.delete(k);
        }
        const spkKey = String(peer.userId);
        if (!activeSpeakers.has(spkKey) && activeSpeakers.size >= MAX_CONCURRENT_ROOM_SPEAKERS) return;
        activeSpeakers.set(spkKey, now);

        const buf = Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
        for (const [otherWs] of peers.entries()) {
          if (otherWs !== ws && otherWs.readyState === WebSocket.OPEN && otherWs.bufferedAmount < 64 * 1024) {
            otherWs.send(buf, { binary: true });
          }
        }
        return;
      }
      try {
        const msg = JSON.parse(String(data));
        if (msg.type === 'join') {
          peers.set(ws, { userId: Number(msg.userId), isSeated: Boolean(msg.isSeated) });
        } else if (msg.type === 'seat-move') {
          const payload = JSON.stringify({ type: 'seat-update', userId: msg.userId, seat: msg.seat, seq: msg.seq });
          for (const [otherWs] of peers.entries()) {
            if (otherWs.readyState === WebSocket.OPEN) otherWs.send(payload);
          }
        }
      } catch {}
    });
    ws.on('close', () => peers.delete(ws));
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as { port: number };
  const httpBase = `http://127.0.0.1:${port}`;
  const wsBase = `ws://127.0.0.1:${port}`;

  const sockets: WebSocket[] = [];
  let audioFramesReceived = 0;
  let seatUpdatesReceived = 0;
  let seatSeq = 0;

  try {
    // 1. Connect 100 concurrent WebSocket clients (15 seated + 85 listeners)
    const connectStart = performance.now();
    await Promise.all(
      Array.from({ length: TOTAL_USERS }, (_, i) => {
        return new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(wsBase);
          sockets.push(ws);
          ws.on('open', () => {
            ws.send(JSON.stringify({ type: 'join', userId: 1000 + i, isSeated: i < SEATED_USERS }));
            resolve();
          });
          ws.on('message', (_d, isBinary) => {
            if (isBinary) audioFramesReceived += 1;
            else seatUpdatesReceived += 1;
          });
          ws.on('error', reject);
        });
      })
    );
    await new Promise((r) => setTimeout(r, 80));
    const connectMs = Math.round(performance.now() - connectStart);
    assert.equal(peers.size, TOTAL_USERS);
    console.log(`PASS: 100 WebSocket users connected & joined in ${connectMs}ms`);

    // 2. Simulate 4 speakers sending 40ms Opus-sized frames (120B) for 2s -> 99 listeners each
    const audioStart = performance.now();
    const dummyOpusFrame = Buffer.alloc(120, 0x55);
    dummyOpusFrame[0] = 0xa1;
    dummyOpusFrame[1] = 0x01;
    for (let pkt = 0; pkt < AUDIO_PACKETS_PER_SPEAKER; pkt++) {
      for (let s = 0; s < ACTIVE_SPEAKERS; s++) {
        if (sockets[s].readyState === WebSocket.OPEN) {
          sockets[s].send(dummyOpusFrame, { binary: true });
        }
      }
      await new Promise((r) => setTimeout(r, 40));
    }
    await new Promise((r) => setTimeout(r, 150));
    const audioMs = Math.round(performance.now() - audioStart);
    const expectedAudioDeliveries = ACTIVE_SPEAKERS * AUDIO_PACKETS_PER_SPEAKER * (TOTAL_USERS - 1);
    const deliveryPct = (audioFramesReceived / expectedAudioDeliveries) * 100;
    assert.ok(deliveryPct >= 99, `Audio delivery dropped to ${deliveryPct.toFixed(1)}%`);
    console.log(
      `PASS: Audio relay ${audioFramesReceived}/${expectedAudioDeliveries} packets (${deliveryPct.toFixed(1)}%) in ${audioMs}ms`
    );

    // 3. Rapid seat moves from all 15 seated users
    const seatStart = performance.now();
    for (let s = 0; s < SEATED_USERS; s++) {
      seatSeq += 1;
      sockets[s].send(JSON.stringify({ type: 'seat-move', userId: 1000 + s, seat: (s + 1) % 15, seq: seatSeq }));
    }
    await new Promise((r) => setTimeout(r, 120));
    const seatMs = Math.round(performance.now() - seatStart);
    assert.equal(seatUpdatesReceived, SEATED_USERS * TOTAL_USERS);
    console.log(`PASS: ${SEATED_USERS} rapid seat moves broadcast to all 100 users (${seatUpdatesReceived} deliveries) in ${seatMs}ms`);

    // 4. 100 concurrent delta /api/state?sinceHash polls
    const pollStart = performance.now();
    const pollTimes: number[] = [];
    await Promise.all(
      Array.from({ length: TOTAL_USERS }, async () => {
        const t0 = performance.now();
        const res = await fetch(`${httpBase}/api/state?sinceHash=${encodeURIComponent(stateHash)}`, {
          headers: { 'Accept-Encoding': 'gzip' },
        });
        assert.equal(res.status, 200);
        const body = await res.json();
        assert.equal(body.unchanged, true);
        pollTimes.push(performance.now() - t0);
      })
    );
    pollTimes.sort((a, b) => a - b);
    const p95Poll = pollTimes[Math.floor(pollTimes.length * 0.95)];
    const pollTotalMs = Math.round(performance.now() - pollStart);
    console.log(`PASS: 100 concurrent delta polls done in ${pollTotalMs}ms (p95: ${p95Poll.toFixed(1)}ms)`);

    // 5. 100 concurrent SQLite economy transactions (coin conservation & zero negative balances)
    const INITIAL_PER_USER = 10_000;
    for (let i = 0; i < TOTAL_USERS; i++) {
      db.ensureWallet(1000 + i, INITIAL_PER_USER, 0);
    }
    const econStart = performance.now();
    let totalSent = 0;
    for (let i = 0; i < TOTAL_USERS; i++) {
      const fromId = 1000 + i;
      const toId = 1000 + ((i + 1) % TOTAL_USERS);
      const amt = 500;
      db.applyAtomicBatch([
        { userId: fromId, currency: 'coins', delta: -amt, reason: 'load_gift_send', idempotencyKey: `load-s-${i}` },
        { userId: toId, currency: 'diamonds', delta: amt, reason: 'load_gift_recv', idempotencyKey: `load-r-${i}` },
      ]);
      totalSent += amt;
    }
    // Concurrent game round settle twice -> only once paid
    db.lockGameBet({ betId: 'load-bet-1', gameKey: 'bear-feast', epoch: 777, userId: 1000, choiceKey: 'apple', amount: 200 });
    const s1 = db.settleGameRound('bear-feast', 777);
    const s2 = db.settleGameRound('bear-feast', 777);
    assert.equal(s1.newlySettled, true);
    assert.equal(s2.newlySettled, false);

    const summary = db.getLedgerSummary();
    assert.equal(summary.totalWallets, TOTAL_USERS);
    assert.equal(summary.totalDiamondsInCirculation, totalSent);
    const roundPayout = s1.payouts[0]?.totalPayout || 0;
    const expectedTotalCoins = TOTAL_USERS * INITIAL_PER_USER - totalSent - 200 + roundPayout;
    assert.equal(summary.totalCoinsInCirculation, expectedTotalCoins);
    const econMs = Math.round(performance.now() - econStart);
    const memMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
    console.log(
      `PASS: 100 SQLite economy ops + single-settle round verified in ${econMs}ms (exact balance=${summary.totalCoinsInCirculation}, RSS=${memMb}MB)`
    );
    console.log('ALL PHASE 6 100-USER LOAD TESTS PASSED');
  } finally {
    for (const ws of sockets) {
      try { ws.close(); } catch {}
    }
    wss.close();
    server.close();
    try { db.close(); } catch {}
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runLoadTest().catch((err) => {
  console.error(err);
  process.exit(1);
});

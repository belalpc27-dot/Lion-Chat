import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { EconomyDatabase } from '../server/economyDb.ts';
import { CrashGameEngine, type PublicCrashState } from '../server/crashEngine.ts';
import { RSG_CRASH_GROWTH } from '../server/gameEngines.ts';

async function runTests() {
  let passed = 0;
  const check = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  };

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lionchat-crash-test-'));
  const dbPath = path.join(tmpDir, 'crash-test.sqlite');
  let db = new EconomyDatabase(dbPath);

  try {
    let fakeNow = 1_700_000_000_000;
    let nextCrashRoll = 3.0;
    const broadcasts: Array<{ event: string; state: PublicCrashState }> = [];

    const profiles: Record<number, { userName: string; userAvatar: string; seedCoins: number }> = {
      101: { userName: 'PlayerOne', userAvatar: 'https://cdn.example.com/p1.png', seedCoins: 10_000 },
      102: { userName: 'PlayerTwo', userAvatar: 'https://cdn.example.com/p2.png', seedCoins: 15_000 },
      103: { userName: 'LowFunds', userAvatar: '', seedCoins: 200 },
    };

    const createTestEngine = () =>
      new CrashGameEngine({
        db,
        waitMs: 15_000,
        lockedMs: 1_300,
        afterMs: 3_200,
        tickBroadcastMs: 180,
        nowFn: () => fakeNow,
        rollCrashPoint: () => nextCrashRoll,
        getUserProfile: (uid) => profiles[uid] || null,
        onBroadcast: (event, state) => {
          broadcasts.push({ event, state });
        },
      });

    let engine = createTestEngine();

    // Seed isolated test wallets
    db.ensureWallet(101, profiles[101].seedCoins, 0);
    db.ensureWallet(102, profiles[102].seedCoins, 0);
    db.ensureWallet(103, profiles[103].seedCoins, 0);

    await check('1. Valid bet deducts coins atomically and logs immutable ledger entry', () => {
      const s0 = engine.getPublicState(101);
      assert.equal(s0.engineState, 'WAITING');
      assert.equal(s0.crashAt, null);

      const res = engine.placeBet({
        userId: 101,
        betAmount: 1000,
        panelId: 1,
        idempotencyKey: 'bet-r1-p101',
      });
      assert.equal(res.status, 'ok');
      assert.equal(res.replayed, false);
      assert.equal(res.betAmount, 1000);
      assert.equal(res.balance, 9000);
      assert.equal(db.getWallet(101)!.coins, 9000);
      assert.equal(res.state.totalBetsCount, 1);
      assert.equal(res.state.bets[0].status, 'locked');
      assert.ok(res.state.stateSeq > s0.stateSeq);
    });

    await check('2. Insufficient balance rejects bet cleanly without deducting wallet', () => {
      assert.throws(
        () =>
          engine.placeBet({
            userId: 103,
            betAmount: 500,
            panelId: 1,
            idempotencyKey: 'bet-r1-lowfunds',
          }),
        (err: any) => err?.code === 'INSUFFICIENT_BALANCE' && err?.status === 400
      );
      assert.equal(db.getWallet(103)!.coins, 200);
    });

    await check('3. Duplicate bet in same round by same user is blocked (even across panels)', () => {
      assert.throws(
        () =>
          engine.placeBet({
            userId: 101,
            betAmount: 1000,
            panelId: 2,
            idempotencyKey: 'bet-r1-p101-dup',
          }),
        (err: any) => err?.code === 'ALREADY_SETTLED' && err?.status === 409
      );
      assert.equal(db.getWallet(101)!.coins, 9000);
    });

    await check('4. Bet placed after WAITING closes (LOCKED / RUNNING / SETTLED) is rejected', () => {
      fakeNow += 15_000; // WAITING -> LOCKED
      engine.tick(fakeNow);
      assert.equal(engine.getSnapshotSummary().engineState, 'LOCKED');

      assert.throws(
        () =>
          engine.placeBet({
            userId: 102,
            betAmount: 1000,
            panelId: 1,
            idempotencyKey: 'bet-r1-p102-late',
          }),
        (err: any) => err?.code === 'BETTING_CLOSED' && err?.status === 409
      );
      assert.equal(db.getWallet(102)!.coins, 15_000);

      // Move to RUNNING and verify late bet still rejected
      fakeNow += 1_300;
      engine.tick(fakeNow);
      assert.equal(engine.getSnapshotSummary().engineState, 'RUNNING');
      assert.throws(
        () =>
          engine.placeBet({
            userId: 102,
            betAmount: 1000,
            panelId: 1,
            idempotencyKey: 'bet-r1-p102-flying',
          }),
        (err: any) => err?.code === 'BETTING_CLOSED' && err?.status === 409
      );
    });

    await check('5. Valid TAKE (manual cashout) credits ONCE and duplicate TAKE is idempotent', () => {
      // Advance flight ~10s -> e^(0.07 * 10) = 2.013x < crashAt (3.0x)
      fakeNow += 10_000;
      engine.tick(fakeNow);
      const stateRunning = engine.getPublicState(101);
      assert.equal(stateRunning.engineState, 'RUNNING');
      assert.equal(stateRunning.crashAt, null);

      const expectedMult = Math.floor(Math.exp(RSG_CRASH_GROWTH * 10) * 100) / 100; // 2.01
      const c1 = engine.cashout({ userId: 101 });
      assert.equal(c1.crashed, false);
      assert.equal(c1.alreadyCashed, false);
      assert.equal(c1.multiplier, expectedMult);
      assert.equal(c1.winAmount, Math.floor(1000 * expectedMult + 1e-9));
      const expectedBal = 9000 + Math.floor(1000 * expectedMult + 1e-9);
      assert.equal(c1.balance, expectedBal);
      assert.equal(db.getWallet(101)!.coins, expectedBal);

      // Duplicate TAKE returns alreadyCashed without extra credit
      const c2 = engine.cashout({ userId: 101 });
      assert.equal(c2.alreadyCashed, true);
      assert.equal(c2.winAmount, c1.winAmount);
      assert.equal(db.getWallet(101)!.coins, expectedBal);

      // Placing a new bet in same round AFTER cashing out must STILL be blocked
      // Advance past crash so round settles, check same-round block before SETTLED
      assert.throws(
        () =>
          engine.placeBet({
            userId: 101,
            betAmount: 500,
            idempotencyKey: 'bet-after-cashout-same-round',
          }),
        (err: any) => err?.code === 'BETTING_CLOSED' && err?.status === 409
      );
    });

    await check('6 & 7. Crash & settlement transitions cleanly and TAKE after crash fails safely', () => {
      // Advance far enough to reach 3.00x crash (~15.7s total, add 8s)
      fakeNow += 8_000;
      engine.tick(fakeNow);
      const snap = engine.getSnapshotSummary();
      assert.equal(snap.engineState, 'SETTLED');
      assert.equal(snap.crashAt, 3.0);

      // Late TAKE attempt after crash
      const late = engine.cashout({ userId: 101 });
      assert.equal(late.crashed, false); // User 101 had already cashed out in this round -> idempotent alreadyCashed
      assert.equal(late.alreadyCashed, true);

      // Start next consecutive round
      fakeNow += 3_200;
      engine.tick(fakeNow);
      assert.equal(engine.getSnapshotSummary().engineState, 'WAITING');
      assert.equal(engine.getSnapshotSummary().roundId, snap.roundId + 1);
    });

    await check('8 & 9. Multi-player round: Auto Collect wins (< crashAt), losing player marked crashed (0 win)', () => {
      nextCrashRoll = 2.50;
      const rid = engine.getSnapshotSummary().roundId;
      const p101Start = db.getWallet(101)!.coins;
      const p102Start = db.getWallet(102)!.coins;

      // Player 101 places 2000 with Auto Collect 2.00x (will win 4000)
      const b1 = engine.placeBet({
        userId: 101,
        betAmount: 2000,
        autoTargetMult: 2.0,
        idempotencyKey: `mp-101-${rid}`,
      });
      // Player 102 places 3000 with Auto Collect 3.00x (higher than crashAt 2.50 -> will lose!)
      const b2 = engine.placeBet({
        userId: 102,
        betAmount: 3000,
        autoTargetMult: 3.0,
        idempotencyKey: `mp-102-${rid}`,
      });
      assert.equal(b1.roundId, rid);
      assert.equal(b2.roundId, rid);
      assert.equal(db.getWallet(101)!.coins, p101Start - 2000);
      assert.equal(db.getWallet(102)!.coins, p102Start - 3000);

      // Public state lists BOTH real participants
      const waitState = engine.getPublicState();
      assert.equal(waitState.totalBetsCount, 2);
      assert.deepEqual(
        waitState.bets.map((b) => b.userId).sort(),
        [101, 102]
      );

      // Lock & launch
      fakeNow += 15_000;
      engine.tick(fakeNow);
      assert.equal(engine.getSnapshotSummary().engineState, 'LOCKED');
      fakeNow += 1_300;
      engine.tick(fakeNow);
      assert.equal(engine.getSnapshotSummary().engineState, 'RUNNING');

      // Advance ~10.2s -> mult ~2.04x -> triggers server Auto Collect at 2.00x for Player 101!
      fakeNow += 10_200;
      engine.tick(fakeNow);
      const midState = engine.getPublicState();
      const bet101Mid = midState.bets.find((b) => b.userId === 101)!;
      const bet102Mid = midState.bets.find((b) => b.userId === 102)!;
      assert.equal(bet101Mid.status, 'cashed');
      assert.equal(bet101Mid.cashoutMult, 2.0);
      assert.equal(bet101Mid.winAmount, 4000);
      assert.equal(bet102Mid.status, 'active');
      assert.equal(db.getWallet(101)!.coins, p101Start - 2000 + 4000);

      // Advance ~4s -> mult > 2.50x -> crashes! Player 102 loses; TAKE at crash fails
      fakeNow += 4_000;
      engine.tick(fakeNow);
      assert.equal(engine.getSnapshotSummary().engineState, 'SETTLED');
      assert.equal(engine.getSnapshotSummary().crashAt, 2.5);

      const postCrashCash = engine.cashout({ userId: 102, betId: b2.betId });
      assert.equal(postCrashCash.crashed, true);
      assert.equal(postCrashCash.winAmount, 0);
      assert.equal(db.getWallet(102)!.coins, p102Start - 3000);

      const endState = engine.getPublicState();
      assert.equal(endState.bets.find((b) => b.userId === 102)!.status, 'crashed');
    });

    await check('10 & 11. Instant 1.00x crash, idempotent replay, restart recovery, and consecutive rounds', () => {
      // Advance into next WAITING round
      fakeNow += 3_200;
      engine.tick(fakeNow);
      assert.equal(engine.getSnapshotSummary().engineState, 'WAITING');
      const rid3 = engine.getSnapshotSummary().roundId;

      const p101Before = db.getWallet(101)!.coins;
      const idem = `idem-replay-${rid3}`;
      const first = engine.placeBet({ userId: 101, betAmount: 1000, idempotencyKey: idem });
      const replay = engine.placeBet({ userId: 101, betAmount: 1000, idempotencyKey: idem });
      assert.equal(replay.replayed, true);
      assert.equal(replay.betId, first.betId);
      assert.equal(db.getWallet(101)!.coins, p101Before - 1000);

      // Simulate server restart mid-round while bet is locked -> must refund cleanly!
      engine = createTestEngine();
      assert.equal(db.getWallet(101)!.coins, p101Before);
      assert.equal(engine.getSnapshotSummary().engineState, 'WAITING');
      const rid4 = engine.getSnapshotSummary().roundId;
      assert.ok(rid4 > rid3);

      // Test instant 1.00x crash round
      nextCrashRoll = 1.0;
      engine.placeBet({ userId: 102, betAmount: 500, idempotencyKey: `instant-crash-${rid4}` });
      const p102BeforeCrash = db.getWallet(102)!.coins;
      fakeNow += 15_000;
      engine.tick(fakeNow); // LOCKED
      fakeNow += 1_300;
      engine.tick(fakeNow); // RUNNING -> immediately CRASHED & SETTLED at 1.00x
      assert.equal(engine.getSnapshotSummary().engineState, 'SETTLED');
      assert.equal(engine.getSnapshotSummary().crashAt, 1.0);
      assert.equal(db.getWallet(102)!.coins, p102BeforeCrash);
    });

    await check('12. End-to-End HTTP + WebSocket multiplayer sync across 2 live clients', async () => {
      const app = express();
      app.use(express.json());
      const server = http.createServer(app);
      const wss = new WebSocketServer({ server });

      let wsNow = 1_800_000_000_000;
      const wsClients = new Set<WebSocket>();
      wss.on('connection', (ws) => {
        wsClients.add(ws);
        ws.on('close', () => wsClients.delete(ws));
      });

      const httpEngine = new CrashGameEngine({
        db,
        waitMs: 500,
        lockedMs: 120,
        afterMs: 250,
        tickBroadcastMs: 50,
        nowFn: () => wsNow,
        rollCrashPoint: () => 2.5,
        getUserProfile: (uid) => profiles[uid] || null,
        onBroadcast: (event, state) => {
          const msg = JSON.stringify({ type: 'rsg-crash-event', event, state });
          for (const ws of wsClients) {
            if (ws.readyState === WebSocket.OPEN) ws.send(msg);
          }
        },
      });

      app.get('/api/games/rsg-crash/state', (req, res) => {
        const uid = Number(req.header('x-test-uid') || 0) || undefined;
        res.json({ status: 'ok', ...httpEngine.getPublicState(uid) });
      });
      app.post('/api/games/rsg-crash/bet', (req, res) => {
        const uid = Number(req.header('x-test-uid') || 0);
        try {
          res.json(
            httpEngine.placeBet({
              userId: uid,
              betAmount: req.body.betAmount,
              autoTargetMult: req.body.autoTargetMult,
              idempotencyKey: req.header('x-idempotency-key') || undefined,
            })
          );
        } catch (err: any) {
          res.status(err?.status || 400).json({ error: err?.message || 'error' });
        }
      });
      app.post('/api/games/rsg-crash/cashout', (req, res) => {
        const uid = Number(req.header('x-test-uid') || 0);
        res.json(httpEngine.cashout({ userId: uid, betId: req.body?.betId }));
      });

      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const addr = server.address() as { port: number };
      const baseUrl = `http://127.0.0.1:${addr.port}`;

      const wsEventsClient1: Array<{ event: string; state: PublicCrashState }> = [];
      const wsEventsClient2: Array<{ event: string; state: PublicCrashState }> = [];

      const ws1 = new WebSocket(`ws://127.0.0.1:${addr.port}`);
      const ws2 = new WebSocket(`ws://127.0.0.1:${addr.port}`);
      ws1.on('message', (buf) => wsEventsClient1.push(JSON.parse(buf.toString())));
      ws2.on('message', (buf) => wsEventsClient2.push(JSON.parse(buf.toString())));

      await Promise.all([
        new Promise<void>((r) => ws1.once('open', r)),
        new Promise<void>((r) => ws2.once('open', r)),
      ]);

      try {
        const b1Resp = await fetch(`${baseUrl}/api/games/rsg-crash/bet`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-test-uid': '101', 'x-idempotency-key': 'http-101' },
          body: JSON.stringify({ betAmount: 1000 }),
        }).then((r) => r.json());
        const b2Resp = await fetch(`${baseUrl}/api/games/rsg-crash/bet`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-test-uid': '102', 'x-idempotency-key': 'http-102' },
          body: JSON.stringify({ betAmount: 1500 }),
        }).then((r) => r.json());

        assert.equal(b1Resp.status, 'ok');
        assert.equal(b2Resp.status, 'ok');
        assert.equal(b1Resp.roundId, b2Resp.roundId);

        wsNow += 500;
        httpEngine.tick(wsNow); // LOCKED
        wsNow += 120;
        httpEngine.tick(wsNow); // RUNNING
        wsNow += 6_000;
        httpEngine.tick(wsNow); // ~1.52x

        const c1Resp = await fetch(`${baseUrl}/api/games/rsg-crash/cashout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-test-uid': '101' },
          body: JSON.stringify({ betId: b1Resp.betId }),
        }).then((r) => r.json());
        assert.equal(c1Resp.crashed, false);
        assert.ok(c1Resp.winAmount > 1000);

        wsNow += 9_000;
        httpEngine.tick(wsNow); // CRASHED -> SETTLED at 2.50x

        await new Promise((r) => setTimeout(r, 80));

        assert.ok(wsEventsClient1.length >= 4);
        assert.equal(wsEventsClient1.length, wsEventsClient2.length);
        // Verify monotonic stateSeq across broadcasts
        for (let i = 1; i < wsEventsClient1.length; i++) {
          assert.ok(wsEventsClient1[i].state.stateSeq > wsEventsClient1[i - 1].state.stateSeq);
        }
        const finalState = wsEventsClient2[wsEventsClient2.length - 1].state;
        assert.equal(finalState.engineState, 'SETTLED');
        assert.equal(finalState.totalBetsCount, 2);
        assert.equal(finalState.bets.find((b) => b.userId === 101)!.status, 'cashed');
        assert.equal(finalState.bets.find((b) => b.userId === 102)!.status, 'crashed');
      } finally {
        ws1.close();
        ws2.close();
        await new Promise<void>((r) => server.close(() => r()));
      }
    });

    await check('13. Provably Fair: pre-committed SHA-256 hash, hidden seed/crashAt until crash, HMAC-SHA256 verification, and bet sorting', () => {
      let pfNow = 1_900_000_000_000;
      const pfEngine = new CrashGameEngine({
        db,
        waitMs: 15_000,
        lockedMs: 1_300,
        afterMs: 3_200,
        tickBroadcastMs: 150,
        nowFn: () => pfNow,
        getUserProfile: (uid) => profiles[uid] || { userName: `U${uid}`, userAvatar: '', seedCoins: 50_000 },
      });

      const waitState = pfEngine.getPublicState(101);
      assert.ok(waitState.serverSeedHash && waitState.serverSeedHash.length === 64);
      assert.equal(waitState.serverSeed, null);
      assert.equal(waitState.crashAt, null);

      assert.throws(
        () => pfEngine.verifyRound(waitState.roundId),
        (err: any) => err?.status === 409
      );

      // Verify bet sorting (higher betAmount first)
      db.ensureWallet(201, 50_000, 0);
      db.ensureWallet(202, 50_000, 0);
      pfEngine.placeBet({ userId: 201, betAmount: 500, idempotencyKey: `pf-b1-${waitState.roundId}` });
      pfEngine.placeBet({ userId: 202, betAmount: 4000, idempotencyKey: `pf-b2-${waitState.roundId}` });
      const sortedBets = pfEngine.getPublicState().bets;
      assert.equal(sortedBets[0].userId, 202);
      assert.equal(sortedBets[1].userId, 201);

      // Advance until crash
      pfNow += 15_000;
      pfEngine.tick(pfNow); // LOCKED
      assert.equal(pfEngine.getPublicState().serverSeed, null);
      assert.equal(pfEngine.getPublicState().crashAt, null);

      pfNow += 1_300;
      pfEngine.tick(pfNow); // RUNNING
      // Advance step by step up to 70s until settled
      for (let i = 0; i < 400 && pfEngine.getSnapshotSummary().engineState === 'RUNNING'; i++) {
        pfNow += 200;
        pfEngine.tick(pfNow);
      }

      const crashedState = pfEngine.getPublicState();
      assert.equal(crashedState.engineState, 'SETTLED');
      assert.ok(crashedState.serverSeed && crashedState.serverSeed.length === 64);
      assert.ok(typeof crashedState.crashAt === 'number' && crashedState.crashAt >= 1.0);
      assert.equal(crashedState.serverSeedHash, waitState.serverSeedHash);

      const verified = pfEngine.verifyRound(waitState.roundId);
      assert.equal(verified.verified, true);
      assert.equal(verified.serverSeed, crashedState.serverSeed);
      assert.equal(verified.serverSeedHash, waitState.serverSeedHash);
      assert.equal(verified.computedCrashAt, crashedState.crashAt);
    });

    console.log(`\nALL ${passed} CRASH ENGINE & E2E TESTS PASSED`);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});

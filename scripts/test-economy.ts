import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  EconomyDatabase,
  pickWeightedChoiceCSPRNG,
  rollLuckyGiftMultiplierCSPRNG,
  secureRandomFloat,
  secureRandomInt,
} from '../server/economyDb.ts';
import {
  FISHING_BARREL_CHARGE_MULT,
  FISHING_BARREL_MIN_SPEND,
  FISHING_CANNON_COSTS,
  FISHING_SPECIES_MAP,
  SLOTS_BET_STEPS,
  ST_BET_STEPS,
  computeFishingBarrelPct,
  getFishingBarrelThreshold,
  rollBombCrabChainCSPRNG,
  rollFishingCaptureCSPRNG,
  simulateSkyThroneSpinCSPRNG,
  spinSlotsCSPRNG,
} from '../server/gameEngines.ts';
import {
  checkGameRateLimit,
  getRegisteredGamePolicy,
  isPayoutWithinPolicy,
  isValidGameBetAmount,
  validateRoundEpochWindow,
} from '../server/gameSecurity.ts';
import {
  DIAMOND_EXCHANGE_PACKS,
  FAMILY_ALLOWED_DAILY_MISSIONS,
  GIFT_PRICES,
  calculateAuthoritativeExchangeCoins,
  resolveAuthoritativeGiftPrice,
} from '../src/data/giftCatalog.ts';

function runTests() {
  let passed = 0;
  const check = (name: string, fn: () => void) => {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  };

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lionchat-econ-test-'));
  const diskDbPath = path.join(tmpDir, 'economy.sqlite');
  let db = new EconomyDatabase(diskDbPath);

  try {
    check('ensureWallet seeds balance once and ignores later seed overwrite', () => {
      const w1 = db.ensureWallet(1001, 5000, 120);
      assert.equal(w1.coins, 5000);
      assert.equal(w1.diamonds, 120);
      assert.equal(w1.version, 1);

      const w2 = db.ensureWallet(1001, 999999, 999999);
      assert.equal(w2.coins, 5000);
      assert.equal(w2.diamonds, 120);
    });

    check('non-negative balance check blocks overdraft atomically', () => {
      assert.throws(
        () =>
          db.applyAtomicBatch([
            {
              userId: 1001,
              currency: 'coins',
              delta: -5001,
              reason: 'test_overdraft',
            },
          ]),
        (err: any) => err?.code === 'INSUFFICIENT_BALANCE' && err?.status === 400
      );
      assert.equal(db.getWallet(1001)?.coins, 5000);
    });

    check('atomic multi-wallet batch rolls back completely if second op fails', () => {
      db.ensureWallet(1002, 100, 0);
      assert.throws(
        () =>
          db.applyAtomicBatch([
            { userId: 1001, currency: 'coins', delta: -200, reason: 'atomic_debit' },
            { userId: 1002, currency: 'coins', delta: -500, reason: 'atomic_fail' },
          ]),
        (err: any) => err?.code === 'INSUFFICIENT_BALANCE'
      );
      assert.equal(db.getWallet(1001)?.coins, 5000);
      assert.equal(db.getWallet(1002)?.coins, 100);
    });

    check('optimistic concurrency rejects stale expectedVersion', () => {
      const currentVersion = db.getWallet(1001)!.version;
      assert.throws(
        () =>
          db.applyAtomicBatch([
            {
              userId: 1001,
              currency: 'coins',
              delta: -10,
              reason: 'stale_version',
              expectedVersion: currentVersion + 99,
            },
          ]),
        (err: any) => err?.code === 'VERSION_CONFLICT'
      );
      assert.equal(db.getWallet(1001)?.coins, 5000);
    });

    check('idempotency key prevents double debit/credit on replay', () => {
      const key = 'idem-gift-1';
      const first = db.applyAtomicBatch(
        [
          { userId: 1001, currency: 'coins', delta: -300, reason: 'gift_send', idempotencyKey: `${key}:send` },
          { userId: 1002, currency: 'diamonds', delta: 300, reason: 'gift_receive_diamonds', idempotencyKey: `${key}:recv` },
        ],
        { key, userId: 1001, endpoint: '/api/users/send-gift' }
      );
      assert.equal(first.replayed, false);
      db.saveIdempotency(key, 1001, '/api/users/send-gift', { ok: true, senderCoins: 4700 });

      const replay = db.applyAtomicBatch(
        [
          { userId: 1001, currency: 'coins', delta: -300, reason: 'gift_send', idempotencyKey: `${key}:send` },
          { userId: 1002, currency: 'diamonds', delta: 300, reason: 'gift_receive_diamonds', idempotencyKey: `${key}:recv` },
        ],
        { key, userId: 1001, endpoint: '/api/users/send-gift' }
      );
      assert.equal(replay.replayed, true);
      assert.deepEqual(replay.cachedResponse, { ok: true, senderCoins: 4700 });
      assert.equal(db.getWallet(1001)?.coins, 4700);
      assert.equal(db.getWallet(1002)?.diamonds, 300);
    });

    check('setOwnerAbsoluteCoins updates balance and records immutable ledger delta', () => {
      const res = db.setOwnerAbsoluteCoins({
        userId: 1001,
        targetCoins: 10000,
        actorUserId: 1,
        reason: 'owner_balance_set',
      });
      assert.equal(res.delta, 5300);
      assert.equal(res.wallet.coins, 10000);
      const ledger = db.getLedgerEntries({ userId: 1001, reason: 'owner_balance_set' });
      assert.equal(ledger.total, 1);
      assert.equal(ledger.entries[0].delta, 5300);
      assert.equal(ledger.entries[0].balanceAfter, 10000);
    });

    check('bear-feast lockGameBet + settleGameRound handles single & special plate payouts ONCE', () => {
      const epoch = 42001;
      const choiceMults: Record<string, number> = {
        apple: 5,
        lemon: 5,
        strawberry: 5,
        mango: 5,
        fish: 10,
        burger: 15,
        pizza: 25,
        chicken: 45,
      };
      const choices = Object.keys(choiceMults);
      for (const c of choices) {
        db.lockGameBet({
          betId: `bet-${epoch}-${c}`,
          gameKey: 'bear-feast',
          epoch,
          userId: 1001,
          choiceKey: c,
          amount: 100,
        });
      }
      // Duplicate betId should NOT double-debit
      const dupBet = db.lockGameBet({
        betId: `bet-${epoch}-apple`,
        gameKey: 'bear-feast',
        epoch,
        userId: 1001,
        choiceKey: 'apple',
        amount: 100,
      });
      assert.equal(dupBet.alreadyPlaced, true);
      assert.equal(db.getWallet(1001)?.coins, 9200);

      // Invalid legacy choice must be rejected
      assert.throws(
        () =>
          db.lockGameBet({
            betId: `bet-${epoch}-legacy`,
            gameKey: 'bear-feast',
            epoch,
            userId: 1001,
            choiceKey: 'carrot',
            amount: 50,
          }),
        (err: any) => err?.code === 'INVALID_AMOUNT' && err?.status === 400
      );

      const s1 = db.settleGameRound('bear-feast', epoch);
      assert.equal(s1.newlySettled, true);
      let expectedPayout = 0;
      if (s1.result.specialEvent === 'fruit_plate') {
        expectedPayout = 100 * 5 * 4;
      } else if (s1.result.specialEvent === 'pizza_plate') {
        expectedPayout = 100 * (10 + 15 + 25 + 45);
      } else {
        expectedPayout = 100 * choiceMults[s1.result.key];
      }
      const balanceAfterFirstSettle = db.getWallet(1001)!.coins;
      assert.equal(balanceAfterFirstSettle, 9200 + expectedPayout);

      // Second settle call returns exact same outcome and zero extra payout
      const s2 = db.settleGameRound('bear-feast', epoch);
      assert.equal(s2.newlySettled, false);
      assert.deepEqual(s2.result, s1.result);
      assert.equal(s2.payouts.length, 0);
      assert.equal(db.getWallet(1001)?.coins, balanceAfterFirstSettle);

      // Placing a bet on an already settled round must fail
      assert.throws(
        () =>
          db.lockGameBet({
            betId: `bet-${epoch}-late`,
            gameKey: 'bear-feast',
            epoch,
            userId: 1001,
            choiceKey: 'apple',
            amount: 50,
          }),
        (err: any) => err?.code === 'ALREADY_SETTLED'
      );

      // Refunding after settle must fail
      assert.throws(
        () => db.refundGameBets({ gameKey: 'bear-feast', epoch, userId: 1001 }),
        (err: any) => err?.code === 'ALREADY_SETTLED'
      );
    });

    check('lockGameBet rejects invalid choiceKey and accepts aligned fruit77 & fruit-grid choices', () => {
      const epoch = 42002;
      assert.throws(
        () =>
          db.lockGameBet({
            betId: `bet-f77-bad-${epoch}`,
            gameKey: 'fruit77',
            epoch,
            userId: 1001,
            choiceKey: 'orange',
            amount: 50,
          }),
        (err: any) => err?.code === 'INVALID_AMOUNT' && err?.status === 400
      );
      const okBet = db.lockGameBet({
        betId: `bet-f77-ok-${epoch}`,
        gameKey: 'fruit77',
        epoch,
        userId: 1001,
        choiceKey: '77',
        amount: 50,
      });
      assert.equal(okBet.alreadyPlaced, false);
      const settled = db.settleGameRound('fruit77', epoch);
      assert.equal(settled.newlySettled, true);
      assert.ok(['watermelon', 'mango', '77'].includes(settled.result.key));

      // Fruit Grid alignment check
      const fgEpoch = 42003;
      assert.throws(
        () =>
          db.lockGameBet({
            betId: `bet-fg-bad-${fgEpoch}`,
            gameKey: 'fruit-grid',
            epoch: fgEpoch,
            userId: 1001,
            choiceKey: 'pineapple',
            amount: 100,
          }),
        (err: any) => err?.code === 'INVALID_AMOUNT' && err?.status === 400
      );
      const fgBefore = db.getWallet(1001)!.coins;
      db.lockGameBet({
        betId: `bet-fg-ok1-${fgEpoch}`,
        gameKey: 'fruit-grid',
        epoch: fgEpoch,
        userId: 1001,
        choiceKey: 'tomato',
        amount: 100,
      });
      db.lockGameBet({
        betId: `bet-fg-ok2-${fgEpoch}`,
        gameKey: 'fruit-grid',
        epoch: fgEpoch,
        userId: 1001,
        choiceKey: 'watermelon',
        amount: 100,
      });
      assert.equal(db.getWallet(1001)!.coins, fgBefore - 200);

      // Refund BEFORE settle restores exact balance and leaves zero locked bets
      const refunded = db.refundGameBets({ gameKey: 'fruit-grid', epoch: fgEpoch, userId: 1001 });
      assert.equal(refunded.refundedAmount, 200);
      assert.equal(refunded.refundedCount, 2);
      assert.equal(db.getWallet(1001)!.coins, fgBefore);

      // Second refund returns 0
      const refundedAgain = db.refundGameBets({ gameKey: 'fruit-grid', epoch: fgEpoch, userId: 1001 });
      assert.equal(refundedAgain.refundedAmount, 0);
      assert.equal(refundedAgain.refundedCount, 0);
    });

    check('slots-spin CSPRNG engine + executeAtomicGameOps enforce idempotency and exact payout', () => {
      db.ensureWallet(2001, 500_000, 0);
      const bet = SLOTS_BET_STEPS[0];
      const spin = spinSlotsCSPRNG(bet);
      assert.equal(spin.reels.length, 3);
      assert.equal(spin.totalWin, spin.baseWin + spin.jackpotBonus);
      assert.ok(spin.totalWin >= 0);

      const idemKey = 'slots-test-spin-1';
      const op1 = db.executeAtomicGameOps({
        userId: 2001,
        debitAmount: bet,
        creditAmount: spin.totalWin,
        gameKey: 'slots-spin',
        debitReason: 'game_bet:slots-spin',
        creditReason: 'game_win:slots-spin',
        refId: 'slots:test-1',
        idempotencyKey: idemKey,
        endpoint: '/api/games/slots-spin/spin',
      });
      assert.equal(op1.replayed, false);
      const expectedAfter = 500_000 - bet + spin.totalWin;
      assert.equal(op1.wallet.coins, expectedAfter);
      db.saveIdempotency(idemKey, 2001, '/api/games/slots-spin/spin', { balance: expectedAfter, totalWin: spin.totalWin });

      // Replay with same idempotencyKey must NOT debit/credit again
      const op2 = db.executeAtomicGameOps({
        userId: 2001,
        debitAmount: bet,
        creditAmount: spin.totalWin,
        gameKey: 'slots-spin',
        debitReason: 'game_bet:slots-spin',
        creditReason: 'game_win:slots-spin',
        refId: 'slots:test-1',
        idempotencyKey: idemKey,
        endpoint: '/api/games/slots-spin/spin',
      });
      assert.equal(op2.replayed, true);
      assert.equal(db.getWallet(2001)!.coins, expectedAfter);
    });

    check('sky-throne CSPRNG cascade engine + persistent Free Spins session stay authoritative', () => {
      const baseBet = ST_BET_STEPS[0];
      const buyReplay = simulateSkyThroneSpinCSPRNG({
        baseBet,
        isFreeSpins: false,
        anteBet: false,
        isBuyFeature: true,
        currentGlobalMultiplier: 0,
      });
      assert.equal(buyReplay.initialBoard.length, 6);
      assert.equal(buyReplay.initialBoard[0].length, 5);
      assert.ok(buyReplay.scatterCount >= 4);
      assert.equal(buyReplay.freeSpinsTriggered, 15);
      assert.ok(buyReplay.roundWin >= 0);

      // Save & reload Free Spins session across reopen
      db.saveSkyThroneSession({
        userId: 2002,
        active: true,
        remaining: 15,
        baseBet,
        anteBet: false,
        globalMultiplier: 3,
        pendingPayout: 12000,
        totalSpins: 15,
        updatedAt: Date.now(),
      });
      const loaded = db.getSkyThroneSession(2002);
      assert.equal(loaded.active, true);
      assert.equal(loaded.remaining, 15);
      assert.equal(loaded.globalMultiplier, 3);
      assert.equal(loaded.pendingPayout, 12000);
    });

    check('fishing server economy enforces cannon debit, verified hook refund, and known species', () => {
      db.ensureWallet(2003, 500_000, 0);
      assert.ok(FISHING_CANNON_COSTS.has(10000));
      assert.ok(FISHING_SPECIES_MAP['ZEBRA_FISH']);

      // Refund without any pending hook must return 0
      const fakeRefund = db.applyFishingHookRefund({ userId: 2003, hookCost: 50_000 });
      assert.equal(fakeRefund.refunded, 0);
      assert.equal(db.getWallet(2003)!.coins, 500_000);

      // Fire a real hook, then refund once; second refund must return 0
      const firedHook = db.applyFishingFire({ userId: 2003, amount: 10_000, mode: 'hook', shotCount: 1 });
      assert.equal(firedHook.wallet.coins, 490_000);
      assert.equal(firedHook.session.pendingHookCount, 1);
      assert.equal(firedHook.session.pendingHookCost, 10_000);

      const realRefund = db.applyFishingHookRefund({ userId: 2003, hookCost: 999_999 });
      assert.equal(realRefund.refunded, 10_000); // capped at actual pendingHookCost
      assert.equal(realRefund.wallet.coins, 500_000);

      const dupRefund = db.applyFishingHookRefund({ userId: 2003, hookCost: 10_000 });
      assert.equal(dupRefund.refunded, 0);
      assert.equal(db.getWallet(2003)!.coins, 500_000);

      // Unknown fish species never captures
      const badSpecies = rollFishingCaptureCSPRNG({
        fishType: 'HACKED_MEGA_BOSS',
        bulletPower: 10_000,
        luckBoost: 2.6,
        sessionSpent: 100_000,
        sessionEarned: 0,
      });
      assert.equal(badSpecies.captured, false);
      assert.equal(badSpecies.payout, 0);

      // Catch credit consumes firedBudget and credits exact payout
      const firedBullet = db.applyFishingFire({ userId: 2003, amount: 10_000, mode: 'bullet', shotCount: 1 });
      assert.equal(firedBullet.session.firedBudget, 10_000);
      const caught = db.applyFishingCatchResult({
        userId: 2003,
        consumeBudget: 10_000,
        payout: 20_000,
        fishType: 'ZEBRA_FISH',
        awardedMult: 2,
      });
      assert.equal(caught.session.firedBudget, 0);
      assert.equal(caught.wallet.coins, 510_000);
    });

    check('authoritative gift catalog & diamond exchange enforce exact server math', () => {
      assert.ok(Object.keys(GIFT_PRICES).length >= 60);
      const firstGiftId = Object.keys(GIFT_PRICES)[0];
      assert.equal(resolveAuthoritativeGiftPrice(firstGiftId), GIFT_PRICES[firstGiftId]);
      assert.equal(resolveAuthoritativeGiftPrice('fake_hacked_gift_999'), null);

      assert.ok(DIAMOND_EXCHANGE_PACKS.length > 0);
      for (const pack of DIAMOND_EXCHANGE_PACKS) {
        assert.equal(calculateAuthoritativeExchangeCoins(pack.diamonds), pack.coins);
      }
      assert.equal(calculateAuthoritativeExchangeCoins(-100), null);
      assert.equal(calculateAuthoritativeExchangeCoins(0), null);
      assert.ok(FAMILY_ALLOWED_DAILY_MISSIONS.size > 0);
    });

    check('CSPRNG helpers produce valid ranges', () => {
      for (let i = 0; i < 200; i++) {
        const rInt = secureRandomInt(10);
        assert.ok(Number.isInteger(rInt) && rInt >= 0 && rInt < 10);
        const rFloat = secureRandomFloat();
        assert.ok(rFloat >= 0 && rFloat < 1);
        const mult = rollLuckyGiftMultiplierCSPRNG();
        assert.ok(Number.isFinite(mult) && mult >= 0);
      }
      const picked = pickWeightedChoiceCSPRNG('fruit77');
      assert.ok(picked.key && picked.mult > 0);
    });

    check('fishing atomic step processes fire debits, hook/laser caps, and barrel reset in one tx', () => {
      db.ensureWallet(2004, 1_000_000, 0);
      const step1 = db.applyFishingAtomicStep({
        userId: 2004,
        fireDebits: [
          { mode: 'bullet', power: 10_000, count: 5, totalCost: 50_000 },
          { mode: 'hook', power: 10_000, count: 1, totalCost: 50_000 },
          { mode: 'laser', power: 10_000, count: 2, totalCost: 20_000 },
        ],
        resolveWithSession: (sess) => {
          assert.equal(sess.firedBudget, 120_000);
          assert.equal(sess.pendingHookCount, 1);
          assert.equal(sess.pendingHookPower, 10_000);
          assert.equal(sess.pendingLaserCount, 2);
          assert.equal(sess.pendingLaserPower, 10_000);
          assert.equal(computeFishingBarrelPct(sess.barrelSpentProgress, sess.barrelMaxPower), 100);
          return {
            consumeBudget: 60_000,
            payout: 30_000,
            leadFishType: 'EMERALD_FISH',
            topMult: 3,
            consumeHookCount: 1,
            consumeHookCost: 50_000,
            consumeLaserCount: 2,
            resetBarrel: true,
            result: { ok: true },
          };
        },
      });
      assert.equal(step1.charged, 120_000);
      assert.equal(step1.wallet.coins, 1_000_000 - 120_000 + 30_000);
      assert.equal(step1.session.pendingHookCount, 0);
      assert.equal(step1.session.pendingHookPower, 0);
      assert.equal(step1.session.pendingLaserCount, 0);
      assert.equal(step1.session.pendingLaserPower, 0);
      assert.equal(step1.session.barrelSpentProgress, 0);
      assert.equal(step1.session.barrelMaxPower, 0);
      assert.ok(step1.session.lastBarrelAt > 0);
      assert.equal(getFishingBarrelThreshold(10_000), FISHING_BARREL_MIN_SPEND);
      assert.equal(getFishingBarrelThreshold(100_000), 100_000 * FISHING_BARREL_CHARGE_MULT);
    });

    check('rollBombCrabChainCSPRNG caps at 4 and only emits non-boss species with exact payouts', () => {
      const allowedNonBoss = new Set(['ZEBRA_FISH', 'EMERALD_FISH', 'PUFFER_FISH', 'MANTA_RAY', 'PURPLE_SHARK']);
      for (let i = 0; i < 40; i++) {
        const res = rollBombCrabChainCSPRNG(50_000, 99);
        assert.equal(res.length, 4);
        for (const item of res) {
          assert.ok(allowedNonBoss.has(item.fishType), `Unexpected species ${item.fishType}`);
          assert.equal(item.awardedMult, FISHING_SPECIES_MAP[item.fishType].multiplier);
          assert.equal(item.payout, Math.floor(50_000 * item.awardedMult));
        }
      }
      assert.deepEqual(rollBombCrabChainCSPRNG(12345, 3), []);
    });

    check('gameSecurity enforces bet steps, round epoch windows, rate limits, and payout ceilings', () => {
      const slotsPolicy = getRegisteredGamePolicy('slots-spin');
      assert.ok(slotsPolicy);
      assert.equal(isValidGameBetAmount(slotsPolicy!, 4000).valid, true);
      assert.equal(isValidGameBetAmount(slotsPolicy!, 4001).valid, false);
      assert.equal(isValidGameBetAmount(slotsPolicy!, -4000).valid, false);
      assert.equal(isValidGameBetAmount(slotsPolicy!, 4000.5).valid, false);

      assert.equal(getRegisteredGamePolicy('__proto__'), null);
      assert.equal(getRegisteredGamePolicy('nonexistent-game'), null);

      const now = 1_767_000_000_000;
      const curEpoch = Math.floor(now / 38500);
      assert.equal(validateRoundEpochWindow('bear-feast', curEpoch, 'bet', now).valid, true);
      assert.equal(validateRoundEpochWindow('bear-feast', curEpoch - 2, 'bet', now).valid, false);
      assert.equal(validateRoundEpochWindow('bear-feast', curEpoch + 2, 'bet', now).valid, false);
      assert.equal(validateRoundEpochWindow('bear-feast', curEpoch + 2, 'settle', now).valid, false);
      assert.equal(validateRoundEpochWindow('bear-feast', curEpoch - 200, 'settle', now).valid, false);
      assert.equal(validateRoundEpochWindow('bear-feast', curEpoch - 5, 'settle', now).valid, true);

      assert.equal(isPayoutWithinPolicy('fruit77', 1000, 50_000), true);
      assert.equal(isPayoutWithinPolicy('fruit77', 1000, 50_001), false);
      assert.equal(isPayoutWithinPolicy('fruit77', 0, 100), false);

      // Rate limiter allows up to customMax inside window then blocks with retryAfterMs
      assert.equal(checkGameRateLimit(99999, 'slots-spin', 2, 5000, now).allowed, true);
      assert.equal(checkGameRateLimit(99999, 'slots-spin', 2, 5000, now + 100).allowed, true);
      const blocked = checkGameRateLimit(99999, 'slots-spin', 2, 5000, now + 200);
      assert.equal(blocked.allowed, false);
      assert.ok(blocked.retryAfterMs >= 200);
      assert.equal(checkGameRateLimit(99999, 'slots-spin', 2, 5000, now + 6000).allowed, true);
    });

    check('SQLite persists wallets & immutable ledger across reopen', () => {
      const expectedCoins = db.getWallet(1001)!.coins;
      const expectedSummary = db.getLedgerSummary();
      db.close();
      db = new EconomyDatabase(diskDbPath);
      assert.equal(db.getWallet(1001)?.coins, expectedCoins);
      assert.equal(db.getSkyThroneSession(2002).remaining, 15);
      assert.equal(db.getLedgerSummary().totalEntries, expectedSummary.totalEntries);
      assert.equal(db.getLedgerSummary().totalWallets, expectedSummary.totalWallets);
    });

    console.log(`\nALL ${passed} SERVER-AUTHORITATIVE ECONOMY & GAME TESTS PASSED`);
  } finally {
    try {
      db.close();
    } catch {}
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests();

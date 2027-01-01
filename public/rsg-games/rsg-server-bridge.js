(function () {
  var DEFAULT_BET_STEPS = [
    100, 500, 1000, 2000, 5000, 10000, 25000, 50000,
    100000, 250000, 500000, 1000000, 2000000, 5000000, 10000000
  ];

  var authToken = '';
  var currentUserId = 0;
  var currentBalance = 0;
  var lastWalletVersion = 0;
  var balanceReady = false;
  var balanceListeners = [];
  var crashEventListeners = [];
  var authListeners = [];
  var initResolvers = [];
  var initDone = false;

  function getPostOrigin() {
    try {
      if (window.location && window.location.origin && window.location.origin !== 'null') {
        return window.location.origin;
      }
    } catch (e) {}
    return '*';
  }

  function postToParent(payload) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(payload, getPostOrigin());
      }
    } catch (e) {
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(payload, '*');
        }
      } catch (e2) {}
    }
  }

  function notifyBalanceListeners(bal) {
    for (var i = 0; i < balanceListeners.length; i++) {
      try { balanceListeners[i](bal); } catch (e) {}
    }
  }

  function notifyAuthListeners(tok) {
    for (var i = 0; i < authListeners.length; i++) {
      try { authListeners[i](tok); } catch (e) {}
    }
  }

  function applyBalanceUpdate(bal, walletVersion, notifyParent) {
    if (typeof bal !== 'number' || !isFinite(bal)) return false;
    var ver = (typeof walletVersion === 'number' && isFinite(walletVersion) && walletVersion > 0)
      ? Math.floor(walletVersion)
      : 0;
    // Reject strictly older wallet snapshots so out-of-order responses never revert balance
    if (ver > 0 && lastWalletVersion > 0 && ver < lastWalletVersion) {
      return false;
    }
    if (ver > lastWalletVersion) {
      lastWalletVersion = ver;
    }
    currentBalance = Math.max(0, Math.floor(bal));
    balanceReady = true;
    notifyBalanceListeners(currentBalance);
    if (notifyParent) {
      postToParent({
        type: 'rsg_wallet',
        balance: currentBalance,
        walletVersion: ver > 0 ? ver : undefined
      });
    }
    return true;
  }

  function emitBalance(bal, walletVersion) {
    applyBalanceUpdate(bal, walletVersion, true);
  }

  function flushInitResolvers() {
    var list = initResolvers.slice();
    initResolvers = [];
    for (var i = 0; i < list.length; i++) {
      try { list[i](); } catch (e) {}
    }
  }

  function isTrustedParentEvent(ev) {
    if (ev.source && window.parent && ev.source !== window.parent) return false;
    var locOrigin = '';
    try { locOrigin = window.location.origin || ''; } catch (e) {}
    if (ev.origin && locOrigin && locOrigin !== 'null' && ev.origin !== locOrigin) return false;
    return true;
  }

  window.addEventListener('message', function (ev) {
    try {
      if (!isTrustedParentEvent(ev)) return;
      var d = ev.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'rsg_init') {
        var gotNewToken = false;
        if (typeof d.userId === 'number' && isFinite(d.userId) && d.userId > 0) {
          var nextUid = Math.floor(d.userId);
          if (currentUserId && nextUid !== currentUserId) {
            lastWalletVersion = 0;
          }
          currentUserId = nextUid;
        }
        if (typeof d.token === 'string' && d.token) {
          if (authToken !== d.token) {
            gotNewToken = true;
          }
          authToken = d.token;
          initDone = true;
        }
        if (typeof d.balance === 'number' && isFinite(d.balance)) {
          applyBalanceUpdate(d.balance, d.walletVersion, false);
        }
        if (authToken || balanceReady) {
          initDone = true;
          flushInitResolvers();
        }
        if (gotNewToken) {
          notifyAuthListeners(authToken);
        }
      } else if (d.type === 'rsg_crash_state' && d.state && typeof d.state === 'object') {
        for (var j = 0; j < crashEventListeners.length; j++) {
          try { crashEventListeners[j](d.state, d.event || 'sync'); } catch (e) {}
        }
      }
    } catch (e) {}
  });

  function waitForInit(timeoutMs) {
    if (initDone && authToken) return Promise.resolve();
    return new Promise(function (resolve) {
      var done = false;
      var finish = function () {
        if (done) return;
        done = true;
        resolve();
      };
      initResolvers.push(finish);
      setTimeout(finish, timeoutMs || 2500);
    });
  }

  function ready() {
    postToParent({ type: 'rsg_ready' });
    return waitForInit(2500);
  }

  var authRefreshPromise = null;

  function requestParentAuth(timeoutMs) {
    if (authRefreshPromise) return authRefreshPromise;
    initDone = false;
    postToParent({ type: 'rsg_need_auth' });
    authRefreshPromise = waitForInit(timeoutMs || 2200).then(function () {
      authRefreshPromise = null;
    });
    return authRefreshPromise;
  }

  function doFetch(path, method, body, options) {
    var m = method || 'GET';
    var headers = { 'Accept': 'application/json' };
    if (authToken) {
      headers['Authorization'] = 'Bearer ' + authToken;
    }
    if (options && typeof options.idempotencyKey === 'string' && options.idempotencyKey) {
      headers['X-Idempotency-Key'] = options.idempotencyKey;
    }
    var timeoutMs = (options && typeof options.timeoutMs === 'number' && options.timeoutMs > 0) ? options.timeoutMs : 9000;
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () {
      try { controller.abort(); } catch (e) {}
    }, timeoutMs) : null;

    var opts = {
      method: m,
      headers: headers,
      credentials: 'include'
    };
    if (controller) {
      opts.signal = controller.signal;
    }
    if (body !== undefined && m !== 'GET' && m !== 'HEAD') {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return fetch(path, opts).then(function (res) {
      if (timer) clearTimeout(timer);
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (data && typeof data.userId === 'number' && isFinite(data.userId) && data.userId > 0) {
          currentUserId = Math.floor(data.userId);
        }
        if (data && typeof data.balance === 'number' && isFinite(data.balance)) {
          emitBalance(data.balance, data.walletVersion);
        }
        return { ok: res.ok, status: res.status, data: data };
      });
    }, function (err) {
      if (timer) clearTimeout(timer);
      if (err && err.name === 'AbortError') {
        return { ok: false, status: 408, data: { error: 'انتهت مهلة الاتصال بالخادم، حاول مجدداً' } };
      }
      throw err;
    });
  }

  function api(path, method, body, options) {
    var skipAuthWait = Boolean(options && options.public);
    var preWait = (!skipAuthWait && (!initDone || !authToken)) ? ready() : Promise.resolve();
    return preWait.then(function () {
      return doFetch(path, method, body, options);
    }).then(function (result) {
      if (result.status === 401 && !skipAuthWait) {
        return requestParentAuth(2200).then(function () {
          return doFetch(path, method, body, options);
        });
      }
      return result;
    }).then(function (result) {
      if (!result.ok) {
        var err = new Error((result.data && (result.data.error || result.data.message)) || ('HTTP ' + result.status));
        err.status = result.status;
        err.data = result.data;
        throw err;
      }
      return result.data;
    });
  }

  function fmtCoins(n) {
    var v = Math.floor(Number(n) || 0);
    if (v < 0) v = 0;
    return v.toLocaleString('en-US');
  }

  function fmtCoinsShort(n) {
    var v = Math.floor(Number(n) || 0);
    if (v >= 1000000) {
      var m = v / 1000000;
      return (m % 1 === 0 ? m.toFixed(0) : m.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')) + 'M';
    }
    if (v >= 1000) {
      var k = v / 1000;
      return (k % 1 === 0 ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '')) + 'K';
    }
    return String(v);
  }

  function close() {
    postToParent({ rsg: 'close' });
  }

  // Immediately announce bridge presence so parent can push init & token right away
  postToParent({ type: 'rsg_ready' });

  window.RSG_BRIDGE = {
    betSteps: DEFAULT_BET_STEPS,
    minBet: 100,
    maxBet: 10000000,
    ready: ready,
    api: api,
    getUserId: function () { return currentUserId; },
    getBalance: function () { return currentBalance; },
    isBalanceReady: function () { return balanceReady; },
    setBalance: function (b, wv) { emitBalance(b, wv); },
    onBalance: function (cb) {
      if (typeof cb === 'function') {
        balanceListeners.push(cb);
        if (balanceReady) {
          try { cb(currentBalance); } catch (e) {}
        }
      }
    },
    onAuth: function (cb) {
      if (typeof cb === 'function') {
        authListeners.push(cb);
        if (authToken) {
          try { cb(authToken); } catch (e) {}
        }
      }
    },
    onCrashEvent: function (cb) {
      if (typeof cb === 'function') {
        crashEventListeners.push(cb);
      }
    },
    fmtCoins: fmtCoins,
    fmtCoinsShort: fmtCoinsShort,
    close: close
  };

  // ------------------------------------------------------------------ RSGSFX Web Audio Engine
  if (!window.RSGSFX) {
    (function initRsgSfx() {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      var ctx = null;
      var master = null;
      var noiseBuffer = null;
      var muted = false;
      try { muted = localStorage.getItem('rsg_crash_muted') === '1'; } catch (e) {}
      var muteListeners = [];
      var activeLoops = Object.create(null);
      var pendingLoops = Object.create(null);
      var loopRates = Object.create(null);

      function getCtx() {
        if (!AudioCtx) return null;
        if (!ctx) {
          try {
            ctx = new AudioCtx();
            var comp = ctx.createDynamicsCompressor();
            comp.threshold.value = -14;
            comp.knee.value = 16;
            comp.ratio.value = 4;
            comp.attack.value = 0.004;
            comp.release.value = 0.16;
            master = ctx.createGain();
            master.gain.value = muted ? 0 : 0.72;
            master.connect(comp);
            comp.connect(ctx.destination);
          } catch (e) {
            ctx = null;
            master = null;
          }
        }
        return ctx;
      }

      function getNoiseBuffer(c) {
        if (noiseBuffer && noiseBuffer.sampleRate === c.sampleRate) return noiseBuffer;
        var len = Math.floor(c.sampleRate * 2);
        var buf = c.createBuffer(1, len, c.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        noiseBuffer = buf;
        return buf;
      }

      function unlock() {
        var c = getCtx();
        if (!c) return;
        if (c.state === 'suspended') {
          try {
            var p = c.resume();
            if (p && typeof p.then === 'function') {
              p.then(function () { startPendingLoops(); }).catch(function () {});
            }
          } catch (e) {}
        } else {
          startPendingLoops();
        }
      }

      ['pointerdown', 'touchstart', 'mousedown', 'keydown'].forEach(function (ev) {
        window.addEventListener(ev, unlock, { capture: true, passive: true });
      });

      function envTone(c, t0, opts) {
        var osc = c.createOscillator();
        var g = c.createGain();
        osc.type = opts.type || 'sine';
        osc.frequency.setValueAtTime(opts.f0, t0);
        if (opts.f1 && opts.f1 !== opts.f0) {
          if (opts.exp) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(18, opts.f1), t0 + opts.dur);
          } else {
            osc.frequency.linearRampToValueAtTime(opts.f1, t0 + opts.dur);
          }
        }
        var attack = opts.att || 0.008;
        var peak = opts.gain || 0.18;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peak, t0 + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
        osc.connect(g);
        g.connect(opts.dest || master);
        osc.start(t0);
        osc.stop(t0 + opts.dur + 0.03);
      }

      function envNoise(c, t0, opts) {
        var src = c.createBufferSource();
        src.buffer = getNoiseBuffer(c);
        src.loop = true;
        var flt = c.createBiquadFilter();
        flt.type = opts.filterType || 'lowpass';
        flt.frequency.setValueAtTime(opts.f0 || 1000, t0);
        if (opts.f1) {
          flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.f1), t0 + opts.dur);
        }
        flt.Q.value = opts.q || 1.2;
        var g = c.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(opts.gain || 0.18, t0 + (opts.att || 0.015));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
        src.connect(flt);
        flt.connect(g);
        g.connect(master);
        src.start(t0);
        src.stop(t0 + opts.dur + 0.04);
      }

      function play(clip, opts) {
        if (muted) return;
        var c = getCtx();
        if (!c || !master) return;
        if (c.state === 'suspended') {
          unlock();
          if (c.state === 'suspended') return;
        }
        var t = c.currentTime + 0.004;
        switch (clip) {
          case 'C1': // Countdown tick (sonar pip)
            envTone(c, t, { type: 'sine', f0: 920, f1: 720, exp: true, dur: 0.055, att: 0.003, gain: 0.085 });
            envTone(c, t, { type: 'triangle', f0: 1840, f1: 1440, exp: true, dur: 0.035, att: 0.002, gain: 0.035 });
            break;
          case 'C2': // Rocket ignition & liftoff
            envTone(c, t, { type: 'sawtooth', f0: 145, f1: 54, exp: true, dur: 0.42, att: 0.012, gain: 0.18 });
            envNoise(c, t, { filterType: 'bandpass', f0: 240, f1: 1650, q: 1.4, dur: 0.56, att: 0.03, gain: 0.24 });
            envTone(c, t + 0.04, { type: 'triangle', f0: 523.25, f1: 783.99, exp: false, dur: 0.24, att: 0.01, gain: 0.10 });
            break;
          case 'C4': // Multiplier milestone sparkle
            [1046.5, 1318.5, 1567.98].forEach(function (freq, idx) {
              envTone(c, t + idx * 0.055, { type: 'sine', f0: freq, f1: freq * 1.02, dur: 0.16, att: 0.006, gain: 0.12 });
            });
            break;
          case 'C7': // Crash explosion
            envTone(c, t, { type: 'sine', f0: 165, f1: 28, exp: true, dur: 0.54, att: 0.004, gain: 0.34 });
            envTone(c, t, { type: 'square', f0: 110, f1: 36, exp: true, dur: 0.14, att: 0.003, gain: 0.14 });
            envNoise(c, t, { filterType: 'lowpass', f0: 2200, f1: 110, q: 0.9, dur: 0.70, att: 0.006, gain: 0.34 });
            break;
          case 'C8': // Bet confirmed / locked chime
            envTone(c, t, { type: 'triangle', f0: 523.25, f1: 523.25, dur: 0.08, att: 0.004, gain: 0.14 });
            envTone(c, t + 0.06, { type: 'sine', f0: 783.99, f1: 783.99, dur: 0.14, att: 0.004, gain: 0.16 });
            break;
          case 'U1': // Standard win fanfare
            [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, idx) {
              envTone(c, t + idx * 0.065, { type: 'triangle', f0: freq, f1: freq, dur: 0.22, att: 0.008, gain: 0.15 });
            });
            break;
          case 'U2': // Big win (>=10x) fanfare
            [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98].forEach(function (freq, idx) {
              envTone(c, t + idx * 0.055, { type: 'triangle', f0: freq, f1: freq * 1.01, dur: 0.28, att: 0.008, gain: 0.15 });
            });
            break;
          case 'U3': // Busted / loss gentle drop
            envTone(c, t, { type: 'triangle', f0: 330, f1: 247, exp: true, dur: 0.18, att: 0.008, gain: 0.14 });
            envTone(c, t + 0.12, { type: 'triangle', f0: 247, f1: 164.8, exp: true, dur: 0.26, att: 0.008, gain: 0.13 });
            break;
          case 'U4': // Main PLAY press
            envTone(c, t, { type: 'triangle', f0: 420, f1: 660, exp: true, dur: 0.075, att: 0.004, gain: 0.14 });
            break;
          case 'U5': // Bet stepper click
            envTone(c, t, { type: 'sine', f0: 960, f1: 760, exp: true, dur: 0.038, att: 0.003, gain: 0.09 });
            break;
          case 'U6': // Toggle / secondary UI click
            envTone(c, t, { type: 'sine', f0: 620, f1: 880, exp: true, dur: 0.045, att: 0.003, gain: 0.095 });
            break;
          case 'U7': // Auto bet ON
            envTone(c, t, { type: 'sine', f0: 540, f1: 810, exp: true, dur: 0.11, att: 0.005, gain: 0.13 });
            break;
          case 'U8': // Collect coin shimmer
            envTone(c, t, { type: 'sine', f0: 1318.51, f1: 1318.51, dur: 0.08, att: 0.004, gain: 0.15 });
            envTone(c, t + 0.055, { type: 'sine', f0: 1975.53, f1: 1975.53, dur: 0.22, att: 0.004, gain: 0.17 });
            break;
          case 'F1': // Coinflip toss
            envTone(c, t, { type: 'sine', f0: 1350, f1: 2250, exp: true, dur: 0.11, att: 0.004, gain: 0.14 });
            break;
          case 'F3': // Coinflip land
            envTone(c, t, { type: 'triangle', f0: 980, f1: 520, exp: true, dur: 0.09, att: 0.003, gain: 0.14 });
            break;
          case 'F4': // Coinflip pick / random
            envTone(c, t, { type: 'sine', f0: 740, f1: 990, exp: true, dur: 0.055, att: 0.003, gain: 0.10 });
            break;
          case 'K1':
          case 'K2':
            envTone(c, t, { type: 'sine', f0: clip === 'K1' ? 680 : 520, f1: clip === 'K1' ? 920 : 400, exp: true, dur: 0.05, att: 0.003, gain: 0.10 });
            break;
          case 'K3':
            envTone(c, t, { type: 'sine', f0: 540, f1: 270, exp: true, dur: 0.12, att: 0.004, gain: 0.11 });
            break;
          case 'K4':
            envTone(c, t, { type: 'sine', f0: 520, f1: 420, exp: true, dur: 0.05, att: 0.003, gain: 0.09 });
            break;
          case 'K5': {
            var step = Math.max(0, Math.min(9, Number(opts && opts.step) || 0));
            var baseF = 587.33 * Math.pow(1.06, step);
            envTone(c, t, { type: 'triangle', f0: baseF, f1: baseF * 1.25, exp: true, dur: 0.14, att: 0.004, gain: 0.16 });
            break;
          }
          case 'K6':
            envTone(c, t, { type: 'sine', f0: 820, f1: 680, exp: true, dur: 0.04, att: 0.003, gain: 0.09 });
            break;
        }
      }

      function startLoopInternal(id) {
        if (activeLoops[id]) return;
        var c = getCtx();
        if (!c || !master || c.state === 'suspended') {
          pendingLoops[id] = true;
          return;
        }
        delete pendingLoops[id];
        var t = c.currentTime;
        var r = loopRates[id] || 1;
        if (id === 'C3') {
          // Rocket thruster rumble + turbine harmonic hum
          var loopGain = c.createGain();
          loopGain.gain.setValueAtTime(0.0001, t);
          loopGain.gain.linearRampToValueAtTime(0.13, t + 0.22);
          loopGain.connect(master);

          var noiseSrc = c.createBufferSource();
          noiseSrc.buffer = getNoiseBuffer(c);
          noiseSrc.loop = true;
          var noiseFilter = c.createBiquadFilter();
          noiseFilter.type = 'lowpass';
          noiseFilter.frequency.setValueAtTime(340 * r, t);
          noiseFilter.Q.value = 1.6;
          var nGain = c.createGain();
          nGain.gain.value = 0.72;
          noiseSrc.connect(noiseFilter);
          noiseFilter.connect(nGain);
          nGain.connect(loopGain);
          noiseSrc.start(t);

          var osc1 = c.createOscillator();
          osc1.type = 'sawtooth';
          osc1.frequency.setValueAtTime(64 * r, t);
          var osc2 = c.createOscillator();
          osc2.type = 'triangle';
          osc2.frequency.setValueAtTime(128 * r, t);
          var oscFilter = c.createBiquadFilter();
          oscFilter.type = 'lowpass';
          oscFilter.frequency.setValueAtTime(420 * r, t);
          var oGain = c.createGain();
          oGain.gain.value = 0.24;
          osc1.connect(oscFilter);
          osc2.connect(oscFilter);
          oscFilter.connect(oGain);
          oGain.connect(loopGain);
          osc1.start(t);
          osc2.start(t);

          activeLoops[id] = {
            gain: loopGain,
            stop: function () {
              var nowT = c.currentTime;
              try {
                loopGain.gain.cancelScheduledValues(nowT);
                loopGain.gain.setTargetAtTime(0.0001, nowT, 0.05);
                noiseSrc.stop(nowT + 0.2);
                osc1.stop(nowT + 0.2);
                osc2.stop(nowT + 0.2);
              } catch (e) {}
            },
            setRate: function (nr) {
              var nowT = c.currentTime;
              var safeR = Math.max(0.6, Math.min(2.4, Number(nr) || 1));
              try {
                noiseFilter.frequency.setTargetAtTime(340 * safeR, nowT, 0.08);
                osc1.frequency.setTargetAtTime(64 * safeR, nowT, 0.08);
                osc2.frequency.setTargetAtTime(128 * safeR, nowT, 0.08);
                oscFilter.frequency.setTargetAtTime(420 * safeR, nowT, 0.08);
              } catch (e) {}
            }
          };
        } else if (id === 'F2') {
          var fg = c.createGain();
          fg.gain.setValueAtTime(0.0001, t);
          fg.gain.linearRampToValueAtTime(0.08, t + 0.08);
          fg.connect(master);
          var fo = c.createOscillator();
          fo.type = 'sine';
          fo.frequency.setValueAtTime(260 * r, t);
          fo.connect(fg);
          fo.start(t);
          activeLoops[id] = {
            gain: fg,
            stop: function () {
              var nowT = c.currentTime;
              try {
                fg.gain.setTargetAtTime(0.0001, nowT, 0.04);
                fo.stop(nowT + 0.16);
              } catch (e) {}
            },
            setRate: function (nr) {
              try { fo.frequency.setTargetAtTime(260 * (Number(nr) || 1), c.currentTime, 0.05); } catch (e) {}
            }
          };
        }
      }

      function stopLoopInternal(id) {
        delete pendingLoops[id];
        var h = activeLoops[id];
        if (!h) return;
        delete activeLoops[id];
        h.stop();
      }

      function startPendingLoops() {
        if (muted) return;
        var keys = Object.keys(pendingLoops);
        for (var i = 0; i < keys.length; i++) {
          if (pendingLoops[keys[i]]) startLoopInternal(keys[i]);
        }
      }

      function loop(id, on) {
        if (on && !muted) {
          startLoopInternal(id);
        } else {
          stopLoopInternal(id);
        }
      }

      function rate(id, r) {
        var safeR = Math.max(0.6, Math.min(2.4, Number(r) || 1));
        loopRates[id] = safeR;
        if (activeLoops[id] && activeLoops[id].setRate) {
          activeLoops[id].setRate(safeR);
        }
      }

      function stopLoops() {
        pendingLoops = Object.create(null);
        var keys = Object.keys(activeLoops);
        for (var i = 0; i < keys.length; i++) {
          stopLoopInternal(keys[i]);
        }
      }

      function setMuted(m) {
        muted = Boolean(m);
        try { localStorage.setItem('rsg_crash_muted', muted ? '1' : '0'); } catch (e) {}
        if (master && ctx) {
          try { master.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.03); } catch (e) {}
        }
        if (muted) stopLoops();
        for (var i = 0; i < muteListeners.length; i++) {
          try { muteListeners[i](muted); } catch (e) {}
        }
      }

      window.RSGSFX = {
        unlock: unlock,
        play: play,
        loop: loop,
        rate: rate,
        stopLoops: stopLoops,
        setMuted: setMuted,
        isMuted: function () { return muted; },
        onMute: function (cb) { if (typeof cb === 'function') muteListeners.push(cb); },
        setGame: function () {}
      };
    })();
  }
})();

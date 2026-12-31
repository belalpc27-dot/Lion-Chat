(function () {
  var DEFAULT_BET_STEPS = [
    100, 500, 1000, 2000, 5000, 10000, 25000, 50000,
    100000, 250000, 500000, 1000000, 2000000, 5000000, 10000000
  ];

  var authToken = '';
  var currentUserId = 0;
  var currentBalance = 0;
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

  function emitBalance(bal, walletVersion) {
    if (typeof bal !== 'number' || !isFinite(bal)) return;
    currentBalance = Math.max(0, Math.floor(bal));
    balanceReady = true;
    notifyBalanceListeners(currentBalance);
    postToParent({ type: 'rsg_wallet', balance: currentBalance, walletVersion: walletVersion || undefined });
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
          currentUserId = Math.floor(d.userId);
        }
        if (typeof d.token === 'string' && d.token) {
          if (authToken !== d.token) {
            gotNewToken = true;
          }
          authToken = d.token;
          initDone = true;
        }
        if (typeof d.balance === 'number' && isFinite(d.balance)) {
          currentBalance = Math.max(0, Math.floor(d.balance));
          balanceReady = true;
          notifyBalanceListeners(currentBalance);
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
      setTimeout(finish, timeoutMs || 1000);
    });
  }

  function ready() {
    postToParent({ type: 'rsg_ready' });
    return waitForInit(1000);
  }

  function doFetch(path, method, body) {
    var m = method || 'GET';
    var headers = { 'Accept': 'application/json' };
    if (authToken) {
      headers['Authorization'] = 'Bearer ' + authToken;
    }
    var opts = {
      method: m,
      headers: headers,
      credentials: 'include'
    };
    if (body !== undefined && m !== 'GET' && m !== 'HEAD') {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return fetch(path, opts).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (data && typeof data.userId === 'number' && isFinite(data.userId) && data.userId > 0) {
          currentUserId = Math.floor(data.userId);
        }
        if (data && typeof data.balance === 'number' && isFinite(data.balance)) {
          emitBalance(data.balance, data.walletVersion);
        }
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function api(path, method, body, options) {
    var skipAuthWait = Boolean(options && options.public);
    var preWait = (!skipAuthWait && (!initDone || !authToken)) ? ready() : Promise.resolve();
    return preWait.then(function () {
      return doFetch(path, method, body);
    }).then(function (result) {
      if (result.status === 401 && !skipAuthWait) {
        initDone = false;
        postToParent({ type: 'rsg_need_auth' });
        return waitForInit(1400).then(function () {
          return doFetch(path, method, body);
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
})();

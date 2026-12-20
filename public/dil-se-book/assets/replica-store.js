/* Local client-side persistence & helpers for the SmochPage Dil Se Book replica.
   Uses localStorage so drafts, uploaded photos (compressed), demo orders, lock/reveal
   gates, and "hug back" replies all work end-to-end without any backend or payment. */
(function () {
  'use strict';

  var ORDERS_KEY = 'sp_dsb_orders_v1';
  var DRAFTS_KEY = 'sp_dsb_drafts_v1';

  function readJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      console.warn('[replica-store] localStorage quota exceeded or unavailable', e);
      return false;
    }
  }

  function makeToken(len) {
    var chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    var out = '';
    for (var i = 0; i < (len || 10); i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function formatINR(n) {
    return '₹' + Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-IN');
  }

  function compressImage(file, maxEdge, quality) {
    maxEdge = maxEdge || 860;
    quality = quality || 0.78;
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Could not read that image.')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('That file does not look like an image.')); };
        img.onload = function () {
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          var scale = Math.min(1, maxEdge / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale));
          var ch = Math.max(1, Math.round(h * scale));
          var canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, cw, ch);
          try {
            resolve(canvas.toDataURL('image/jpeg', quality));
          } catch (e) {
            resolve(reader.result);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* Deterministic visual QR-style matrix SVG (version-like 25x25 with finder patterns)
     for offline demo display, with zero external CDN requests. */
  function renderQrSvg(text, size) {
    size = size || 172;
    var n = 25;
    var hash = 2166136261;
    for (var i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    function nextBit() {
      hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
      return (hash >>> 24) & 1;
    }
    function inFinder(r, c, fr, fc) {
      return r >= fr && r < fr + 7 && c >= fc && c < fc + 7;
    }
    function finderBit(r, c) {
      var inBorder = r === 0 || r === 6 || c === 0 || c === 6;
      var inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      return inBorder || inCenter ? 1 : 0;
    }
    var cell = size / (n + 2);
    var rects = '';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        var on = 0;
        if (inFinder(r, c, 0, 0)) on = finderBit(r, c);
        else if (inFinder(r, c, 0, n - 7)) on = finderBit(r, c - (n - 7));
        else if (inFinder(r, c, n - 7, 0)) on = finderBit(r - (n - 7), c);
        else if (r === 6 || c === 6) on = (r + c) % 2 === 0 ? 1 : 0;
        else if ((r <= 7 && c <= 7) || (r <= 7 && c >= n - 8) || (r >= n - 8 && c <= 7)) on = 0;
        else on = nextBit();
        if (on) {
          rects += '<rect x="' + ((c + 1) * cell).toFixed(2) + '" y="' + ((r + 1) * cell).toFixed(2)
            + '" width="' + cell.toFixed(2) + '" height="' + cell.toFixed(2) + '" fill="#1F2A44"/>';
        }
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size
      + '" width="' + size + '" height="' + size + '" role="img" aria-label="QR code preview">'
      + '<rect width="' + size + '" height="' + size + '" fill="#FFFFFF" rx="6"/>'
      + rects + '</svg>';
  }

  window.SPStore = {
    getDraft: function (slug) {
      var all = readJson(DRAFTS_KEY, {});
      return all[slug] || null;
    },
    saveDraft: function (slug, draft) {
      var all = readJson(DRAFTS_KEY, {});
      all[slug] = Object.assign({}, draft, { updatedAt: new Date().toISOString() });
      return writeJson(DRAFTS_KEY, all);
    },
    clearDraft: function (slug) {
      var all = readJson(DRAFTS_KEY, {});
      delete all[slug];
      writeJson(DRAFTS_KEY, all);
    },
    getOrder: function (token) {
      if (!token) return null;
      var all = readJson(ORDERS_KEY, {});
      return all[token] || null;
    },
    saveOrder: function (order) {
      var all = readJson(ORDERS_KEY, {});
      var token = order.token || makeToken(10);
      all[token] = Object.assign({}, order, { token: token, updatedAt: new Date().toISOString() });
      writeJson(ORDERS_KEY, all);
      return all[token];
    },
    recordReply: function (token, kind, text) {
      var all = readJson(ORDERS_KEY, {});
      if (!all[token]) return null;
      all[token].reply = { kind: kind, text: text, at: new Date().toISOString() };
      writeJson(ORDERS_KEY, all);
      return all[token];
    },
    makeToken: makeToken,
    formatINR: formatINR,
    compressImage: compressImage,
    renderQrSvg: renderQrSvg
  };
})();

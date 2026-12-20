/* Server-backed persistence & helpers for SmoochPage Dil Se Book.
   ZERO localStorage — all drafts, orders, photo uploads, audio, reveal/lock gates,
   and "hug back" replies live in MySQL via /api/dil-se-book.php. */
(function () {
  'use strict';

  var API = '/api/dil-se-book.php';
  var memCache = Object.create(null);

  function jsonFetch(url, opts) {
    return fetch(url, opts).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        if (!res.ok || !data || data.ok === false) {
          var err = new Error((data && data.error) ? data.error : ('Request failed (' + res.status + ')'));
          err.status = res.status;
          err.code = data && data.code ? data.code : 'request_failed';
          throw err;
        }
        return data;
      });
    });
  }

  function formatINR(n) {
    return '₹' + Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-IN');
  }

  /* Deterministic visual QR-style matrix SVG (25x25 with finder patterns). */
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
            + '" width="' + cell.toFixed(2) + '" height="' + cell.toFixed(2) + '" fill="#1A0A0F"/>';
        }
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size
      + '" width="' + size + '" height="' + size + '" role="img" aria-label="QR code preview">'
      + '<rect width="' + size + '" height="' + size + '" fill="#FFFFFF" rx="6"/>'
      + rects + '</svg>';
  }

  window.SPStore = {
    /* Sync in-memory getters kept solely for untouched books/vol-N.html startup compat;
       real state is pushed via postMessage ks-live after fetching from MySQL. */
    getDraft: function () { return null; },
    getOrder: function (token) { return (token && memCache[token]) ? memCache[token] : null; },
    setCache: function (token, order) { if (token && order) memCache[token] = order; },

    createDraft: function (vol) {
      return jsonFetch(API + '?action=create_draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vol: vol })
      }).then(function (d) { return d.order; });
    },
    fetchEdit: function (editToken) {
      return jsonFetch(API + '?action=get_edit&edit_token=' + encodeURIComponent(editToken))
        .then(function (d) { return d.order; });
    },
    saveDraftServer: function (editToken, payload) {
      return jsonFetch(API + '?action=save_draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({}, payload, { editToken: editToken }))
      }).then(function (d) { return d.order; });
    },
    uploadPhoto: function (editToken, slot, file) {
      var fd = new FormData();
      fd.append('editToken', editToken);
      fd.append('slot', slot);
      fd.append('file', file);
      return jsonFetch(API + '?action=upload_photo', { method: 'POST', body: fd });
    },
    uploadAudio: function (editToken, file) {
      var fd = new FormData();
      fd.append('editToken', editToken);
      fd.append('file', file);
      return jsonFetch(API + '?action=upload_audio', { method: 'POST', body: fd });
    },
    checkSlug: function (slug, editToken) {
      return jsonFetch(
        API + '?action=check_slug&slug=' + encodeURIComponent(slug) + '&edit_token=' + encodeURIComponent(editToken || '')
      );
    },
    fetchPrice: function (editToken, opts) {
      return jsonFetch(API + '?action=price', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({}, opts, { editToken: editToken }))
      }).then(function (d) { return d.pricing; });
    },
    createCheckout: function (editToken, payload) {
      return jsonFetch(API + '?action=create_checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({}, payload, { editToken: editToken }))
      });
    },
    verifyPayment: function (rzpResp) {
      return jsonFetch(API + '?action=verify_payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rzpResp)
      }).then(function (d) { return d.order; });
    },
    fetchPublicOrder: function (token, unlockToken) {
      var url = API + '?action=get_order&token=' + encodeURIComponent(token);
      if (unlockToken) url += '&unlock=' + encodeURIComponent(unlockToken);
      return jsonFetch(url).then(function (d) { return d.order; });
    },
    unlockOrder: function (token, code) {
      return jsonFetch(API + '?action=unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token, code: code })
      });
    },
    recordReply: function (token, kind, text) {
      if (!token) return Promise.resolve(null);
      return jsonFetch(API + '?action=reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token, kind: kind || 'hug', text: text || 'Loved the book. Sending a hug back.' })
      }).then(function (d) { return d.reply; }).catch(function () { return null; });
    },
    formatINR: formatINR,
    renderQrSvg: renderQrSvg
  };
})();

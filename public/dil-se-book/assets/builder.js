/* Server-backed studio + Razorpay checkout logic for /dil-se-book/magazine/vol-1/ and vol-2/
   ZERO localStorage — all drafts, uploads, pricing, coupons, and orders persist in MySQL. */
(function () {
  'use strict';

  var cfg = window.__SP_BOOK__;
  if (!cfg) return;

  var TITLE = cfg.title;
  var MAX_PHOTOS = cfg.maxPhotos;
  var BASE_PRICE = cfg.vol === 2 ? 179 : 149;
  var COMPARE_AT = 399;
  var params = new URLSearchParams(location.search);
  var editToken = params.get('editToken') || '';
  var existingPaid = false;

  var state = {
    token: '',
    to: '',
    from: '',
    texts: {},
    pos: {},
    photos: {},
    songAdded: false,
    songName: '',
    songUrl: '',
    madeSong: null,
    revealOn: false,
    revealDate: '',
    revealTime: '00:00',
    notifyOn: false,
    notifyPhone: '',
    notifyEmail: '',
    notifyWhen: 'now',
    lockOn: false,
    lockCode: '',
    lockHint: '',
    slugOn: false,
    customSlug: '',
    plusOn: false,
    couponCode: '',
    pricing: { gift: BASE_PRICE, plusDisc: 0, couponDisc: 0, giftFinal: BASE_PRICE, grand: BASE_PRICE, couponValid: false, couponMessage: '' }
  };

  function $(id) { return document.getElementById(id); }
  function inr(n) { return window.SPStore.formatINR(n); }
  function showErr(el, msg) { if (!el) return; el.textContent = msg || ''; el.hidden = !msg; }
  function sanitizeSlug(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28);
  }

  var savedEl = $('dsbSaved');
  var dockSavedEl = $('dsbDockSaved');
  var saveTimer = null;
  var saveQueue = Promise.resolve();
  var frame = $('studioFrame');
  var toIn = $('giftTo'), fromIn = $('giftFrom');
  var revDate = $('revealDate'), revTime = $('revealTime');
  var slugInput = $('giftSlug'), slugStatus = $('slugStatus');
  var couponInput = $('couponInput'), couponNote = $('couponNote');
  var payModal = $('stepBuy'), madeModal = $('madeSongModal');

  function setSavedText(t) {
    if (savedEl) savedEl.textContent = t;
    if (dockSavedEl) dockSavedEl.textContent = t;
  }

  function isoDateOffset(days) {
    var d = new Date(Date.now() + days * 86400000);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function paintCount() {
    var n = Object.keys(state.photos).length;
    var c = $('dsbCount');
    if (c) c.innerHTML = '<b>' + n + '</b> of ' + MAX_PHOTOS + ' photos added';
    var modalNote = $('buyPhotoCount');
    if (modalNote) modalNote.textContent = n + ' of ' + MAX_PHOTOS + ' photos';
  }

  function pushLive() {
    if (!frame || !frame.contentWindow) return;
    try {
      frame.contentWindow.postMessage({
        type: 'ks-live',
        payload: {
          to: state.to || 'Aanya',
          from: state.from || 'Kabir',
          ks: { texts: state.texts, pos: state.pos, photos: state.photos },
          song_url: state.songUrl || '../assets/theme.m4a'
        }
      }, location.origin);
    } catch (e) {}
  }

  function buildSavePayload() {
    return {
      to: state.to,
      from: state.from,
      texts: state.texts,
      pos: state.pos,
      photos: state.photos,
      songName: state.songName,
      songUrl: state.songUrl,
      madeSong: state.madeSong,
      reveal: { on: state.revealOn, date: revDate ? revDate.value : state.revealDate, time: revTime ? revTime.value : state.revealTime },
      notify: {
        on: state.notifyOn,
        phone: $('notifyPhone') ? $('notifyPhone').value.trim() : state.notifyPhone,
        email: $('notifyEmail') ? $('notifyEmail').value.trim() : state.notifyEmail,
        when: (document.querySelector('input[name="notifyWhen"]:checked') || {}).value || state.notifyWhen
      },
      lock: {
        on: state.lockOn,
        code: $('lockCode') ? $('lockCode').value.trim() : state.lockCode,
        hint: $('lockHint') ? $('lockHint').value.trim() : state.lockHint
      },
      customSlug: state.slugOn ? sanitizeSlug(slugInput ? slugInput.value : state.customSlug) : ''
    };
  }

  function persistState() {
    if (!editToken) return Promise.resolve();
    saveQueue = saveQueue.then(function () {
      return window.SPStore.saveDraftServer(editToken, buildSavePayload())
        .then(function () {
          setSavedText(existingPaid ? 'Saved to live link' : 'Saved to database');
        })
        .catch(function (err) {
          setSavedText('Save failed — retrying');
          console.error('[dsb-save]', err);
        });
    });
    return saveQueue;
  }

  function scheduleSave() {
    setSavedText('Saving…');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistState, 450);
  }

  function applyOrderToUi(order) {
    state.token = order.token || '';
    editToken = order.editToken || editToken;
    existingPaid = order.paymentStatus === 'paid';
    state.to = order.to || '';
    state.from = order.from || '';
    state.texts = Object.assign({}, order.texts || {});
    state.pos = Object.assign({}, order.pos || {});
    state.photos = Object.assign({}, order.photos || {});
    state.songUrl = order.songUrl || '';
    state.songName = order.songName || '';
    state.songAdded = Boolean(state.songUrl && state.songUrl !== '/dil-se-book/assets/theme.m4a');
    state.madeSong = order.madeSong || null;
    state.revealOn = Boolean(order.reveal && order.reveal.on);
    state.revealDate = (order.reveal && order.reveal.date) || isoDateOffset(1);
    state.revealTime = (order.reveal && order.reveal.time) || '00:00';
    state.notifyOn = Boolean(order.notify && order.notify.on);
    state.notifyPhone = (order.notify && order.notify.phone) || '';
    state.notifyEmail = (order.notify && order.notify.email) || '';
    state.notifyWhen = (order.notify && order.notify.when) || 'now';
    state.lockOn = Boolean(order.lock && order.lock.on);
    state.lockHint = (order.lock && order.lock.hint) || '';
    state.customSlug = order.customSlug || '';
    state.slugOn = Boolean(state.customSlug);

    if (toIn) toIn.value = state.to;
    if (fromIn) fromIn.value = state.from;
    if (revDate) { revDate.min = isoDateOffset(0); revDate.value = state.revealDate; }
    if (revTime) revTime.value = state.revealTime;
    if ($('giftRevealOn')) { $('giftRevealOn').checked = state.revealOn; $('addonReveal').classList.toggle('is-on', state.revealOn); $('bodyReveal').hidden = !state.revealOn; }
    if ($('giftNotifyOn')) { $('giftNotifyOn').checked = state.notifyOn; $('addonNotify').classList.toggle('is-on', state.notifyOn); $('bodyNotify').hidden = !state.notifyOn; }
    if ($('notifyPhone')) $('notifyPhone').value = state.notifyPhone;
    if ($('notifyEmail')) $('notifyEmail').value = state.notifyEmail;
    if ($('giftLockOn')) { $('giftLockOn').checked = state.lockOn; $('addonLock').classList.toggle('is-on', state.lockOn); $('bodyLock').hidden = !state.lockOn; }
    if ($('lockHint')) $('lockHint').value = state.lockHint;
    if ($('giftSlugOn')) { $('giftSlugOn').checked = state.slugOn; $('addonSlug').classList.toggle('is-on', state.slugOn); $('bodySlug').hidden = !state.slugOn; }
    if (slugInput && state.customSlug) slugInput.value = state.customSlug;

    if (existingPaid) {
      var banner = $('editOrderBanner');
      if (banner) {
        banner.hidden = false;
        if ($('editOrderViewLink')) $('editOrderViewLink').href = '../../g/?token=' + encodeURIComponent(state.token);
        if ($('editOrderSuccessLink')) $('editOrderSuccessLink').href = '../../gifts/success/?editToken=' + encodeURIComponent(editToken);
      }
      var dockBtn = document.querySelector('.dsb-dock-go');
      if (dockBtn) dockBtn.innerHTML = 'Save &amp; view link <i class="bi bi-check2"></i>';
      var footBtn = document.querySelector('.dsb-stage-foot .dsb-btn--mari');
      if (footBtn) footBtn.innerHTML = '<i class="bi bi-check2"></i> Save updates';
    }

    if (location.search.indexOf('editToken=') === -1 && editToken) {
      var nextUrl = location.pathname + '?editToken=' + encodeURIComponent(editToken);
      history.replaceState(null, '', nextUrl);
    }

    paintCount();
    paintSongUi();
    paintMadeUi();
    pushLive();
    setSavedText(existingPaid ? 'Connected to live gift' : 'Synced to database');
    refreshPricing();
  }

  /* Same-origin photo upload host called directly by untouched books/vol-N.html */
  window.__DSB_HOST__ = {
    upload: function (slot, file) {
      setSavedText('Uploading photo…');
      var ready = editToken ? Promise.resolve() : ensureDraft();
      return ready.then(function () {
        return window.SPStore.uploadPhoto(editToken, slot, file);
      }).then(function (res) {
        state.photos[slot] = res.url;
        paintCount();
        setSavedText('Photo saved');
        return { url: res.url };
      }).catch(function (err) {
        setSavedText('Upload failed');
        showErr($('customizeError'), err.message || 'Could not upload photo.');
        throw err;
      });
    },
    remove: function (slot) {
      delete state.photos[slot];
      delete state.pos[slot];
      paintCount();
      scheduleSave();
    }
  };

  function ensureDraft() {
    if (editToken) {
      return window.SPStore.fetchEdit(editToken).then(applyOrderToUi).catch(function () {
        return window.SPStore.createDraft(cfg.vol).then(applyOrderToUi);
      });
    }
    return window.SPStore.createDraft(cfg.vol).then(applyOrderToUi).catch(function (err) {
      setSavedText('Database unavailable');
      showErr($('customizeError'), err.message || 'Could not connect to server.');
    });
  }

  /* Frame boot */
  frame.src = '../../books/' + cfg.bookFile + '?mode=studio';

  /* Sidebar jump chips */
  var chips = Array.prototype.slice.call(document.querySelectorAll('#dsbChips .dsb-chip'));
  function markChip(step) {
    chips.forEach(function (c) {
      var p = Number(c.getAttribute('data-page'));
      c.classList.toggle('is-on', p === step || (p === step + 1 && step % 2 === 1 && window.innerWidth >= 900));
    });
  }
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      var n = Number(c.getAttribute('data-page'));
      try { frame.contentWindow.__ksStep(n); } catch (e) {}
      if (window.innerWidth < 900) $('dsbFrame').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });

  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || e.source !== frame.contentWindow) return;
    var d = e.data || {};
    if (d.type === 'ks-ready') {
      pushLive();
      markChip(0);
    }
    if (d.type === 'ks-step' && typeof d.step === 'number') {
      markChip(d.step);
    }
    if (d.type === 'dsb-change' && d.texts && typeof d.texts === 'object') {
      state.texts = d.texts;
      if (d.pos && typeof d.pos === 'object') state.pos = d.pos;
      if (!d.ready) scheduleSave();
    }
  });

  /* Names inputs */
  if (toIn) {
    toIn.addEventListener('input', function () {
      state.to = toIn.value.trim().slice(0, 24);
      showErr($('customizeError'), '');
      pushLive();
      scheduleSave();
      if (slugInput && !slugInput.value && state.to) slugInput.value = sanitizeSlug(state.to);
    });
  }
  if (fromIn) {
    fromIn.addEventListener('input', function () {
      state.from = fromIn.value.trim().slice(0, 24);
      showErr($('customizeError'), '');
      pushLive();
      scheduleSave();
    });
  }

  /* Full screen */
  var box = $('dsbFrame');
  function setFull(on) {
    box.classList.toggle('is-full', on);
    document.documentElement.classList.toggle('dsb-locked', on);
    $('dsbExit').hidden = !on;
  }
  $('dsbFull').addEventListener('click', function () { setFull(true); });
  $('dsbExit').addEventListener('click', function () { setFull(false); });

  /* ---------- Music upload add-on (+₹49) — uploaded straight to server ---------- */
  var songBox = $('giftSongOwn'), songIn = $('giftSongOwnInput'), songClear = $('giftSongOwnClear');
  function paintSongUi() {
    if (!songBox) return;
    songBox.classList.toggle('is-on', state.songAdded);
    $('giftSongOwnTitle').textContent = state.songAdded ? (state.songName || 'Custom audio added') : 'Use your own audio';
    $('giftSongOwnSub').textContent = state.songAdded ? 'Added (+₹49) · replaces default track' : 'Add-on +₹49 · audio or MP4 · up to 15 MB';
    if (songClear) songClear.hidden = !state.songAdded;
  }
  if (songIn) {
    songIn.addEventListener('change', function () {
      var f = songIn.files && songIn.files[0];
      if (!f) return;
      if (f.size > 15 * 1024 * 1024) { showErr($('giftSongOwnError'), 'Please pick a file under 15 MB.'); return; }
      showErr($('giftSongOwnError'), '');
      setSavedText('Uploading audio…');
      window.SPStore.uploadAudio(editToken, f).then(function (res) {
        state.songAdded = true;
        state.songName = res.songName || f.name;
        state.songUrl = res.url;
        paintSongUi();
        pushLive();
        setSavedText('Audio saved');
        refreshPricing();
      }).catch(function (err) {
        setSavedText('Audio upload failed');
        showErr($('giftSongOwnError'), err.message || 'Could not upload audio.');
      });
    });
  }
  if (songClear) {
    songClear.addEventListener('click', function () {
      state.songAdded = false;
      state.songName = '';
      state.songUrl = '';
      if (songIn) songIn.value = '';
      paintSongUi();
      pushLive();
      persistState().then(refreshPricing);
    });
  }

  /* ---------- Custom song written add-on (+₹99) ---------- */
  var madeBox = $('giftSongMade'), madeClear = $('giftSongMadeClear');
  function paintMadeUi() {
    if (!madeBox) return;
    var on = Boolean(state.madeSong);
    madeBox.classList.toggle('is-on', on);
    $('giftSongMadeTitle').textContent = on ? ('Song for ' + (state.madeSong.to || 'them')) : 'Get a song written for them';
    $('giftSongMadeSub').textContent = on ? ('Added (+₹99) · ' + state.madeSong.mood + ' · ' + state.madeSong.lang) : 'Add-on +₹99 · their name in a real song, made only for them';
    $('giftSongMadeTag').textContent = on ? 'ADDED' : 'NEW';
    if (madeClear) madeClear.hidden = !on;
  }
  $('giftSongMadePick').addEventListener('click', function () {
    $('msTo').value = state.to || 'Aanya';
    $('msFrom').value = state.from || 'Kabir';
    madeModal.hidden = false;
  });
  $('madeSongClose').addEventListener('click', function () { madeModal.hidden = true; });
  madeModal.addEventListener('click', function (e) { if (e.target === madeModal) madeModal.hidden = true; });
  $('msWriteBtn').addEventListener('click', function () {
    var mTo = $('msTo').value.trim() || 'Aanya';
    var mFrom = $('msFrom').value.trim() || 'Kabir';
    var story = $('msStory').value.trim() || 'every late-night laugh and chai date';
    var mood = $('msMood').value;
    var lang = $('msLang').value;
    var voice = $('msVoice').value;
    var lyrics = (lang === 'english')
      ? '[Verse 1]\nEvery quiet corner feels like home with you, ' + mTo + '\nRemember ' + story.slice(0, 60) + ' — still my favourite view\n\n[Chorus]\nOh ' + mTo + ', you are the song I never knew I wrote\nSigned with love from ' + mFrom + ', carried in every note.\n\n[Outro]\nThis little page, this melody — always yours.'
      : '[Verse 1]\nHar khushi mein tera naam aaye, ' + mTo + '\nYaad hai ' + story.slice(0, 56) + ', dil muskuraye\n\n[Chorus]\nTere bina adhoori si lagti hai yeh shaam\n' + mFrom + ' ki har dua mein hai sirf tera naam.\n\n[Outro]\nYeh chhota sa gaana, sirf tere liye ' + mTo + ' ♥';
    $('msLyrics').textContent = lyrics;
    $('msLyrics').hidden = false;
    $('msAddBtn').hidden = false;
    $('msAddBtn').dataset.preview = JSON.stringify({ to: mTo, from: mFrom, mood: mood, lang: lang, voice: voice, lyrics: lyrics });
  });
  $('msAddBtn').addEventListener('click', function () {
    state.madeSong = JSON.parse($('msAddBtn').dataset.preview || 'null');
    madeModal.hidden = true;
    paintMadeUi();
    persistState().then(refreshPricing);
  });
  if (madeClear) {
    madeClear.addEventListener('click', function () {
      state.madeSong = null;
      paintMadeUi();
      persistState().then(refreshPricing);
    });
  }

  /* ---------- Pricing (always computed authoritatively on the server) ---------- */
  function paintTotals() {
    var t = state.pricing;
    var lines = [];
    lines.push('<div class="dsb-bill-row"><span>' + TITLE + ' · 14 pages</span><span>' + inr(BASE_PRICE) + '</span></div>');
    if (state.songAdded) lines.push('<div class="dsb-bill-row"><span>Custom audio upload</span><span>+₹49</span></div>');
    if (state.madeSong) lines.push('<div class="dsb-bill-row"><span>Song written for them</span><span>+₹99</span></div>');
    if (state.revealOn) lines.push('<div class="dsb-bill-row"><span>Scheduled reveal</span><span>+₹9</span></div>');
    if (state.notifyOn) lines.push('<div class="dsb-bill-row"><span>Auto-send to them</span><span>+₹19</span></div>');
    if (state.slugOn) lines.push('<div class="dsb-bill-row"><span>Custom name link</span><span>+₹49</span></div>');
    lines.push('<div class="dsb-bill-row"><span>Unlimited hugs</span><span>FREE</span></div>');
    lines.push('<div class="dsb-bill-row"><span>Private link + QR code</span><span>FREE</span></div>');
    if (t.plusDisc > 0) lines.push('<div class="dsb-bill-row" style="color:#217a45"><span>Plus 50% off (max ₹100)</span><span>−' + inr(t.plusDisc) + '</span></div>');
    if (state.plusOn) lines.push('<div class="dsb-bill-row"><span>smoochpage Plus (1 yr)</span><span>+₹99</span></div>');
    if (t.couponDisc > 0) lines.push('<div class="dsb-bill-row" style="color:#217a45"><span>Coupon ' + (t.couponCode || '') + '</span><span>−' + inr(t.couponDisc) + '</span></div>');

    $('billLines').innerHTML = lines.join('');
    $('billTotal').textContent = inr(t.grand);
    $('buyBtnLabel').textContent = 'Pay ' + inr(t.grand) + ' via Razorpay';
    $('dsbDockPrice').innerHTML = '<del class="gift-price-was">₹' + COMPARE_AT + '</del> <span class="gift-price-now">' + inr(t.grand) + '</span>';
    var pt = $('buyPriceTitle');
    if (pt) pt.innerHTML = 'Unlock share link — <del class="gift-price-was">₹' + COMPARE_AT + '</del> <span class="gift-price-now">' + inr(t.grand) + '</span>';
    var plusSave = $('plusSaveNote');
    if (plusSave) plusSave.textContent = t.plusDisc > 0 ? ('Saving ' + inr(t.plusDisc) + ' on this gift today') : '50% off every gift (up to ₹100 off)';
  }

  function refreshPricing() {
    if (!editToken) { paintTotals(); return Promise.resolve(); }
    return window.SPStore.fetchPrice(editToken, {
      revealOn: state.revealOn,
      notifyOn: state.notifyOn,
      slugOn: state.slugOn,
      plusOn: state.plusOn,
      couponCode: state.couponCode
    }).then(function (p) {
      state.pricing = p;
      if (state.couponCode && couponNote) {
        couponNote.classList.toggle('is-bad', !p.couponValid);
        couponNote.textContent = p.couponMessage || '';
      }
      paintTotals();
    }).catch(function () {
      paintTotals();
    });
  }

  /* ---------- Checkout Modal ---------- */
  function openPay() {
    if (existingPaid) {
      persistState().then(function () {
        location.href = '../../gifts/success/?editToken=' + encodeURIComponent(editToken);
      });
      return;
    }
    paintCount();
    if (slugInput && !slugInput.value && state.to) slugInput.value = sanitizeSlug(state.to);
    refreshPricing();
    payModal.hidden = false;
    document.documentElement.classList.add('dsb-pay-on');
  }
  function closePay() {
    payModal.hidden = true;
    document.documentElement.classList.remove('dsb-pay-on');
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-dsb-pay]'), function (btn) {
    btn.addEventListener('click', openPay);
  });
  $('dsbPayClose').addEventListener('click', closePay);
  payModal.addEventListener('click', function (e) { if (e.target === payModal) closePay(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !payModal.hidden) closePay();
    if (e.key === 'Escape' && !madeModal.hidden) madeModal.hidden = true;
  });

  function bindAddonToggle(checkId, boxId, bodyId, key) {
    var chk = $(checkId), wrap = $(boxId), bdy = $(bodyId);
    if (!chk) return;
    chk.addEventListener('change', function () {
      state[key] = chk.checked;
      if (wrap) wrap.classList.toggle('is-on', chk.checked);
      if (bdy) bdy.hidden = !chk.checked;
      if (key === 'slugOn' && chk.checked) syncSlugCheck();
      scheduleSave();
      refreshPricing();
    });
  }
  bindAddonToggle('giftRevealOn', 'addonReveal', 'bodyReveal', 'revealOn');
  bindAddonToggle('giftNotifyOn', 'addonNotify', 'bodyNotify', 'notifyOn');
  bindAddonToggle('giftLockOn', 'addonLock', 'bodyLock', 'lockOn');
  bindAddonToggle('giftSlugOn', 'addonSlug', 'bodySlug', 'slugOn');

  if ($('quickTonight')) $('quickTonight').addEventListener('click', function () { revDate.value = isoDateOffset(0); revTime.value = '23:59'; scheduleSave(); });
  if ($('quickTomorrow')) $('quickTomorrow').addEventListener('click', function () { revDate.value = isoDateOffset(1); revTime.value = '00:00'; scheduleSave(); });

  var slugCheckTimer = null;
  function syncSlugCheck() {
    if (!slugInput || !slugStatus) return;
    var s = sanitizeSlug(slugInput.value);
    state.customSlug = s;
    if (!s || s.length < 3) {
      slugStatus.textContent = 'Use at least 3 letters or numbers';
      slugStatus.classList.add('is-bad');
      return;
    }
    clearTimeout(slugCheckTimer);
    slugCheckTimer = setTimeout(function () {
      window.SPStore.checkSlug(s, editToken).then(function (r) {
        slugStatus.textContent = (r.available ? '✓ ' : '') + r.reason;
        slugStatus.classList.toggle('is-bad', !r.available);
        if (r.available) scheduleSave();
      }).catch(function () {
        slugStatus.textContent = 'Could not verify availability';
        slugStatus.classList.add('is-bad');
      });
    }, 250);
  }
  if (slugInput) slugInput.addEventListener('input', syncSlugCheck);

  if ($('giftPlusOn')) {
    $('giftPlusOn').addEventListener('change', function () {
      state.plusOn = $('giftPlusOn').checked;
      refreshPricing();
    });
  }

  $('couponApply').addEventListener('click', function () {
    state.couponCode = (couponInput.value || '').trim().toUpperCase();
    if (!state.couponCode) {
      couponNote.textContent = '';
    }
    refreshPricing();
  });

  /* ---------- Real Razorpay Checkout ---------- */
  $('buyBtn').addEventListener('click', function () {
    var err = $('buyError');
    var buyerName = $('buyerName').value.trim();
    var buyerEmail = $('buyerEmail').value.trim();
    var buyerPhone = $('buyerPhone').value.trim().replace(/\D/g, '');

    if (!state.to) { closePay(); showErr($('customizeError'), 'Please write their name here first.'); if (toIn) toIn.focus(); return; }
    if (!state.from) { closePay(); showErr($('customizeError'), 'Please write your name here first.'); if (fromIn) fromIn.focus(); return; }
    if (!buyerName) { showErr(err, 'Please enter your full name.'); return; }
    if (!buyerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail)) { showErr(err, 'Please enter a valid email.'); return; }
    if (buyerPhone.length < 10) { showErr(err, 'Please enter a valid 10-digit WhatsApp number.'); return; }
    if (state.slugOn && (!slugInput || sanitizeSlug(slugInput.value).length < 3)) { showErr(err, 'Please enter a valid custom name link.'); return; }
    if (state.lockOn && !$('lockCode').value.trim()) { showErr(err, 'Please set a secret code for your lock.'); return; }
    if (typeof window.Razorpay !== 'function') { showErr(err, 'Payment gateway could not load. Please refresh and try again.'); return; }

    showErr(err, '');
    var loading = $('giftLoading');
    loading.classList.add('is-active');
    loading.setAttribute('aria-hidden', 'false');

    var payload = Object.assign({}, buildSavePayload(), {
      buyer: { name: buyerName, email: buyerEmail, phone: buyerPhone },
      slugOn: state.slugOn,
      plusOn: state.plusOn,
      couponCode: state.couponCode
    });

    window.SPStore.createCheckout(editToken, payload).then(function (ord) {
      loading.classList.remove('is-active');
      loading.setAttribute('aria-hidden', 'true');
      if (ord.already_paid) {
        location.href = '../../gifts/success/?editToken=' + encodeURIComponent(ord.edit_token);
        return;
      }

      var rzp = new window.Razorpay({
        key: ord.key_id,
        amount: ord.amount_paise,
        currency: ord.currency || 'INR',
        name: 'SmoochPage',
        description: TITLE + ' — Interactive Flipbook',
        order_id: ord.order_id,
        prefill: ord.buyer,
        theme: { color: '#8B3A4A' },
        handler: function (resp) {
          loading.classList.add('is-active');
          loading.setAttribute('aria-hidden', 'false');
          // Asking again with the same receipt never charges twice.
          var confirmPayment = function (triesLeft) {
            return window.SPStore.verifyPayment(resp).catch(function (verr) {
              if (!triesLeft) throw verr;
              return new Promise(function (resolve) { setTimeout(resolve, 2000); }).then(function () { return confirmPayment(triesLeft - 1); });
            });
          };
          confirmPayment(2).then(function (paidOrder) {
            location.href = '../../gifts/success/?editToken=' + encodeURIComponent(paidOrder.editToken);
          }).catch(function (verr) {
            loading.classList.remove('is-active');
            loading.setAttribute('aria-hidden', 'true');
            showErr(err, (verr.message || 'We could not confirm your payment yet.') + ' Please don’t pay again. If it went through, we’ll email your book link to ' + buyerEmail + '.');
          });
        }
      });
      rzp.on('payment.failed', function (f) {
        showErr(err, (f && f.error && f.error.description) ? f.error.description : 'Payment was not completed.');
      });
      rzp.open();
    }).catch(function (cerr) {
      loading.classList.remove('is-active');
      loading.setAttribute('aria-hidden', 'true');
      showErr(err, cerr.message || 'Could not start payment. Please try again.');
    });
  });

  ensureDraft();
})();

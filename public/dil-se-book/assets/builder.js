/* Shared studio + receipt checkout logic for /magazine/vol-1/ and /magazine/vol-2/ */
(function () {
  'use strict';

  var cfg = window.__SP_BOOK__;
  if (!cfg) return;

  var SLUG = cfg.slug;
  var TITLE = cfg.title;
  var BILL_NO = cfg.billNo;
  var BASE_PRICE = 249;
  var COMPARE_AT = 399;
  var MAX_PHOTOS = cfg.maxPhotos;
  var ADDON_AUDIO = 49;
  var ADDON_SONG = 99;
  var ADDON_REVEAL = 9;
  var ADDON_NOTIFY = 19;
  var ADDON_SLUG = 49;
  var ADDON_PLUS = 99;

  var params = new URLSearchParams(location.search);
  var editToken = params.get('editToken') || '';
  var existingOrder = editToken ? window.SPStore.getOrder(editToken) : null;
  var initial = existingOrder || window.SPStore.getDraft(SLUG) || {};

  var state = {
    to: initial.to || '',
    from: initial.from || '',
    texts: Object.assign({}, initial.texts || {}),
    pos: Object.assign({}, initial.pos || {}),
    photos: Object.assign({}, initial.photos || {}),
    songAdded: !!(initial.songDataUrl),
    songName: initial.songName || '',
    songDataUrl: initial.songDataUrl || '',
    madeSong: initial.madeSong || null,
    revealOn: !!(initial.reveal && initial.reveal.on),
    revealDate: (initial.reveal && initial.reveal.date) || '',
    revealTime: (initial.reveal && initial.reveal.time) || '00:00',
    notifyOn: !!(initial.notify && initial.notify.on),
    notifyPhone: (initial.notify && initial.notify.phone) || '',
    notifyEmail: (initial.notify && initial.notify.email) || '',
    notifyWhen: (initial.notify && initial.notify.when) || 'now',
    lockOn: !!(initial.lock && initial.lock.on),
    lockCode: (initial.lock && initial.lock.code) || '',
    lockHint: (initial.lock && initial.lock.hint) || '',
    slugOn: !!(initial.customSlug),
    customSlug: initial.customSlug || '',
    plusOn: false,
    couponCode: '',
    couponDiscount: 0
  };

  function $(id) { return document.getElementById(id); }
  function inr(n) { return window.SPStore.formatINR(n); }
  function showErr(el, msg) { if (!el) return; el.textContent = msg || ''; el.hidden = !msg; }
  function sanitizeSlug(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28);
  }

  /* ---------- Edit-after-pay banner ---------- */
  if (existingOrder) {
    var banner = $('editOrderBanner');
    if (banner) {
      banner.hidden = false;
      var viewLink = $('editOrderViewLink');
      if (viewLink) viewLink.href = '../../g/?token=' + encodeURIComponent(editToken);
      var sucLink = $('editOrderSuccessLink');
      if (sucLink) sucLink.href = '../../gifts/success/?token=' + encodeURIComponent(editToken);
    }
    var dockBtn = document.querySelector('.dsb-dock-go');
    if (dockBtn) dockBtn.innerHTML = 'Save &amp; view link <i class="bi bi-check2"></i>';
    var footBtn = document.querySelector('.dsb-stage-foot .dsb-btn--mari');
    if (footBtn) footBtn.innerHTML = '<i class="bi bi-check2"></i> Save updates';
  }

  /* ---------- Frame & postMessage bridge ---------- */
  var frame = $('studioFrame');
  var frameSrc = '../../books/' + cfg.bookFile + '?mode=studio' + (editToken ? '&editToken=' + encodeURIComponent(editToken) : '');
  frame.src = frameSrc;

  var savedEl = $('dsbSaved');
  var dockSavedEl = $('dsbDockSaved');
  var saveTimer = null;

  function setSavedText(t) {
    if (savedEl) savedEl.textContent = t;
    if (dockSavedEl) dockSavedEl.textContent = t;
  }

  function persistState() {
    var payload = {
      slug: SLUG,
      vol: cfg.vol,
      title: TITLE,
      bookFile: cfg.bookFile,
      to: state.to,
      from: state.from,
      texts: state.texts,
      pos: state.pos,
      photos: state.photos,
      songName: state.songName,
      songDataUrl: state.songDataUrl,
      madeSong: state.madeSong
    };
    if (existingOrder) {
      existingOrder = Object.assign({}, existingOrder, payload);
      window.SPStore.saveOrder(existingOrder);
      setSavedText('Saved to live link');
    } else {
      window.SPStore.saveDraft(SLUG, payload);
      setSavedText('All changes saved');
    }
  }

  function scheduleSave() {
    setSavedText('Saving…');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistState, 500);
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
          ks: { photos: state.photos },
          song_url: state.songDataUrl || '../assets/theme.m4a'
        }
      }, location.origin);
    } catch (e) {}
  }

  /* Same-origin upload host called directly by books/vol-N.html */
  window.__DSB_HOST__ = {
    upload: function (slot, file) {
      return window.SPStore.compressImage(file, 860, 0.78).then(function (dataUrl) {
        state.photos[slot] = dataUrl;
        paintCount();
        scheduleSave();
        return { url: dataUrl };
      });
    },
    remove: function (slot) {
      delete state.photos[slot];
      delete state.pos[slot];
      paintCount();
      scheduleSave();
    }
  };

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
  var toIn = $('giftTo'), fromIn = $('giftFrom');
  if (toIn) {
    toIn.value = state.to;
    toIn.addEventListener('input', function () {
      state.to = toIn.value.trim().slice(0, 24);
      showErr($('customizeError'), '');
      pushLive();
      scheduleSave();
      syncSlugSuggestion();
    });
  }
  if (fromIn) {
    fromIn.value = state.from;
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

  /* ---------- Music upload add-on (+₹49) ---------- */
  var songBox = $('giftSongOwn'), songIn = $('giftSongOwnInput'), songClear = $('giftSongOwnClear');
  function paintSongUi() {
    if (!songBox) return;
    songBox.classList.toggle('is-on', state.songAdded);
    $('giftSongOwnTitle').textContent = state.songAdded ? (state.songName || 'Custom audio added') : 'Use your own audio';
    $('giftSongOwnSub').textContent = state.songAdded ? 'Added (+₹49) · replaces default track' : 'Add-on +₹49 · audio or MP4 · up to 25 MB';
    if (songClear) songClear.hidden = !state.songAdded;
  }
  if (songIn) {
    songIn.addEventListener('change', function () {
      var f = songIn.files && songIn.files[0];
      if (!f) return;
      if (f.size > 25 * 1024 * 1024) { showErr($('giftSongOwnError'), 'Please pick a file under 25 MB.'); return; }
      showErr($('giftSongOwnError'), '');
      state.songAdded = true;
      state.songName = f.name;
      // Store as object URL for immediate playback; if small (<1.5MB) store data URL for persistence across pages
      if (f.size < 1.5 * 1024 * 1024) {
        var r = new FileReader();
        r.onload = function () { state.songDataUrl = r.result; pushLive(); scheduleSave(); };
        r.readAsDataURL(f);
      } else {
        state.songDataUrl = URL.createObjectURL(f);
        pushLive();
        scheduleSave();
      }
      paintSongUi();
      paintTotals();
    });
  }
  if (songClear) {
    songClear.addEventListener('click', function () {
      state.songAdded = false;
      state.songName = '';
      state.songDataUrl = '';
      if (songIn) songIn.value = '';
      paintSongUi();
      pushLive();
      scheduleSave();
      paintTotals();
    });
  }

  /* ---------- Custom song written add-on (+₹99) ---------- */
  var madeBox = $('giftSongMade'), madeModal = $('madeSongModal'), madeClear = $('giftSongMadeClear');
  function paintMadeUi() {
    if (!madeBox) return;
    var on = !!state.madeSong;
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
    scheduleSave();
    paintTotals();
  });
  if (madeClear) {
    madeClear.addEventListener('click', function () {
      state.madeSong = null;
      paintMadeUi();
      scheduleSave();
      paintTotals();
    });
  }

  /* ---------- Checkout Modal (#stepBuy) ---------- */
  var payModal = $('stepBuy');

  function openPay() {
    if (existingOrder) {
      persistState();
      location.href = '../../gifts/success/?token=' + encodeURIComponent(editToken);
      return;
    }
    paintCount();
    syncSlugSuggestion();
    paintTotals();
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

  /* Default reveal dates */
  function isoDateOffset(days) {
    var d = new Date(Date.now() + days * 86400000);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  var revDate = $('revealDate'), revTime = $('revealTime');
  if (revDate) { revDate.min = isoDateOffset(0); revDate.value = state.revealDate || isoDateOffset(1); }
  if (revTime) revTime.value = state.revealTime || '00:00';

  function bindAddonToggle(checkId, boxId, bodyId, key) {
    var chk = $(checkId), wrap = $(boxId), bdy = $(bodyId);
    if (!chk) return;
    chk.addEventListener('change', function () {
      state[key] = chk.checked;
      if (wrap) wrap.classList.toggle('is-on', chk.checked);
      if (bdy) bdy.hidden = !chk.checked;
      if (key === 'slugOn') syncSlugCheck();
      paintTotals();
    });
  }
  bindAddonToggle('giftRevealOn', 'addonReveal', 'bodyReveal', 'revealOn');
  bindAddonToggle('giftNotifyOn', 'addonNotify', 'bodyNotify', 'notifyOn');
  bindAddonToggle('giftLockOn', 'addonLock', 'bodyLock', 'lockOn');
  bindAddonToggle('giftSlugOn', 'addonSlug', 'bodySlug', 'slugOn');

  if ($('quickTonight')) $('quickTonight').addEventListener('click', function () { revDate.value = isoDateOffset(0); revTime.value = '23:59'; });
  if ($('quickTomorrow')) $('quickTomorrow').addEventListener('click', function () { revDate.value = isoDateOffset(1); revTime.value = '00:00'; });

  /* Slug availability mock */
  var slugInput = $('giftSlug'), slugStatus = $('slugStatus');
  function syncSlugSuggestion() {
    if (slugInput && !slugInput.value && state.to) {
      slugInput.value = sanitizeSlug(state.to);
    }
  }
  function syncSlugCheck() {
    if (!slugInput || !slugStatus) return;
    var s = sanitizeSlug(slugInput.value);
    if (!s) {
      slugStatus.textContent = 'Type a name for your custom link';
      slugStatus.classList.add('is-bad');
      return;
    }
    state.customSlug = s;
    slugStatus.textContent = '✓ ' + s + '.smoochpage.local is free (demo)';
    slugStatus.classList.remove('is-bad');
  }
  if (slugInput) slugInput.addEventListener('input', syncSlugCheck);

  /* Plus upsell */
  var plusChk = $('giftPlusOn');
  if (plusChk) {
    plusChk.addEventListener('change', function () {
      state.plusOn = plusChk.checked;
      paintTotals();
    });
  }

  /* Coupon code */
  var couponInput = $('couponInput'), couponNote = $('couponNote');
  $('couponApply').addEventListener('click', function () {
    var code = (couponInput.value || '').trim().toUpperCase();
    state.couponCode = code;
    if (!code) {
      state.couponDiscount = 0;
      couponNote.textContent = '';
      paintTotals();
      return;
    }
    if (code === 'LOVE50') {
      state.couponDiscount = 50;
      couponNote.classList.remove('is-bad');
      couponNote.textContent = '✓ LOVE50 applied — ₹50 off!';
    } else if (code === 'FREEGIFT') {
      state.couponDiscount = 9999;
      couponNote.classList.remove('is-bad');
      couponNote.textContent = '✓ FREEGIFT applied — 100% off demo order!';
    } else {
      state.couponDiscount = 0;
      couponNote.classList.add('is-bad');
      couponNote.textContent = 'Try LOVE50 (₹50 off) or FREEGIFT (demo free).';
    }
    paintTotals();
  });

  function calcTotal() {
    var gift = BASE_PRICE
      + (state.songAdded ? ADDON_AUDIO : 0)
      + (state.madeSong ? ADDON_SONG : 0)
      + (state.revealOn ? ADDON_REVEAL : 0)
      + (state.notifyOn ? ADDON_NOTIFY : 0)
      + (state.slugOn ? ADDON_SLUG : 0);
    var plusDisc = state.plusOn ? Math.min(100, Math.round(gift * 0.5)) : 0;
    var afterPlus = Math.max(0, gift - plusDisc);
    var couponDisc = state.couponDiscount >= 9999 ? afterPlus : Math.min(afterPlus, state.couponDiscount);
    var giftFinal = Math.max(0, afterPlus - couponDisc);
    var grand = giftFinal + (state.plusOn ? ADDON_PLUS : 0);
    return { gift: gift, plusDisc: plusDisc, couponDisc: couponDisc, giftFinal: giftFinal, grand: grand };
  }

  function paintTotals() {
    var t = calcTotal();
    var lines = [];
    lines.push('<div class="dsb-bill-row"><span>' + TITLE + ' · 14 pages</span><span>' + inr(BASE_PRICE) + '</span></div>');
    if (state.songAdded) lines.push('<div class="dsb-bill-row"><span>Custom audio upload</span><span>+' + inr(ADDON_AUDIO) + '</span></div>');
    if (state.madeSong) lines.push('<div class="dsb-bill-row"><span>Song written for them</span><span>+' + inr(ADDON_SONG) + '</span></div>');
    if (state.revealOn) lines.push('<div class="dsb-bill-row"><span>Scheduled reveal</span><span>+' + inr(ADDON_REVEAL) + '</span></div>');
    if (state.notifyOn) lines.push('<div class="dsb-bill-row"><span>Auto-send to them</span><span>+' + inr(ADDON_NOTIFY) + '</span></div>');
    if (state.slugOn) lines.push('<div class="dsb-bill-row"><span>Custom name link</span><span>+' + inr(ADDON_SLUG) + '</span></div>');
    lines.push('<div class="dsb-bill-row"><span>Unlimited hugs</span><span>FREE</span></div>');
    lines.push('<div class="dsb-bill-row"><span>Private link + QR code</span><span>FREE</span></div>');
    if (t.plusDisc > 0) lines.push('<div class="dsb-bill-row" style="color:#217a45"><span>Plus 50% off (max ₹100)</span><span>−' + inr(t.plusDisc) + '</span></div>');
    if (t.plusDisc > 0) lines.push('<div class="dsb-bill-row"><span>smoochpage Plus (1 yr)</span><span>+' + inr(ADDON_PLUS) + '</span></div>');
    if (t.couponDisc > 0) lines.push('<div class="dsb-bill-row" style="color:#217a45"><span>Coupon ' + state.couponCode + '</span><span>−' + inr(t.couponDisc) + '</span></div>');

    $('billLines').innerHTML = lines.join('');
    $('billTotal').textContent = inr(t.grand);
    $('buyBtnLabel').textContent = t.grand === 0 ? 'Unlock Demo Order (Free)' : ('Complete Demo Order · ' + inr(t.grand));
    $('dsbDockPrice').innerHTML = '<del class="gift-price-was">₹' + COMPARE_AT + '</del> <span class="gift-price-now">' + inr(t.grand) + '</span>';
    var pt = $('buyPriceTitle');
    if (pt) pt.innerHTML = 'Unlock share link — <del class="gift-price-was">₹' + COMPARE_AT + '</del> <span class="gift-price-now">' + inr(t.grand) + '</span>';
    var plusSave = $('plusSaveNote');
    if (plusSave) plusSave.textContent = t.plusDisc > 0 ? ('Saving ' + inr(t.plusDisc) + ' on this gift today') : '50% off every gift (up to ₹100 off)';
  }

  /* ---------- Complete Demo Order ---------- */
  $('buyBtn').addEventListener('click', function () {
    var err = $('buyError');
    var buyerName = $('buyerName').value.trim();
    var buyerEmail = $('buyerEmail').value.trim();
    var buyerPhone = $('buyerPhone').value.trim().replace(/\D/g, '');
    if (!state.to) {
      closePay();
      showErr($('customizeError'), 'Please write their name here first.');
      if (toIn) toIn.focus();
      return;
    }
    if (!state.from) {
      closePay();
      showErr($('customizeError'), 'Please write your name here first.');
      if (fromIn) fromIn.focus();
      return;
    }
    if (!buyerName) { showErr(err, 'Please enter your full name.'); return; }
    if (!buyerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail)) { showErr(err, 'Please enter a valid email.'); return; }
    if (buyerPhone.length < 10) { showErr(err, 'Please enter a valid 10-digit WhatsApp number.'); return; }
    if (state.slugOn && !sanitizeSlug(slugInput.value)) { showErr(err, 'Please enter a valid custom name link.'); return; }
    if ((state.lockOn || state.slugOn) && !$('lockCode').value.trim()) {
      // Only require passcode if secret lock is toggled on
      if (state.lockOn) { showErr(err, 'Please set a secret code for your lock.'); return; }
    }
    showErr(err, '');

    var loading = $('giftLoading');
    loading.classList.add('is-active');
    loading.setAttribute('aria-hidden', 'false');

    var t = calcTotal();
    var token = window.SPStore.makeToken(10);
    var order = {
      token: token,
      orderId: 'SP-' + BILL_NO + '-' + Math.floor(100000 + Math.random() * 900000),
      slug: SLUG,
      vol: cfg.vol,
      title: TITLE,
      bookFile: cfg.bookFile,
      billNo: BILL_NO,
      to: state.to,
      from: state.from,
      texts: state.texts,
      pos: state.pos,
      photos: state.photos,
      songName: state.songName,
      songDataUrl: state.songDataUrl,
      madeSong: state.madeSong,
      buyer: { name: buyerName, email: buyerEmail, phone: buyerPhone },
      reveal: {
        on: state.revealOn,
        date: revDate ? revDate.value : '',
        time: revTime ? revTime.value : '00:00'
      },
      notify: {
        on: state.notifyOn,
        phone: $('notifyPhone') ? $('notifyPhone').value.trim() : '',
        email: $('notifyEmail') ? $('notifyEmail').value.trim() : '',
        when: (document.querySelector('input[name="notifyWhen"]:checked') || {}).value || 'now'
      },
      lock: {
        on: state.lockOn,
        code: $('lockCode') ? $('lockCode').value.trim() : '',
        hint: $('lockHint') ? $('lockHint').value.trim() : ''
      },
      customSlug: state.slugOn ? sanitizeSlug(slugInput.value) : '',
      pricing: t,
      createdAt: new Date().toISOString()
    };

    setTimeout(function () {
      window.SPStore.saveOrder(order);
      window.SPStore.clearDraft(SLUG);
      location.href = '../../gifts/success/?token=' + encodeURIComponent(token);
    }, 850);
  });

  paintCount();
  paintSongUi();
  paintMadeUi();
  paintTotals();
})();

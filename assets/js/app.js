(function () {
  var C = window.WWA_CONFIG, API = window.WWA_API;
  var SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'];
  var PK = {
    single: { name: 'Individu', total: 'RM40', note: '(1 orang)', label: 'Individu · 1 orang · RM40' },
    group_normal: { name: 'Kumpulan 5 · Biasa', total: 'RM190', note: '(5 × RM38)', label: 'Kumpulan biasa · 5 orang · RM190' },
    group: { name: 'Pra-daftar · Kumpulan 5', total: 'RM175', note: '(5 × RM35)', label: 'Pra-daftar kumpulan · 5 orang · RM175' }
  };
  var state = { pkg: 'single', size: 'M', reg: null, form: null, groupOpen: true };
  function isGroup(p) { return p === 'group' || p === 'group_normal'; }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---- config text ----
  $$('[data-cfg]').forEach(function (el) { el.textContent = C[el.getAttribute('data-cfg')] || ''; });
  $$('#waLink, .waLink2').forEach(function (a) { a.href = 'https://wa.me/' + C.CONTACT_WA; });
  $('#qrImg').src = C.QR_IMAGE;
  if (API.demo) {
    var b = document.createElement('div');
    b.textContent = 'MOD DEMO: data hanya disimpan dalam pelayar ini. Masukkan kunci Supabase dalam assets/js/config.js untuk guna sebenar.';
    b.style.cssText = 'background:#FFC20E;color:#1A2766;font:700 13px Archivo,sans-serif;padding:8px 16px;text-align:center';
    document.body.insertBefore(b, document.body.firstChild);
  }

  // ---- 3D ----
  function mount3d(id, kind, urls, phase) {
    var c = document.getElementById(id);
    if (!c || !window.Hero3D) return;
    try { window.Hero3D.mount(c, kind, urls, { phase: phase || 0, margin: kind === 'medal' ? 1.0 : 1.02 }); } catch (e) { console.warn(e); }
  }
  mount3d('shirt3d', 'shirt', { mesh: 'assets/3d/shirt4_mesh.json', front: 'assets/3d/shirt_atlas.jpg' });
  mount3d('medal3d', 'medal', { shape: 'assets/3d/medal_shape.json', front: 'assets/3d/medal_front.jpg', orm: 'assets/3d/medal_orm.png', bump: 'assets/3d/medal_bump.png', back: 'assets/3d/medal_back.jpg', backBump: 'assets/3d/medal_back_bump.png' }, 1.2);

  // ---- counters ----
  function days() {
    var d = Math.ceil((new Date(C.EVENT_DATE_ISO) - new Date()) / 86400000);
    $('#daysLeft').textContent = d > 0 ? d + ' hari' : (d === 0 ? 'Hari ini!' : 'Selesai');
  }
  days();
  function stats() {
    API.stats().then(function (s) {
      $('#slotsTaken').textContent = s.taken; $('#slotsCap').textContent = s.capacity;
      state.groupOpen = s.group_open;
      var g = $('.pkg[data-pkg="group"]'), gn = $('.pkg[data-pkg="group_normal"]');
      // while early bird is open, only show the pre-reg group price; once it closes, show the normal group price instead
      g.hidden = !s.group_open; gn.hidden = !!s.group_open;
      if (s.group_open && state.pkg === 'group_normal') pick('group');
      if (!s.group_open && state.pkg === 'group') pick('single');
      if (s.taken >= s.capacity) { $('#submitBtn').disabled = true; $('#submitBtn').textContent = 'Slot penuh'; }
    }).catch(function () { $('#slotsTaken').textContent = '–'; });
  }
  stats(); setInterval(stats, 60000);

  // ---- packages & members ----
  var mWrap = $('#members');
  for (var i = 2; i <= 5; i++) {
    var row = document.createElement('div'); row.className = 'member';
    row.innerHTML = '<b>' + i + '</b>' +
      '<input class="mname" placeholder="Nama penuh" aria-label="Nama ahli ' + i + '">' +
      '<input class="mic" placeholder="No. IC / pasport" aria-label="No. IC ahli ' + i + '">' +
      '<select class="msize" aria-label="Saiz baju ahli ' + i + '">' + SIZES.map(function (s) { return '<option' + (s === 'M' ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>';
    mWrap.appendChild(row);
  }
  function pick(pkg) {
    state.pkg = pkg;
    $$('.pkg').forEach(function (b) { var on = b.getAttribute('data-pkg') === pkg; b.setAttribute('aria-pressed', on); if (!b.disabled) b.querySelector('.cta').textContent = on ? 'Dipilih' : 'Pilih pakej ini'; });
    $('#pkgName').textContent = PK[pkg].name;
    $('#total').textContent = PK[pkg].total; $('#totalBtn').textContent = PK[pkg].total; $('#totalNote').textContent = PK[pkg].note;
    mWrap.hidden = !isGroup(pkg);
  }
  $$('.pkg').forEach(function (b) { b.addEventListener('click', function () { pick(b.getAttribute('data-pkg')); }); });
  var sz = $('#sizes');
  SIZES.forEach(function (s) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = s; b.setAttribute('aria-pressed', s === state.size);
    b.addEventListener('click', function () { state.size = s; $$('button', sz).forEach(function (x) { x.setAttribute('aria-pressed', x.textContent === s); }); });
    sz.appendChild(b);
  });

  // ---- overlays ----
  function show(id) { $$('.overlay').forEach(function (o) { o.hidden = o.id !== id; }); document.body.style.overflow = id ? 'hidden' : ''; var o = id && $('#' + id); if (o) { var f = o.querySelector('.close'); if (f) f.focus(); } }
  $$('[data-close]').forEach(function (b) { b.addEventListener('click', function () { show(null); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') show(null); });

  // resume an unfinished registration (e.g. after closing the tab)
  try { var saved = JSON.parse(localStorage.getItem('wwa_pending_reg')); if (saved && saved.ref) state.reg = saved; } catch (e) {}

  // ---- submit form → create registration → payment step ----
  $('#regForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, err = $('#formError'); err.textContent = '';
    var people = [{ name: f.fullname.value.trim(), ic: f.ic.value.trim(), size: state.size }];
    if (isGroup(state.pkg)) $$('.member', mWrap).forEach(function (r) { people.push({ name: $('.mname', r).value.trim(), ic: $('.mic', r).value.trim(), size: $('.msize', r).value }); });
    var missing = people.some(function (p) { return !p.name || !p.ic; });
    if (missing) { err.textContent = 'Sila isi nama dan no. IC/pasport untuk ' + (isGroup(state.pkg) ? 'kelima-lima peserta.' : 'peserta.'); return; }
    if (!f.phone.value.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.value.trim())) { err.textContent = 'Sila semak no. telefon dan e-mel.'; return; }
    if (!f.health.checked || !f.pdpa.checked) { err.textContent = 'Sila tandakan kedua-dua akuan sebelum meneruskan.'; return; }
    var btn = $('#submitBtn'); btn.disabled = true;
    API.register(state.pkg, f.phone.value.trim(), f.email.value.trim(), people, true, true).then(function (r) {
      state.reg = { ref: r.ref, token: r.token, amount: 'RM' + r.amount, pkg: state.pkg, name: people[0].name, email: f.email.value.trim(), sizes: people.map(function (p) { return p.size; }) };
      try { localStorage.setItem('wwa_pending_reg', JSON.stringify(state.reg)); } catch (x) {}
      openPay();
    }).catch(function (x) { err.textContent = API.friendly(x); }).then(function () { btn.disabled = false; });
  });

  function openPay() {
    var r = state.reg;
    $('#payAmount').textContent = r.amount; $$('.payAmt').forEach(function (e) { e.textContent = r.amount; });
    $('#payRef').textContent = r.ref; $$('.payRefTxt').forEach(function (e) { e.textContent = r.ref; });
    $('#payPkg').textContent = PK[r.pkg].label; $('#payError').textContent = ''; $('#receipt').value = '';
    show('payOverlay');
  }
  $('#copyRef').addEventListener('click', function () {
    var t = state.reg.ref, b = this;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = 'Disalin'; setTimeout(function () { b.textContent = 'Salin'; }, 1500); }).catch(function () {});
  });
  $('#sendReceipt').addEventListener('click', function () {
    var file = $('#receipt').files[0], err = $('#payError'), btn = this;
    err.textContent = '';
    if (!file) { err.textContent = 'Sila pilih gambar atau PDF resit.'; return; }
    if (file.size > 5 * 1024 * 1024) { err.textContent = 'Fail terlalu besar (maksimum 5 MB). Cuba tangkapan skrin.'; return; }
    btn.disabled = true; btn.textContent = 'Menghantar…';
    API.uploadReceipt(state.reg.ref, state.reg.token, file).then(function () {
      API.notify({ type: 'received', ref: state.reg.ref, token: state.reg.token });
      try { localStorage.removeItem('wwa_pending_reg'); } catch (x) {}
      openDone(); $('#regForm').reset(); pick(state.pkg); stats();
    }).catch(function (x) { err.textContent = API.friendly(x); })
      .then(function () { btn.disabled = false; btn.textContent = 'Hantar resit & selesai'; });
  });

  function openDone() {
    var r = state.reg;
    $('#storyName').textContent = r.name; $('#dName').textContent = r.name; $('#dRef').textContent = r.ref;
    $('#dPkg').textContent = PK[r.pkg].label; $('#dSize').textContent = r.sizes.join(', '); $('#dEmail').textContent = r.email;
    $('#waShare').href = 'https://wa.me/?text=' + encodeURIComponent('Saya dah daftar ASPer Colour Run 2027! Sabtu, 3 April 2027 · 3 km. Jom join: ' + C.SITE_URL);
    show('doneOverlay');
  }
  $('#dlStory').addEventListener('click', function () { window.WWA_STORY.download(state.reg.name); });
  $('#addCal').addEventListener('click', function () {
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HiCOM ASPer22//Colour Run//MS', 'BEGIN:VEVENT', 'UID:wwa2027@kimbergz.github.io',
      'DTSTAMP:20261204T000000Z', 'DTSTART:20270402T230000Z', 'DTEND:20270403T030000Z', 'SUMMARY:ASPer Colour Run 2027',
      'DESCRIPTION:Ambil kit 7.00 pagi. Bawa IC dan no. pendaftaran ' + (state.reg ? state.reg.ref : '') + '.', 'LOCATION:' + C.VENUE, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'asper-colour-run-2027.ics'; a.click();
  });

  // came back with an unpaid registration → offer to continue
  if (state.reg && location.hash !== '#baru') {
    var bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:40;background:#1A2766;color:#fff;padding:14px 16px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;font:600 15px Archivo,sans-serif;box-shadow:6px 6px 0 #EC1C8C';
    bar.innerHTML = '<span>Pendaftaran ' + state.reg.ref + ' belum dimuat naik resit.</span><span style="display:flex;gap:10px"><button type="button" class="btn" style="background:#FFC20E;color:#1A2766;min-height:44px">Sambung bayar</button><button type="button" class="btn btn-ghost" style="min-height:44px">Abaikan</button></span>';
    var bs = bar.querySelectorAll('button');
    bs[0].onclick = function () { bar.remove(); openPay(); };
    bs[1].onclick = function () { bar.remove(); try { localStorage.removeItem('wwa_pending_reg'); } catch (x) {} state.reg = null; };
    document.body.appendChild(bar);
  }
})();

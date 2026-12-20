(function () {
  var API = window.WWA_API;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'];
  var STATUS = { pending: 'Menunggu', approved: 'Disahkan', rejected: 'Ditolak', awaiting_payment: 'Belum bayar' };
  var regs = [], qIndex = 0, log = [], filter = 'all', tab = 'queue';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function time(iso) { if (!iso) return ''; var d = new Date(iso); return d.toLocaleString('ms-MY', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); }
  function hm(iso) { return iso ? new Date(iso).toLocaleTimeString('ms-MY', { hour: 'numeric', minute: '2-digit' }) : ''; }
  function pkgName(r) { return r.package === 'group' ? 'Pra-daftar kumpulan · 5 orang' : (r.package === 'group_normal' ? 'Kumpulan biasa · 5 orang' : 'Individu · 1 orang'); }
  function view(id) { ['login', 'changePw', 'denied', 'app'].forEach(function (v) { $('#' + v).hidden = v !== id; }); }

  // ---------- auth ----------
  function start() {
    API.session().then(function (s) {
      if (!s) return view('login');
      if (!s.changed) return view('changePw');
      return API.isAdmin().then(function (ok) {
        if (!ok) return view('denied');
        $('#who').textContent = s.email; view('app'); load(); setInterval(function () { if (!document.activeElement || document.activeElement.tagName !== 'INPUT') load(true); }, 60000);
      });
    }).catch(function (e) { view('login'); $('#loginErr').textContent = API.friendly(e); });
  }
  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target; $('#loginErr').textContent = '';
    API.signIn(f.email.value, f.password.value).then(start).catch(function (x) {
      $('#loginErr').textContent = /invalid/i.test(x.message || '') ? 'E-mel atau kata laluan salah.' : API.friendly(x);
    });
  });
  $('#pwForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target, err = $('#pwErr'); err.textContent = '';
    if (f.pw1.value.length < 8) { err.textContent = 'Sekurang-kurangnya 8 aksara.'; return; }
    if (f.pw1.value !== f.pw2.value) { err.textContent = 'Kedua-dua kata laluan tidak sama.'; return; }
    if (f.pw1.value === 'Password1') { err.textContent = 'Pilih kata laluan yang berbeza daripada kata laluan sementara.'; return; }
    API.changePassword(f.pw1.value).then(start).catch(function (x) { err.textContent = API.friendly(x); });
  });
  $$('[data-logout]').forEach(function (b) { b.addEventListener('click', function () { API.signOut().then(function () { location.reload(); }); }); });

  // ---------- data ----------
  function load(quiet) {
    return API.listRegistrations().then(function (d) { regs = d; render(); }).catch(function (e) { if (!quiet) alertBox(API.friendly(e)); });
  }
  function alertBox(msg) { $('#totals').innerHTML = '<div class="error" style="padding:14px 0">' + esc(msg) + '</div>'; }
  function people(statuses) { return regs.filter(function (r) { return statuses.indexOf(r.status) >= 0; }).reduce(function (a, r) { return a.concat(r.participants.map(function (p) { p.reg = r; return p; })); }, []); }
  function queue() { return regs.filter(function (r) { return r.status === 'pending'; }).sort(function (a, b) { return new Date(a.receipt_at) - new Date(b.receipt_at); }); }

  function render() {
    var q = queue(), appr = people(['approved']), taken = people(['pending', 'approved']).length;
    var money = regs.filter(function (r) { return r.status === 'approved'; }).reduce(function (a, r) { return a + r.amount; }, 0);
    $('#qCount').textContent = q.length;
    $('#totals').innerHTML =
      '<div><b>' + taken + '</b> / 500 slot</div>' +
      '<div><b style="color:var(--amber)">' + q.length + '</b> resit menunggu semakan</div>' +
      '<div><b>' + appr.length + '</b> peserta disahkan</div>' +
      '<div><b>RM' + money.toLocaleString('en-MY') + '</b> disahkan</div>' + (API.demo ? '<div style="color:#4A5280;padding-top:18px">Mod demo</div>' : '');
    renderQueue(); renderAll(); renderSizes(); renderDay();
  }

  // ---------- tabs ----------
  function setTab(t) {
    tab = t;
    $$('.atabs button').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === t); });
    $$('[data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== t; });
    if (t === 'day') setTimeout(function () { $('#dSearch').focus(); }, 50);
  }
  $$('.atabs button').forEach(function (b) { b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); }); });
  setTab('queue');

  // ---------- receipt queue ----------
  var shownId = null;
  function renderQueue() {
    var q = queue();
    if (qIndex >= q.length) qIndex = 0;
    var r = q[qIndex];
    $('#qItem').hidden = !r; $('#qEmpty').hidden = !!r;
    $('#log').innerHTML = log.map(function (l) { return '<div class="row"><b style="width:90px">' + esc(l.ref) + '</b><span style="width:260px">' + esc(l.name) + '</span><span class="st ' + l.status + '">' + esc(l.text) + '</span></div>'; }).join('') || '<div style="color:#4A5280">Belum ada.</div>';
    if (!r) { shownId = null; return; }
    $('#qPos').textContent = qIndex + 1; $('#qTotal').textContent = q.length;
    $('#qRef').textContent = r.ref; $('#qRef2').textContent = r.ref; $('#qAmt').textContent = 'RM' + r.amount; $('#qName').textContent = r.contact_name;
    $('#qPkg').textContent = pkgName(r);
    $('#qPeople').textContent = r.participants.map(function (p) { return p.name + ' (' + p.size + ')'; }).join('\n');
    $('#qContact').textContent = r.phone + ' · ' + r.email;
    $('#qUploaded').textContent = 'Resit dimuat naik ' + time(r.receipt_at);
    $('#qErr').textContent = '';
    if (shownId === r.id) return;
    shownId = r.id;
    var box = $('#qReceipt'); box.textContent = 'Memuatkan resit…'; $('#qOpen').removeAttribute('href');
    API.receiptUrl(r).then(function (url) {
      if (shownId !== r.id) return;
      if (!url) { box.textContent = 'Resit tidak dapat dibuka.'; return; }
      $('#qOpen').href = url;
      var isPdf = /\.pdf($|\?)/i.test(r.receipt_path || '') || /^data:application\/pdf/.test(url);
      box.innerHTML = isPdf ? '<iframe title="Resit PDF"></iframe>' : '<img alt="Resit bayaran ' + esc(r.ref) + '">';
      box.firstChild.src = url;
    });
  }
  function decide(decision) {
    var r = queue()[qIndex]; if (!r) return;
    var reason = null;
    if (decision === 'rejected') {
      reason = window.prompt('Sebab ditolak (akan dihantar kepada peserta):', 'Jumlah atau rujukan tidak sepadan dengan penyata bank');
      if (reason === null) return;
      reason = reason.trim() || 'Jumlah atau rujukan tidak sepadan dengan penyata bank';
    }
    $('#qApprove').disabled = $('#qReject').disabled = true;
    API.review(r.id, decision, reason).then(function () {
      API.notify({ type: 'decision', id: r.id });
      r.status = decision;
      log.unshift({ ref: r.ref, name: r.contact_name, status: decision, text: decision === 'approved' ? 'Disahkan' : 'Ditolak: ' + reason });
      log = log.slice(0, 8); render();
    }).catch(function (e) { $('#qErr').textContent = API.friendly(e); })
      .then(function () { $('#qApprove').disabled = $('#qReject').disabled = false; });
  }
  $('#qApprove').addEventListener('click', function () { decide('approved'); });
  $('#qReject').addEventListener('click', function () { decide('rejected'); });
  $('#qSkip').addEventListener('click', function () { qIndex += 1; renderQueue(); });

  // ---------- all registrations ----------
  $$('#filters button').forEach(function (b) { b.addEventListener('click', function () { filter = b.getAttribute('data-f'); $$('#filters button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); renderAll(); }); });
  $('#search').addEventListener('input', renderAll);
  function matches(r, q) {
    if (!q) return true; q = q.toLowerCase();
    return r.ref.toLowerCase().indexOf(q) >= 0 || r.phone.indexOf(q) >= 0 || r.email.toLowerCase().indexOf(q) >= 0 ||
      r.participants.some(function (p) { return p.name.toLowerCase().indexOf(q) >= 0 || p.ic.replace(/\D/g, '').indexOf(q.replace(/\D/g, '') || '#') >= 0; });
  }
  function renderAll() {
    var q = $('#search').value.trim();
    var list = regs.filter(function (r) { return (filter === 'all' || r.status === filter) && matches(r, q); });
    $('#rows').innerHTML = list.map(function (r) {
      return '<tr><td><b>' + esc(r.ref) + '</b><br><span style="font-size:12px;color:#4A5280">' + esc(time(r.created_at)) + '</span></td><td>' + esc(r.contact_name) + '<br><span style="font-size:12px;color:#4A5280">' + esc(r.email) + '</span></td>' +
        '<td>' + (r.package === 'group' ? 'Pra-daftar 5' : (r.package === 'group_normal' ? 'Kumpulan 5' : 'Individu')) + '</td><td>' + r.participants.map(function (p) { return esc(p.name) + ' (' + esc(p.size) + ')'; }).join('<br>') + '</td>' +
        '<td>RM' + r.amount + '</td><td>' + esc(r.phone) + '</td><td class="st ' + r.status + '">' + STATUS[r.status] + (r.reject_reason ? '<br><span style="font-weight:400;font-size:12px">' + esc(r.reject_reason) + '</span>' : '') + '</td>' +
        '<td>' + (r.receipt_path ? '<button type="button" class="linkbtn dark" data-receipt="' + esc(r.id) + '">Resit</button>' : '') + '</td></tr>';
    }).join('') || '<tr><td colspan="8">Tiada rekod.</td></tr>';
    $$('[data-receipt]').forEach(function (b) {
      b.addEventListener('click', function () {
        var r = regs.find(function (x) { return String(x.id) === b.getAttribute('data-receipt'); });
        var w = window.open('', '_blank');
        API.receiptUrl(r).then(function (u) { if (u && w) w.location = u; else if (w) w.close(); });
      });
    });
  }
  $('#csv').addEventListener('click', function () {
    var rows = [['rujukan', 'status', 'pakej', 'jumlah_rm', 'kedudukan', 'nama', 'ic', 'saiz', 'telefon', 'emel', 'didaftar', 'resit', 'disemak_oleh', 'kit_diambil']];
    regs.forEach(function (r) { r.participants.forEach(function (p) { rows.push([r.ref, STATUS[r.status], r.package === 'group' ? 'pra-daftar kumpulan' : (r.package === 'group_normal' ? 'kumpulan biasa' : 'individu'), r.amount, p.position, p.name, p.ic, p.size, r.phone, r.email, r.created_at, r.receipt_at || '', r.reviewed_by || '', p.collected_at || '']); }); });
    var csv = rows.map(function (row) { return row.map(function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'colourrun-pendaftaran-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
  });

  // ---------- sizes ----------
  function renderSizes() {
    var a = people(['approved']), p = people(['pending']);
    $('#sizeRows').innerHTML = SIZES.map(function (s) {
      var x = a.filter(function (q) { return q.size === s; }).length, y = p.filter(function (q) { return q.size === s; }).length;
      return '<tr><td><b>' + s + '</b></td><td>' + x + '</td><td>' + y + '</td><td><b>' + (x + y) + '</b></td></tr>';
    }).join('') + '<tr><td><b>Jumlah</b></td><td>' + a.length + '</td><td>' + p.length + '</td><td><b>' + (a.length + p.length) + '</b></td></tr>';
  }

  // ---------- race day ----------
  $('#dSearch').addEventListener('input', renderDay);
  function renderDay() {
    var all = people(['approved']), got = all.filter(function (p) { return p.collected_at; });
    $('#dCollected').textContent = got.length; $('#dTotal').textContent = all.length; $('#dLeft').textContent = all.length - got.length;
    $('#dBar').style.width = (all.length ? Math.round(got.length / all.length * 100) : 0) + '%';
    $('#dSizes').innerHTML = SIZES.map(function (s) { return '<div>' + s + ' <b>' + all.filter(function (p) { return p.size === s && !p.collected_at; }).length + '</b></div>'; }).join('');
    $('#dRecent').innerHTML = got.sort(function (a, b) { return new Date(b.collected_at) - new Date(a.collected_at); }).slice(0, 8)
      .map(function (p) { return '<div class="recent"><span>' + esc(p.name) + '</span><span style="color:#4A5280">' + esc(hm(p.collected_at)) + '</span></div>'; }).join('') || '<div style="padding:8px 0;color:#4A5280">Belum ada.</div>';
    var q = $('#dSearch').value.trim();
    if (q.length < 2) { $('#dResults').innerHTML = '<p style="color:#4A5280">Taip sekurang-kurangnya 2 huruf.</p>'; return; }
    var list = regs.filter(function (r) { return r.status !== 'awaiting_payment' && matches(r, q); }).slice(0, 12);
    $('#dResults').innerHTML = list.map(function (r) {
      var warn = r.status !== 'approved' ? '<div class="error" style="padding:8px 16px">' + (r.status === 'pending' ? 'Bayaran belum disahkan. Hantar ke meja AJK pembayaran.' : 'Bayaran ditolak. Hantar ke meja AJK pembayaran.') + '</div>' : '';
      return '<div class="rcard"><div class="rcard-h"><b>' + esc(r.ref) + '</b><span style="font-size:14px;font-weight:700">' + pkgName(r) + '</span></div>' + warn +
        r.participants.map(function (p) {
          var btn = r.status === 'approved' ? '<button type="button" class="pick' + (p.collected_at ? ' done' : '') + '" data-pid="' + p.id + '" data-on="' + (p.collected_at ? '0' : '1') + '">' + (p.collected_at ? 'Diambil ' + esc(hm(p.collected_at)) : 'Kit diambil') + '</button>' : '';
          return '<div class="prow"><div><b>' + esc(p.name) + '</b><br><span style="font-size:13px">Saiz <b>' + esc(p.size) + '</b> · IC ' + esc(p.ic) + '</span></div>' + btn + '</div>';
        }).join('') + '</div>';
    }).join('') || '<p>Tiada padanan. Semak ejaan, atau hantar peserta ke meja AJK pembayaran.</p>';
    $$('[data-pid]').forEach(function (b) {
      b.addEventListener('click', function () {
        var pid = Number(b.getAttribute('data-pid')), on = b.getAttribute('data-on') === '1';
        if (!on && !window.confirm('Batalkan rekod kit diambil?')) return;
        b.disabled = true;
        API.setCollected(pid, on).then(function () { return load(true); });
      });
    });
  }

  start();
})();

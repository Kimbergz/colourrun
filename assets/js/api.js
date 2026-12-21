// Talks to Supabase, or to a local "demo" store when no Supabase keys are set in config.js.
(function () {
  var C = window.WWA_CONFIG;
  var DEMO = !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY;
  var sb = DEMO ? null : window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);

  var MESSAGES = {
    PAKEJ_TIDAK_SAH: 'Pakej tidak sah.',
    PRA_DAFTAR_DITUTUP: 'Pra-daftar kumpulan sudah ditutup. Sila pilih Kumpulan 5 · Biasa atau Individu.',
    KUMPULAN_BIASA_BELUM_DIBUKA: 'Pendaftaran kumpulan biasa belum dibuka. Sila pilih pra-daftar kumpulan.',
    BILANGAN_PESERTA_SALAH: 'Pakej kumpulan mesti tepat 5 orang.',
    AKUAN_DIPERLUKAN: 'Sila tandakan kedua-dua akuan.',
    HUBUNGAN_TIDAK_SAH: 'Sila semak no. telefon dan e-mel.',
    MAKLUMAT_PESERTA_TIDAK_LENGKAP: 'Sila isi nama dan no. IC/pasport untuk setiap peserta.',
    SAIZ_TIDAK_SAH: 'Sila pilih saiz baju untuk setiap peserta.',
    IC_BERULANG: 'No. IC yang sama dimasukkan lebih daripada sekali.',
    IC_SUDAH_DIDAFTAR: 'No. IC ini sudah didaftarkan: ',
    SLOT_PENUH: 'Maaf, slot sudah penuh.',
    PENDAFTARAN_TIDAK_DIJUMPAI: 'Pendaftaran tidak dijumpai. Sila daftar semula.',
    LALUAN_RESIT_SALAH: 'Muat naik resit gagal. Cuba lagi.'
  };
  function friendly(err) {
    var m = (err && (err.message || err.msg || String(err))) || 'Ralat tidak diketahui';
    for (var k in MESSAGES) {
      var i = m.indexOf(k);
      if (i >= 0) return MESSAGES[k] + (k === 'IC_SUDAH_DIDAFTAR' ? m.slice(i + k.length + 1).split('\n')[0] : '');
    }
    return 'Ralat: ' + m;
  }

  // ---------------- demo store (browser only) ----------------
  var KEY = 'wwa_demo_v1';
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { seq: 0, regs: [] }; } catch (e) { return { seq: 0, regs: [] }; } }
  function save(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }
  function norm(ic) { return String(ic || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase(); }
  function active(r) { return r.status === 'pending' || r.status === 'approved' || (r.status === 'awaiting_payment' && Date.now() - r.created < 7200e3); }
  function taken(db) { return db.regs.filter(active).reduce(function (a, r) { return a + r.people.length; }, 0); }
  function wait(v) { return new Promise(function (res) { setTimeout(function () { res(v); }, 250); }); }
  function fail(code) { return Promise.reject(new Error(code)); }

  var demo = {
    stats: function () { var db = load(); return wait({ taken: taken(db), capacity: 500, group_open: true, price_single: 40, price_group: 35 }); },
    register: function (pkg, phone, email, people, health, pdpa) {
      var db = load();
      if (['single', 'group', 'group_normal'].indexOf(pkg) < 0) return fail('PAKEJ_TIDAK_SAH');
      if (pkg === 'group_normal') return fail('KUMPULAN_BIASA_BELUM_DIBUKA');
      if ((pkg === 'single' && people.length !== 1) || (pkg !== 'single' && people.length !== 5)) return fail('BILANGAN_PESERTA_SALAH');
      if (!health || !pdpa) return fail('AKUAN_DIPERLUKAN');
      if (!phone || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('HUBUNGAN_TIDAK_SAH');
      for (var i = 0; i < people.length; i++) if (!people[i].name || norm(people[i].ic).length < 6) return fail('MAKLUMAT_PESERTA_TIDAK_LENGKAP');
      var ics = people.map(function (p) { return norm(p.ic); });
      if (new Set(ics).size !== ics.length) return fail('IC_BERULANG');
      var dup = null;
      db.regs.filter(active).forEach(function (r) { r.people.forEach(function (p) { if (ics.indexOf(norm(p.ic)) >= 0) dup = p.ic; }); });
      if (dup) return fail('IC_SUDAH_DIDAFTAR:' + dup);
      if (taken(db) + people.length > 500) return fail('SLOT_PENUH');
      db.seq += 1;
      var r = { id: 'demo-' + db.seq, ref: 'WWA-' + String(db.seq).padStart(4, '0'), token: Math.random().toString(36).slice(2), package: pkg,
        amount: pkg === 'group' ? 175 : (pkg === 'group_normal' ? 190 : 40), phone: phone, email: email, status: 'awaiting_payment', created: Date.now(),
        people: people.map(function (p, i) { return { id: db.seq * 10 + i, position: i + 1, name: p.name.toUpperCase(), ic: p.ic, size: p.size, collected_at: null }; }) };
      db.regs.push(r); save(db);
      return wait({ ref: r.ref, token: r.token, amount: r.amount });
    },
    uploadReceipt: function (ref, token, file) {
      var db = load(); var r = db.regs.find(function (x) { return x.ref === ref && x.token === token; });
      if (!r) return fail('PENDAFTARAN_TIDAK_DIJUMPAI');
      return new Promise(function (res) {
        var fr = new FileReader();
        fr.onload = function () { r.receipt = file.size < 1500000 ? fr.result : null; r.status = 'pending'; r.receipt_at = Date.now(); save(db); res({ ref: ref, status: 'pending' }); };
        fr.readAsDataURL(file);
      });
    },
    checkStatus: function (ref, last4) {
      var r = load().regs.find(function (x) { return x.ref.toUpperCase() === String(ref).trim().toUpperCase() && norm(x.people[0].ic).slice(-4) === String(last4).trim(); });
      return wait(r ? { ref: r.ref, status: r.status, package: r.package, amount: r.amount, reject_reason: r.reject_reason, people: r.people } : null);
    },
    notify: function () { return wait({ ok: true, demo: true }); },
    // admin
    signIn: function (email, pw) {
      var ok = /^as26\d{4}@student\.upm\.edu\.my$/i.test(email) && pw.length >= 8;
      if (!ok) return fail('Invalid login credentials');
      var s = { email: email.toLowerCase(), changed: localStorage.getItem('wwa_demo_pw_' + email.toLowerCase()) === '1' };
      sessionStorage.setItem('wwa_demo_session', JSON.stringify(s)); return wait(s);
    },
    session: function () { try { return Promise.resolve(JSON.parse(sessionStorage.getItem('wwa_demo_session'))); } catch (e) { return Promise.resolve(null); } },
    signOut: function () { sessionStorage.removeItem('wwa_demo_session'); return Promise.resolve(); },
    changePassword: function (pw) { return demo.session().then(function (s) { localStorage.setItem('wwa_demo_pw_' + s.email, '1'); s.changed = true; sessionStorage.setItem('wwa_demo_session', JSON.stringify(s)); return s; }); },
    isAdmin: function () { return Promise.resolve(true); },
    listRegistrations: function () {
      return wait(load().regs.map(function (r) {
        return { id: r.id, ref: r.ref, package: r.package, amount: r.amount, contact_name: r.people[0].name, contact_ic: r.people[0].ic, phone: r.phone, email: r.email,
          status: r.status, receipt_path: r.receipt ? 'demo' : (r.status === 'awaiting_payment' ? null : 'demo-missing'), receipt_at: r.receipt_at ? new Date(r.receipt_at).toISOString() : null,
          created_at: new Date(r.created).toISOString(), reject_reason: r.reject_reason || null, reviewed_by: r.reviewed_by || null,
          participants: r.people.map(function (p) { return { id: p.id, position: p.position, name: p.name, ic: p.ic, size: p.size, collected_at: p.collected_at }; }) };
      }).reverse());
    },
    receiptUrl: function (reg) { var r = load().regs.find(function (x) { return x.id === reg.id; }); return Promise.resolve(r && r.receipt ? r.receipt : null); },
    review: function (id, decision, reason) {
      var db = load(); var r = db.regs.find(function (x) { return x.id === id; });
      r.status = decision; r.reject_reason = decision === 'rejected' ? reason : null; save(db); return wait({ ref: r.ref, status: r.status });
    },
    setCollected: function (pid, on) {
      var db = load(); db.regs.forEach(function (r) { r.people.forEach(function (p) { if (p.id === pid) p.collected_at = on ? new Date().toISOString() : null; }); });
      save(db); return wait({ id: pid });
    }
  };

  // ---------------- Supabase ----------------
  function rpc(name, args) { return sb.rpc(name, args).then(function (r) { if (r.error) throw r.error; return r.data; }); }
  var live = {
    stats: function () { return rpc('public_stats', {}); },
    register: function (pkg, phone, email, people, health, pdpa) {
      return rpc('register', { p_package: pkg, p_phone: phone, p_email: email, p_people: people, p_health: health, p_pdpa: pdpa });
    },
    uploadReceipt: function (ref, token, file) {
      var ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
      var path = ref + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
      return sb.storage.from('receipts').upload(path, file, { contentType: file.type || undefined, upsert: false })
        .then(function (r) { if (r.error) throw r.error; return rpc('submit_receipt', { p_ref: ref, p_token: token, p_path: path }); });
    },
    checkStatus: function (ref, last4) { return rpc('check_status', { p_ref: ref, p_ic_last4: last4 }); },
    notify: function (body) {
      return sb.functions.invoke('send-email', { body: body }).then(function (r) { if (r.error) console.warn('E-mel tidak dihantar', r.error); return r.data; })
        .catch(function (e) { console.warn('E-mel tidak dihantar', e); });
    },
    signIn: function (email, pw) {
      return sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: pw }).then(function (r) {
        if (r.error) throw r.error;
        return { email: r.data.user.email, changed: !!(r.data.user.user_metadata || {}).password_changed };
      });
    },
    session: function () {
      return sb.auth.getSession().then(function (r) {
        var u = r.data.session && r.data.session.user; return u ? { email: u.email, changed: !!(u.user_metadata || {}).password_changed } : null;
      });
    },
    signOut: function () { return sb.auth.signOut(); },
    changePassword: function (pw) {
      return sb.auth.updateUser({ password: pw, data: { password_changed: true } }).then(function (r) { if (r.error) throw r.error; return { email: r.data.user.email, changed: true }; });
    },
    isAdmin: function () { return rpc('is_admin', {}); },
    listRegistrations: function () {
      return sb.from('registrations').select('*, participants(id, position, name, ic, size, collected_at)').order('created_at', { ascending: false }).limit(2000)
        .then(function (r) { if (r.error) throw r.error; r.data.forEach(function (x) { x.participants.sort(function (a, b) { return a.position - b.position; }); }); return r.data; });
    },
    receiptUrl: function (reg) {
      if (!reg.receipt_path) return Promise.resolve(null);
      return sb.storage.from('receipts').createSignedUrl(reg.receipt_path, 600).then(function (r) { return r.data ? r.data.signedUrl : null; });
    },
    review: function (id, decision, reason) { return rpc('review_registration', { p_id: id, p_decision: decision, p_reason: reason || null }); },
    setCollected: function (pid, on) { return rpc('set_collected', { p_participant: pid, p_collected: on }); }
  };

  window.WWA_API = Object.assign({ demo: DEMO, friendly: friendly }, DEMO ? demo : live);
})();

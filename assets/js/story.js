// Draws the 1080×1920 Instagram Story card and downloads it (or opens the phone's share sheet).
(function () {
  var base = (document.currentScript && document.currentScript.src || '').replace(/assets\/js\/story\.js.*$/, '');
  function img(src) { return new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = base + src; }); }
  function fit(ctx, text, max, size, weight) {
    var s = size; do { ctx.font = weight + ' ' + s + 'px Archivo, sans-serif'; s -= 2; } while (ctx.measureText(text).width > max && s > 20); return s;
  }
  function draw(name) {
    var W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    var fonts = document.fonts ? Promise.all([document.fonts.load('900 100px Archivo'), document.fonts.load('700 40px Archivo')]).catch(function () {}) : Promise.resolve();
    return Promise.all([fonts, img('assets/img/hicom.webp'), img('assets/img/medal_render.webp')]).then(function (r) {
      var hicom = r[1], medal = r[2];
      ctx.fillStyle = '#1A2766'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 5; ctx.strokeRect(50, 50, W - 100, H - 100);
      if (hicom) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(100, 100, 250, 104); var h = 80, w = hicom.width * h / hicom.height; ctx.drawImage(hicom, 225 - w / 2, 112, w, h); }
      ctx.fillStyle = '#FFFFFF'; ctx.font = '700 44px Archivo, sans-serif'; ctx.textAlign = 'right'; ctx.fillText('16.01.2027', W - 100, 168);
      // arch
      var ax = 190, aw = W - 380, ay = 300, ah = 700, r0 = aw / 2;
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(ax, ay + ah); ctx.lineTo(ax, ay + r0); ctx.arc(ax + r0, ay + r0, r0, Math.PI, 0); ctx.lineTo(ax + aw, ay + ah); ctx.closePath(); ctx.fill();
      if (medal) { var mw = aw - 80, mh = medal.height * mw / medal.width; ctx.drawImage(medal, ax + 40, ay + ah - mh - 60, mw, mh); }
      ctx.textAlign = 'center'; ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 190px Archivo, sans-serif';
      if (ctx.fontStretch !== undefined) ctx.fontStretch = 'condensed';
      ctx.fillText('SAYA DAH', W / 2, 1210); ctx.fillText('DAFTAR.', W / 2, 1385);
      if (ctx.fontStretch !== undefined) ctx.fontStretch = 'normal';
      var nm = (name || '').toUpperCase(); fit(ctx, nm, W - 240, 56, '700'); ctx.fillText(nm, W / 2, 1490);
      ctx.font = '400 40px Archivo, sans-serif'; ctx.fillText('Jumpa di garisan penamat.', W / 2, 1580); ctx.fillText('Warna-Warni ASPutra · 3 km', W / 2, 1636);
      var cols = [['#EC1C8C', 3], ['#7A2BD6', 2], ['#1E7BFF', 4], ['#FF7A00', 2], ['#FFC20E', 1]], x = 100, tw = W - 200;
      cols.forEach(function (cc) { var w = tw * cc[1] / 12; ctx.fillStyle = cc[0]; ctx.fillRect(x, 1700, w, 26); x += w; });
      ctx.fillStyle = '#FFFFFF'; ctx.font = '700 36px Archivo, sans-serif'; ctx.fillText(window.WWA_CONFIG.SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), W / 2, 1790);
      return new Promise(function (res) { c.toBlob(res, 'image/png'); });
    });
  }
  window.WWA_STORY = {
    download: function (name) {
      return draw(name).then(function (blob) {
        var file = new File([blob], 'asper-colour-run-2027-story.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
          return navigator.share({ files: [file], title: 'ASPer Colour Run 2027' }).catch(function () {});
        }
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
      });
    },
    draw: draw
  };
})();

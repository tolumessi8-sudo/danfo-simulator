/* ============================================================
   DANFO SIMULATOR — Procedural Texture Factory
   MSGAMES (c) 2026 — every texture is painted in code. Zero downloads.
   ============================================================ */
var TEX = (function () {
  'use strict';

  function cnv(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  function tex(c, rx, ry, clamp) {
    var t = new THREE.CanvasTexture(c);
    if (clamp) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
    else { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    if (rx) t.repeat.set(rx, ry || rx);
    return t;
  }

  function speckle(x, w, h, n, colors, a0, a1, s0, s1) {
    for (var i = 0; i < n; i++) {
      x.fillStyle = pick(colors);
      x.globalAlpha = rnd(a0, a1);
      var s = rnd(s0, s1);
      x.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
    x.globalAlpha = 1;
  }

  function grime(x, w, h, n, col, rMax) {
    for (var i = 0; i < n; i++) {
      var px = Math.random() * w, py = Math.random() * h, r = rnd(4, rMax || 26);
      var g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }

  function rrect(x, px, py, w, h, r) {
    x.beginPath();
    x.moveTo(px + r, py);
    x.arcTo(px + w, py, px + w, py + h, r);
    x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r);
    x.arcTo(px, py, px + w, py, r);
    x.closePath();
  }

  /* ---------------- ROAD (256px wide == 13m road, tileable lengthwise) --------------- */
  function road() {
    var c = cnv(256, 256), x = c.getContext('2d');
    x.fillStyle = '#2e2f32'; x.fillRect(0, 0, 256, 256);
    speckle(x, 256, 256, 2600, ['#3a3b3e', '#26272a', '#45464a', '#1f2022', '#515257'], 0.06, 0.35, 1, 2.6);
    // edge lines
    x.fillStyle = 'rgba(226,226,222,0.72)';
    x.fillRect(13, 0, 4, 256); x.fillRect(239, 0, 4, 256);
    // dashed centre line (left-hand traffic, Nigeria)
    x.fillStyle = 'rgba(240,240,235,0.85)';
    for (var i = 0; i < 256; i += 64) { x.fillRect(124, i + 10, 8, 32); }
    // tar snake repairs + cracks
    x.strokeStyle = 'rgba(18,18,20,0.55)'; x.lineWidth = 3;
    for (i = 0; i < 6; i++) {
      x.beginPath();
      var sx = rnd(30, 220), sy = rnd(0, 256);
      x.moveTo(sx, sy);
      x.quadraticCurveTo(sx + rnd(-40, 40), sy + rnd(20, 80), sx + rnd(-60, 60), sy + rnd(60, 160));
      x.stroke();
    }
    // oil stains + pothole patches
    grime(x, 256, 256, 8, 'rgba(10,10,12,0.45)', 30);
    x.fillStyle = 'rgba(50,50,54,0.6)';
    for (i = 0; i < 3; i++) {
      x.beginPath();
      x.ellipse(rnd(40, 216), rnd(20, 236), rnd(6, 14), rnd(4, 9), rnd(0, 3), 0, Math.PI * 2);
      x.fill();
    }
    return c;
  }

  /* ---------------- SIDEWALK concrete tiles ---------------- */
  function sidewalk() {
    var c = cnv(256, 256), x = c.getContext('2d');
    x.fillStyle = '#9d9890'; x.fillRect(0, 0, 256, 256);
    speckle(x, 256, 256, 2200, ['#a8a49c', '#8e8a82', '#b3afa6', '#7f7b74'], 0.08, 0.3, 1, 3);
    // paving joints 64px grid
    x.strokeStyle = 'rgba(70,66,60,0.55)'; x.lineWidth = 2;
    for (var i = 0; i <= 256; i += 64) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke();
      x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke();
    }
    grime(x, 256, 256, 14, 'rgba(60,55,48,0.28)', 34);
    return c;
  }

  /* ---------------- GROUND dirt ---------------- */
  function dirt() {
    var c = cnv(256, 256), x = c.getContext('2d');
    x.fillStyle = '#8a7a5c'; x.fillRect(0, 0, 256, 256);
    speckle(x, 256, 256, 2600, ['#968468', '#7c6e52', '#a08c6c', '#6e6248', '#67573e'], 0.1, 0.4, 1, 3);
    grime(x, 256, 256, 10, 'rgba(60,52,36,0.35)', 40);
    return c;
  }

  /* ---------------- BUILDING FACADE (4 floors x 4 columns, 512px == ~12m) ------------- */
  function facade(base) {
    var c = cnv(512, 512), x = c.getContext('2d');
    x.fillStyle = base; x.fillRect(0, 0, 512, 512);
    speckle(x, 512, 512, 3000, ['#ffffff', '#000000', '#c9bfa8'], 0.02, 0.07, 1, 3);
    var floorH = 128, colW = 128;
    for (var f = 0; f < 4; f++) {
      for (var k = 0; k < 4; k++) {
        var wx = k * colW + 34, wy = f * floorH + 26, ww = 60, wh = 78;
        // recess shadow
        x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
        // glass with sky gradient
        var g = x.createLinearGradient(0, wy, 0, wy + wh);
        g.addColorStop(0, '#5b7c99'); g.addColorStop(0.45, '#31465a'); g.addColorStop(1, '#1d2c3a');
        x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
        // mullions
        x.fillStyle = 'rgba(20,20,20,0.85)';
        x.fillRect(wx + ww * 0.48, wy, 3, wh); x.fillRect(wx, wy + wh * 0.42, ww, 3);
        // sill
        x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(wx - 6, wy + wh + 4, ww + 12, 7);
        x.fillStyle = '#d8d2c4'; x.fillRect(wx - 6, wy + wh + 2, ww + 12, 5);
        // random AC unit under some windows
        if (Math.random() < 0.4) {
          x.fillStyle = '#b9b4a8'; x.fillRect(wx + rnd(0, 18), wy + wh + 14, 26, 17);
          x.fillStyle = '#8b867a'; x.fillRect(wx + rnd(0, 18), wy + wh + 16, 26, 4);
        }
        // grime streak below window
        x.globalAlpha = 0.22;
        grime(x, 128, 24, 3, 'rgba(40,34,26,0.9)', 20);
        x.globalAlpha = 1;
      }
      // floor divider band
      x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(0, f * floorH + floorH - 6, 512, 4);
    }
    return c;
  }

  /* ---------------- SHOPFRONT (ground floor, 512x256) ---------------- */
  function shopfront() {
    var c = cnv(512, 256), x = c.getContext('2d');
    var hues = ['#c0563a', '#3a7ac0', '#4a9c52', '#c09a3a', '#8a56c0', '#c04a7a', '#4ab0b8'];
    var hue = pick(hues);
    x.fillStyle = '#b9b2a4'; x.fillRect(0, 0, 512, 256);
    speckle(x, 512, 256, 900, ['#ffffff', '#6e6a60'], 0.03, 0.1, 1, 3);
    // sign band
    x.fillStyle = '#1c1a18'; x.fillRect(0, 0, 512, 62);
    x.fillStyle = hue; x.fillRect(0, 0, 512, 8);
    // shutter doors (corrugated)
    var sx = 24;
    while (sx < 488) {
      var sw = rnd(80, 150);
      x.fillStyle = hue;
      x.fillRect(sx, 84, sw, 172);
      for (var i = 0; i < sw; i += 8) {
        x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(sx + i, 84, 4, 172);
        x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(sx + i + 4, 84, 2, 172);
      }
      x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(sx, 84, sw, 8);
      sx += sw + rnd(14, 34);
    }
    // awning bottom strip
    grime(x, 512, 256, 12, 'rgba(30,26,20,0.35)', 40);
    return c;
  }

  /* ---------------- CORRUGATED ZINC (shanties) ---------------- */
  function corrugated() {
    var c = cnv(256, 256), x = c.getContext('2d');
    x.fillStyle = '#9aa2a8'; x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 256; i += 16) {
      x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(i, 0, 7, 256);
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(i + 10, 0, 5, 256);
    }
    speckle(x, 256, 256, 900, ['#7c8488', '#b8582e', '#6e7478'], 0.06, 0.3, 1, 4); // rust
    grime(x, 256, 256, 8, 'rgba(90,50,20,0.4)', 40);
    return c;
  }

  /* ---------------- DANFO BODY SIDE (1024x512 spans full 5.0m x 1.9m profile) -------- */
  function danfoSide() {
    var c = cnv(1024, 512), x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#f6c924'); g.addColorStop(0.55, '#edba12'); g.addColorStop(1, '#d8a50c');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    // black stripe band
    x.fillStyle = '#141210'; x.fillRect(0, 300, 1024, 62);
    // window apertures (dark, symmetric so mirrored cap is fine)
    x.fillStyle = '#0d0d10';
    var winY = 84, winH = 190;
    var cols = [56, 264, 472, 680];
    for (var i = 0; i < 4; i++) { rrect(x, cols[i], winY, 176, winH, 14); x.fill(); }
    // windshield aperture at front (right end of texture = front of bus)
    x.fillStyle = '#0d0d10'; rrect(x, 856, 96, 150, 200, 16); x.fill();
    // rivets
    x.fillStyle = 'rgba(90,70,10,0.55)';
    for (i = 0; i < 1024; i += 32) { x.beginPath(); x.arc(i, 20, 2.4, 0, Math.PI * 2); x.fill(); }
    // dents & grime toward bottom
    grime(x, 1024, 512, 26, 'rgba(70,52,10,0.30)', 60);
    x.globalAlpha = 0.5;
    grime(x, 1024, 180, 16, 'rgba(40,32,8,0.5)', 46);
    x.globalAlpha = 1;
    // rust streaks near bottom
    for (i = 0; i < 14; i++) {
      var rx = Math.random() * 1024;
      x.fillStyle = 'rgba(120,60,20,0.18)';
      x.fillRect(rx, 430 + rnd(0, 30), rnd(3, 8), rnd(20, 70));
    }
    return c;
  }

  /* ---------------- DANFO perimeter (roof etc) ---------------- */
  function busWall() {
    var c = cnv(128, 128), x = c.getContext('2d');
    x.fillStyle = '#e8b712'; x.fillRect(0, 0, 128, 128);
    speckle(x, 128, 128, 260, ['#d8a50c', '#f6c924'], 0.1, 0.4, 1, 3);
    grime(x, 128, 128, 10, 'rgba(70,52,10,0.3)', 24);
    return c;
  }

  /* ---------------- DANFO DOOR ---------------- */
  function doorTex() {
    var c = cnv(256, 320), x = c.getContext('2d');
    x.fillStyle = '#e8b712'; x.fillRect(0, 0, 256, 320);
    x.strokeStyle = '#141210'; x.lineWidth = 8; x.strokeRect(6, 6, 244, 308);
    x.fillStyle = '#0d0d10'; x.fillRect(26, 30, 204, 130); // door glass
    x.fillStyle = '#141210'; x.fillRect(6, 258, 244, 56);   // stripe continues
    grime(x, 256, 320, 10, 'rgba(70,52,10,0.3)', 30);
    return c;
  }

  /* ---------------- CAR BODY SIDE (512x256 spans profile) ---------------- */
  function carSide(color) {
    var c = cnv(512, 256), x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, color); g.addColorStop(1, '#202226');
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    // window band
    x.fillStyle = '#101418';
    rrect(x, 108, 54, 300, 74, 18); x.fill();
    rrect(x, 60, 120, 392, 40, 12); x.fill();
    // belt line
    x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(0, 168, 512, 8);
    // wheel arch hints
    x.fillStyle = 'rgba(0,0,0,0.55)';
    x.beginPath(); x.arc(118, 236, 62, Math.PI, 0); x.fill();
    x.beginPath(); x.arc(394, 236, 62, Math.PI, 0); x.fill();
    grime(x, 512, 256, 12, 'rgba(20,18,14,0.3)', 34);
    // shine
    x.globalAlpha = 0.16;
    x.fillStyle = '#ffffff'; x.fillRect(0, 8, 512, 18);
    x.globalAlpha = 1;
    return c;
  }

  /* ---------------- STALL TARP (wax-print stripes) ---------------- */
  function tarp() {
    var c = cnv(128, 128), x = c.getContext('2d');
    var a = pick(['#c0392b', '#2980b9', '#27ae60', '#f39c12', '#8e44ad']);
    var b = '#f4f0e6';
    x.fillStyle = a; x.fillRect(0, 0, 128, 128);
    x.fillStyle = b;
    for (var i = 0; i < 128; i += 32) { x.fillRect(i + 8, 0, 16, 128); }
    grime(x, 128, 128, 8, 'rgba(40,30,20,0.35)', 26);
    return c;
  }

  /* ---------------- PALM FROND (alpha) ---------------- */
  function frond() {
    var c = cnv(128, 128), x = c.getContext('2d');
    x.clearRect(0, 0, 128, 128);
    x.fillStyle = '#2d5c24';
    x.beginPath();
    x.moveTo(4, 64);
    x.quadraticCurveTo(64, 40, 124, 60);
    x.quadraticCurveTo(64, 66, 4, 72);
    x.closePath(); x.fill();
    // leaflets
    x.strokeStyle = '#3f7a30'; x.lineWidth = 3;
    for (var i = 10; i < 120; i += 9) {
      x.beginPath(); x.moveTo(i, 52 + i * 0.06); x.lineTo(i - 4, 34 + i * 0.1); x.stroke();
      x.beginPath(); x.moveTo(i, 60 + i * 0.05); x.lineTo(i - 3, 82 + i * 0.02); x.stroke();
    }
    return c;
  }

  /* ---------------- SKY vertical gradient ---------------- */
  function sky() {
    var c = cnv(64, 512), x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#6f9fd8');
    g.addColorStop(0.42, '#a9c6ea');
    g.addColorStop(0.62, '#e3d3b4');
    g.addColorStop(1, '#d9c49c');
    x.fillStyle = g; x.fillRect(0, 0, 64, 512);
    return c;
  }

  /* ---------------- SIGN BOARD (text, clamped) ---------------- */
  function sign(text, bg, fg, w, h, fs) {
    w = w || 512; h = h || 128; fs = fs || 64;
    var c = cnv(w, h), x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = fg;
    x.font = 'bold ' + fs + 'px sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    // shrink to fit
    var tw = x.measureText(text).width;
    if (tw > w - 40) {
      var ratio = (w - 40) / tw;
      x.font = 'bold ' + Math.floor(fs * ratio) + 'px sans-serif';
    }
    x.fillText(text, w / 2, h / 2 + 2);
    return c;
  }

  /* ---- public API: cached texture instances ---- */
  var cache = {};
  function once(key, fn) { if (!cache[key]) cache[key] = fn(); return cache[key]; }

  return {
    roadTex: function () { return once('road', function () { return tex(road(), 1, 1); }); },
    sidewalkTex: function () { return once('sw', function () { return tex(sidewalk(), 1, 1); }); },
    dirtTex: function () { return once('dirt', function () { return tex(dirt(), 40, 40); }); },
    facadeTex: function (base) { return once('fac' + base, function () { return tex(facade(base), 1, 1); }); },
    shopTex: function () { return once('shop' + ((Math.random() * 5) | 0), function () { return tex(shopfront(), 1, 1); }); },
    corrTex: function () { return once('corr', function () { return tex(corrugated(), 1, 1); }); },
    danfoSideTex: function () { return once('dside', function () { var t = tex(danfoSide(), 1 / 5.0, 1 / 1.9); t.offset.set(0.5, 0.3 / 1.9); return t; }); },
    busWallTex: function () { return once('bwall', function () { return tex(busWall(), 0.6, 0.6); }); },
    doorTex: function () { return once('door', function () { return tex(doorTex(), 1, 1, true); }); },
    carSideTex: function (color) { return once('car' + color, function () { var t = tex(carSide(color), 1 / 4.4, 1 / 1.15); t.offset.set(0.5, 0.35 / 1.15); return t; }); },
    tarpTex: function () { return once('tarp', function () { return tex(tarp(), 1, 1); }); },
    frondTex: function () { return once('frond', function () { return tex(frond(), 1, 1); }); },
    skyTex: function () { return once('sky', function () { return tex(sky(), 1, 1, true); }); },
    signTex: function (text, bg, fg, w, h, fs) { return tex(sign(text, bg, fg, w, h, fs), 1, 1, true); }
  };
})();

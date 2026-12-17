/* ============================================================
   DANFO SIMULATOR — Game Engine
   MSGAMES (c) 2026
   ============================================================ */
var GAME = (function () {
  'use strict';

  var scene, camera, renderer, clock;
  var bus, busState = { x: 0, z: -20, yaw: 0, speed: 0, steer: 0 };
  var input = { left: false, right: false, gas: false, brake: false };
  var traffic = [], pax = [], busStops = [];
  var money = 0, rating = 5.0, carried = 0, targetStop = null;
  var sun;
  var WORLD = 240, ROAD_W = 13;
  var gridN = 5, BLOCK = 60;
  var running = false;
  var pickupCooldown = 0;

  /* ---------- sound ---------- */
  var AC = null, engineOsc, engineGain, engineFilter, subOsc;
  function initAudio() {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      engineGain = AC.createGain(); engineGain.gain.value = 0;
      engineFilter = AC.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 900;
      engineOsc = AC.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
      subOsc = AC.createOscillator(); subOsc.type = 'square'; subOsc.frequency.value = 27;
      engineOsc.connect(engineFilter); subOsc.connect(engineFilter);
      engineFilter.connect(engineGain); engineGain.connect(AC.destination);
      engineOsc.start(); subOsc.start();
    } catch (e) { AC = null; }
  }
  function engineSound(sp) {
    if (!AC) return;
    var t = AC.currentTime;
    var f = 40 + Math.abs(sp) * 14;
    engineOsc.frequency.setTargetAtTime(f, t, 0.08);
    subOsc.frequency.setTargetAtTime(f * 0.5, t, 0.08);
    engineFilter.frequency.setTargetAtTime(500 + Math.abs(sp) * 120, t, 0.1);
    engineGain.gain.setTargetAtTime(input.gas ? 0.05 : 0.015, t, 0.15);
  }
  function beep(fr, dur, type, vol) {
    if (!AC) return;
    var o = AC.createOscillator(), gn = AC.createGain();
    o.type = type || 'square'; o.frequency.value = fr;
    gn.gain.setValueAtTime(vol || 0.12, AC.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + (dur || 0.15));
    o.connect(gn); gn.connect(AC.destination);
    o.start(); o.stop(AC.currentTime + (dur || 0.15) + 0.02);
  }
  function hornSound() { beep(440, 0.28, 'square', 0.16); beep(554, 0.28, 'square', 0.12); }

  /* ---------- UI ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var hudMoney, hudPax, hudRating, hudTarget, hudSpeed, sayEl, fxEl, mmCanvas, mmCtx;

  function say(text, ms) {
    sayEl.textContent = text;
    sayEl.style.display = 'block';
    clearTimeout(say._t);
    say._t = setTimeout(function () { sayEl.style.display = 'none'; }, ms || 2200);
  }
  function floatFx(text, x, y, color) {
    var d = document.createElement('div');
    d.className = 'fxfloat';
    d.textContent = text;
    d.style.left = x + 'px'; d.style.top = y + 'px';
    if (color) d.style.color = color;
    fxEl.appendChild(d);
    requestAnimationFrame(function () {
      d.style.transform = 'translateY(-90px) scale(1.15)';
      d.style.opacity = '0';
    });
    setTimeout(function () { if (d.parentNode) fxEl.removeChild(d); }, 1500);
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ---------- sky & light ---------- */
  function buildSky() {
    var skyGeo = new THREE.SphereGeometry(600, 24, 16);
    var skyMat = new THREE.MeshBasicMaterial({ map: TEX.skyTex(), side: THREE.BackSide, fog: false });
    scene.add(new THREE.Mesh(skyGeo, skyMat));
  }
  function buildLight() {
    scene.add(new THREE.HemisphereLight(0xbfd6ec, 0x8a7a5c, 0.85));
    sun = new THREE.DirectionalLight(0xfff1d0, 1.15);
    sun.position.set(60, 90, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
    sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
    sun.shadow.camera.far = 300;
    scene.add(sun);
    scene.add(sun.target);
  }

  /* ---------- city pieces ---------- */
  function roadStrip(x, z, w, l, rotY) {
    var base = TEX.roadTex();
    var t = base.clone(); t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, l / 13);
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, l),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.94 }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotY || 0;
    m.position.set(x, 0.02, z);
    m.receiveShadow = true;
    scene.add(m);
  }
  function sidewalkStrip(x, z, w, l, rotY) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, l),
      new THREE.MeshStandardMaterial({ map: TEX.sidewalkTex(), roughness: 0.9 }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotY || 0;
    m.position.set(x, 0.12, z);
    m.receiveShadow = true;
    scene.add(m);
  }
  function kerb(x, z, w, l, rotY) {
    var m = new THREE.Mesh(MODELS.rbox(w, 0.14, l, 0.03),
      MODELS.mat({ color: 0xb5b0a6, roughness: 0.9 }));
    m.rotation.y = rotY || 0;
    m.position.set(x, 0.07, z);
    scene.add(m);
  }

  function building(x, z, w, d, h, style) {
    var g = new THREE.Group();
    var body;
    if (style === 'shanty') {
      body = new THREE.Mesh(MODELS.rbox(w, h, d, 0.1),
        new THREE.MeshStandardMaterial({ map: TEX.corrTex(), roughness: 0.75, metalness: 0.3 }));
    } else if (style === 'shop') {
      var sm = new THREE.MeshStandardMaterial({ map: TEX.shopTex(), roughness: 0.85 });
      sm.map = sm.map.clone(); sm.map.needsUpdate = true;
      sm.map.repeat.set(Math.max(1, Math.round(w / 12)), 1);
      body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sm);
    } else {
      var base = ['#a89a84', '#bfb4a0', '#9c8f7c', '#c9bda8', '#8f8577', '#d4c8b2'][(Math.random() * 6) | 0];
      var m = new THREE.MeshStandardMaterial({ map: TEX.facadeTex(base), roughness: 0.9 });
      m.map = m.map.clone(); m.map.needsUpdate = true;
      m.map.repeat.set(Math.max(1, Math.round(w / 12)), Math.max(1, Math.round(h / 12)));
      body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    }
    body.position.y = h / 2;
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    var par = new THREE.Mesh(MODELS.rbox(w + 0.3, 0.35, d + 0.3, 0.05),
      MODELS.mat({ color: 0x7d766a, roughness: 0.9 }));
    par.position.y = h + 0.15;
    par.castShadow = true;
    g.add(par);
    if (Math.random() < 0.5) {
      var tank = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 12),
        MODELS.mat({ color: 0x274b60, roughness: 0.6 }));
      tank.position.set(rnd(-w * 0.2, w * 0.2), h + 0.7, rnd(-d * 0.2, d * 0.2));
      tank.castShadow = true;
      g.add(tank);
    }
    g.position.set(x, 0, z);
    scene.add(g);
    return g;
  }

  function stall(x, z, rot) {
    var g = new THREE.Group();
    var tarp = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6),
      new THREE.MeshStandardMaterial({ map: TEX.tarpTex(), roughness: 0.95, side: THREE.DoubleSide }));
    tarp.position.y = 1.75;
    tarp.rotation.x = -0.18;
    tarp.castShadow = true;
    g.add(tarp);
    var top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 0.7), MODELS.mat({ color: 0x8a6d3b, roughness: 0.9 }));
    top.position.y = 0.9; top.castShadow = true; g.add(top);
    [-1.1, 1.1].forEach(function (px) {
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 8), MODELS.mat({ color: 0x555555, roughness: 0.8 }));
      pole.position.set(px, 1.3, 0); g.add(pole);
    });
    var fruitMat = MODELS.mat({ color: [0xe07b26, 0xc23b22, 0x7fb069, 0xd9a441][(Math.random() * 4) | 0], roughness: 0.8 });
    for (var i = 0; i < 7; i++) {
      var b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), fruitMat);
      b.position.set(rnd(-1.05, 1.05), 1.28, rnd(-0.25, 0.25));
      g.add(b);
    }
    g.position.set(x, 0, z);
    g.rotation.y = rot || 0;
    scene.add(g);
  }

  function palm(x, z) {
    var g = new THREE.Group();
    var h = rnd(5, 8);
    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, h, 10),
      MODELS.mat({ color: 0x8a7454, roughness: 0.95 }));
    trunk.position.y = h / 2;
    trunk.rotation.z = rnd(-0.08, 0.08);
    trunk.castShadow = true;
    g.add(trunk);
    var frondMat = new THREE.MeshStandardMaterial({ map: TEX.frondTex(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1 });
    for (var i = 0; i < 8; i++) {
      var pivot = new THREE.Group();
      pivot.position.y = h;
      pivot.rotation.y = i * Math.PI / 4 + rnd(-0.2, 0.2);
      var f = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), frondMat);
      f.position.set(1.35, -0.15, 0);
      f.rotation.z = -0.55;
      pivot.add(f);
      g.add(pivot);
    }
    g.position.set(x, 0, z);
    scene.add(g);
  }

  function streetlight(x, z, rot) {
    var g = new THREE.Group();
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 6.5, 10),
      MODELS.mat({ color: 0x3d4145, roughness: 0.6, metalness: 0.5 }));
    pole.position.y = 3.25; pole.castShadow = true; g.add(pole);
    var arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.09, 0.09),
      MODELS.mat({ color: 0x3d4145, roughness: 0.6, metalness: 0.5 }));
    arm.position.set(0.8, 6.4, 0); g.add(arm);
    var lamp = new THREE.Mesh(MODELS.rbox(0.5, 0.14, 0.26, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xfff7d9, emissive: 0xa89b68, emissiveIntensity: 0.6, roughness: 0.4 }));
    lamp.position.set(1.6, 6.32, 0); g.add(lamp);
    g.position.set(x, 0, z);
    g.rotation.y = rot || 0;
    scene.add(g);
  }

  function busStopShelter(x, z, rot, name) {
    var g = new THREE.Group();
    var roof = new THREE.Mesh(MODELS.rbox(4.2, 0.12, 1.8, 0.04),
      MODELS.mat({ color: 0x2a6f97, roughness: 0.5, metalness: 0.3 }));
    roof.position.y = 2.35; roof.castShadow = true; g.add(roof);
    [-1.9, 1.9].forEach(function (px) {
      var post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.12),
        MODELS.mat({ color: 0x8a8f94, roughness: 0.5, metalness: 0.6 }));
      post.position.set(px, 1.18, 0.7); g.add(post);
    });
    var bench = new THREE.Mesh(MODELS.rbox(3.4, 0.09, 0.4, 0.03),
      MODELS.mat({ color: 0x7a4a21, roughness: 0.85 }));
    bench.position.set(0, 0.45, 0.55); bench.castShadow = true; g.add(bench);
    var board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.06),
      new THREE.MeshStandardMaterial({ map: TEX.signTex(name, '#141210', '#f6c924', 512, 128, 64), roughness: 0.7 }));
    board.position.set(0, 1.9, -0.75);
    board.rotation.y = Math.PI;
    g.add(board);
    g.position.set(x, 0, z);
    g.rotation.y = rot || 0;
    scene.add(g);
    return g;
  }

  /* ---------- city layout ---------- */
  function buildCity() {
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD, WORLD),
      new THREE.MeshStandardMaterial({ map: TEX.dirtTex(), roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    var R = ROAD_W / 2;
    var n2 = gridN / 2;
    var span = gridN * BLOCK;

    for (var i = 0; i < gridN; i++) {
      var c = (i - n2) * BLOCK;
      roadStrip(c, 0, ROAD_W, span, 0);
      roadStrip(0, c, ROAD_W, span, Math.PI / 2);
      [-1, 1].forEach(function (s) {
        kerb(c + s * (R + 0.35), 0, 0.7, span, 0);
        sidewalkStrip(c + s * (R + 0.8), 0, 5, span, 0);
        kerb(0, c + s * (R + 0.35), 0.7, span, Math.PI / 2);
        sidewalkStrip(0, c + s * (R + 0.8), 5, span, Math.PI / 2);
      });
      streetlight(c + R + 1.2, c - BLOCK / 2 + 10, 0);
      streetlight(c - R - 1.2, c + BLOCK / 2 - 10, Math.PI);
    }

    for (var bx = 0; bx < gridN - 1; bx++) {
      for (var bz = 0; bz < gridN - 1; bz++) {
        var cx = (bx - n2 + 0.5) * BLOCK;
        var cz = (bz - n2 + 0.5) * BLOCK;
        var roll = Math.random();
        if (roll < 0.6) {
          building(cx + rnd(-4, 4), cz + rnd(-4, 4), rnd(18, 34), rnd(18, 34), rnd(12, 34), 'tower');
        } else if (roll < 0.8) {
          building(cx, cz, rnd(20, 40), rnd(20, 40), rnd(6, 10), 'shop');
        } else {
          for (var s2 = 0; s2 < 7; s2++) stall(cx + rnd(-16, 16), cz + rnd(-16, 16), rnd(0, Math.PI));
          for (var t2 = 0; t2 < 3; t2++) palm(cx + rnd(-18, 18), cz + rnd(-18, 18));
        }
      }
    }

    for (i = 0; i < 16; i++) {
      var sx = rnd(-WORLD / 2 + 10, WORLD / 2 - 10);
      var sz = rnd(-WORLD / 2 + 10, WORLD / 2 - 10);
      var nearRoad = false;
      for (var k = 0; k < gridN; k++) {
        var rk = (k - n2) * BLOCK;
        if (Math.abs(sx - rk) < ROAD_W / 2 + 5 || Math.abs(sz - rk) < ROAD_W / 2 + 5) nearRoad = true;
      }
      if (!nearRoad) building(sx, sz, rnd(3.5, 6), rnd(3.5, 6), rnd(2.6, 3.6), 'shanty');
    }
    for (i = 0; i < 18; i++) {
      palm(rnd(-WORLD / 2 + 6, WORLD / 2 - 6), rnd(-WORLD / 2 + 6, WORLD / 2 - 6));
    }
  }

  function placeStops() {
    var defs = [
      { name: 'OSHODI', x: -90, z: ROAD_W / 2 + 3.2, rot: 0 },
      { name: 'IKEJA', x: -30, z: -ROAD_W / 2 - 3.2, rot: Math.PI },
      { name: 'YABA', x: 30, z: ROAD_W / 2 + 3.2, rot: 0 },
      { name: 'OBALVENDE', x: 90, z: -ROAD_W / 2 - 3.2, rot: Math.PI }
    ];
    defs.forEach(function (d) {
      var sh = busStopShelter(d.x, d.z, d.rot, d.name);
      busStops.push({ name: d.name, x: d.x, z: d.z, group: sh, waiters: [] });
    });
  }

  /* ---------- traffic ---------- */
  var carColors = ['#c0392b', '#2980b9', '#27ae60', '#7f8c8d', '#2c3e50', '#d35400', '#ecf0f1'];
  var lanes = [-1.7, 1.7, -4.9, 4.9];

  function spawnTraffic() {
    traffic.length = 0;
    for (var i = 0; i < 26; i++) {
      var onX = Math.random() < 0.5;
      var lane = lanes[(Math.random() * lanes.length) | 0];
      var isCar = Math.random() < 0.78;
      var mesh = isCar ? MODELS.car(carColors[(Math.random() * carColors.length) | 0]) : MODELS.keke();
      var v = { mesh: mesh, onX: onX, lane: lane, pos: rnd(-WORLD / 2, WORLD / 2), speed: isCar ? rnd(7, 11) : rnd(5, 7) };
      if (onX) {
        mesh.position.set(lane, 0, v.pos);
        mesh.rotation.y = lane < 0 ? 0 : Math.PI;
      } else {
        mesh.position.set(v.pos, 0, lane);
        mesh.rotation.y = lane < 0 ? -Math.PI / 2 : Math.PI / 2;
      }
      scene.add(mesh);
      traffic.push(v);
    }
  }

  function updateTraffic(dt) {
    traffic.forEach(function (v) {
      v.pos += v.speed * dt;
      if (v.pos > WORLD / 2) v.pos = -WORLD / 2;
      if (v.onX) v.mesh.position.z = v.pos;
      else v.mesh.position.x = v.pos;
      if (v.mesh.userData && v.mesh.userData.wheels) {
        v.mesh.userData.wheels.forEach(function (w) { w.rotation.x += (v.speed * dt) / 0.3; });
      }
    });
  }

  /* ---------- passengers ---------- */
  function spawnWaiters() {
    pax.length = 0;
    busStops.forEach(function (stop) {
      var n = 2 + ((Math.random() * 3) | 0);
      for (var i = 0; i < n; i++) {
        var p = MODELS.passenger();
        p.position.set(stop.x + rnd(-1.6, 1.6), 0, stop.z + rnd(0.4, 2.2) * (stop.z > 0 ? 1 : -1));
        p.rotation.y = rnd(-0.4, 0.4) + (stop.z > 0 ? 0 : Math.PI);
        scene.add(p);
        stop.waiters.push(p);
        pax.push({ mesh: p, stop: stop, state: 'waiting', phase: Math.random() * Math.PI * 2 });
      }
    });
  }

  function updatePax(dt, t) {
    pax.forEach(function (p) {
      if (p.state === 'gone') return;
      if (p.state === 'waiting') {
        p.mesh.rotation.z = Math.sin(t * 2 + p.phase) * 0.02;
      } else if (p.state === 'boarding') {
        var dx = busState.x - p.mesh.position.x;
        var dz = busState.z - p.mesh.position.z;
        var dist = Math.hypot(dx, dz);
        if (dist < 1.6) {
          p.state = 'gone';
          scene.remove(p.mesh);
          busStops.forEach(function (s) {
            var ix = s.waiters.indexOf(p.mesh);
            if (ix >= 0) s.waiters.splice(ix, 1);
          });
          carried++;
          money += 350;
          updHUD();
          say('Enter with your change!', 1800);
          floatFx('+₦350', window.innerWidth * 0.62, window.innerHeight * 0.46);
          beep(660, 0.1, 'sine', 0.14);
          setTimeout(function () { beep(880, 0.14, 'sine', 0.14); }, 110);
        } else {
          p.mesh.position.x += dx / dist * 2.2 * dt;
          p.mesh.position.z += dz / dist * 2.2 * dt;
          p.mesh.rotation.y = Math.atan2(dx, dz);
          var sw = Math.sin(t * 9 + p.phase);
          p.mesh.userData.legs[0].rotation.x = sw * 0.5;
          p.mesh.userData.legs[1].rotation.x = -sw * 0.5;
          p.mesh.userData.arms[0].rotation.x = -sw * 0.4;
          p.mesh.userData.arms[1].rotation.x = sw * 0.4;
        }
      }
    });
  }

  /* ---------- missions ---------- */
  function pickTarget() {
    var cands = busStops.filter(function (s) {
      return Math.hypot(s.x - busState.x, s.z - busState.z) > 45;
    });
    if (!cands.length) cands = busStops;
    targetStop = cands[(Math.random() * cands.length) | 0];
    updHUD();
  }

  /* ---------- collisions ---------- */
  var hitCooldown = 0;
  function checkCollisions(dt) {
    hitCooldown -= dt;
    traffic.forEach(function (v) {
      var dx = v.mesh.position.x - busState.x;
      var dz = v.mesh.position.z - busState.z;
      if (Math.abs(dx) > 6 || Math.abs(dz) > 6) return;
      if (Math.hypot(dx, dz) < 3.4 && hitCooldown <= 0 && Math.abs(busState.speed) > 2) {
        hitCooldown = 1.4;
        rating = Math.max(1, rating - 0.1);
        beep(120, 0.3, 'sawtooth', 0.2);
        say('Sorry o! Watch the road!', 2000);
        floatFx('-0.1★', window.innerWidth * 0.5, window.innerHeight * 0.42, '#ff5252');
        busState.speed *= 0.35;
        updHUD();
      }
    });
  }

  /* ---------- bus physics ---------- */
  function updateBus(dt) {
    var maxSp = 16, accel = 9, brake = 22, turn = 2.0;

    if (input.gas) busState.speed += accel * dt;
    else if (input.brake) {
      if (busState.speed > 0.5) busState.speed -= brake * dt;
      else busState.speed -= 4 * dt; /* gentle reverse */
    } else busState.speed *= (1 - 1.2 * dt);

    var steerTarget = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    busState.steer += (steerTarget - busState.steer) * Math.min(1, 8 * dt);

    busState.speed = Math.max(-6, Math.min(maxSp, busState.speed));

    var yawRate = busState.steer * turn * (busState.speed / maxSp);
    if (Math.abs(busState.speed) < 0.4) yawRate = 0;
    busState.yaw += yawRate * dt;
    busState.x += Math.sin(busState.yaw) * busState.speed * dt;
    busState.z += Math.cos(busState.yaw) * busState.speed * dt;

    /* soft world bounds */
    var lim = WORLD / 2 - 8;
    busState.x = Math.max(-lim, Math.min(lim, busState.x));
    busState.z = Math.max(-lim, Math.min(lim, busState.z));
  }

  /* ---------- HUD ---------- */
  var fmtN = new Intl.NumberFormat('en-NG');
  function updHUD() {
    hudMoney.textContent = '₦' + fmtN.format(Math.floor(money));
    hudPax.querySelector('.n').textContent = carried;
    hudRating.textContent = '★ ' + rating.toFixed(1);
    if (targetStop) {
      var d = Math.hypot(targetStop.x - busState.x, targetStop.z - busState.z);
      hudTarget.innerHTML = '→ <span class="n">' + targetStop.name + '</span> · ' + Math.round(d) + 'm';
    }
  }

  function drawMinimap() {
    if (!mmCtx) return;
    var S = 150, half = S / 2;
    var scale = half / (WORLD * 0.75);
    mmCtx.clearRect(0, 0, S, S);
    mmCtx.fillStyle = '#0d0f13';
    mmCtx.fillRect(0, 0, S, S);
    mmCtx.strokeStyle = '#3a3f47';
    mmCtx.lineWidth = 3;
    for (var i = 0; i < gridN; i++) {
      var c = (i - gridN / 2) * BLOCK;
      mmCtx.beginPath(); mmCtx.moveTo(half + c * scale, 0); mmCtx.lineTo(half + c * scale, S); mmCtx.stroke();
      mmCtx.beginPath(); mmCtx.moveTo(0, half + c * scale); mmCtx.lineTo(S, half + c * scale); mmCtx.stroke();
    }
    busStops.forEach(function (s) {
      mmCtx.fillStyle = (s === targetStop) ? '#f6c924' : '#7fb0d8';
      mmCtx.beginPath();
      mmCtx.arc(half + s.x * scale, half + s.z * scale, 4.5, 0, Math.PI * 2);
      mmCtx.fill();
      if (s === targetStop) {
        mmCtx.strokeStyle = '#ffffff'; mmCtx.lineWidth = 1.5; mmCtx.stroke();
      }
    });
    mmCtx.save();
    mmCtx.translate(half + busState.x * scale, half + busState.z * scale);
    mmCtx.rotate(-busState.yaw);
    mmCtx.fillStyle = '#7CFC00';
    mmCtx.fillRect(-3, -5, 6, 10);
    mmCtx.restore();
  }

  /* ---------- camera ---------- */
  var camPos = new THREE.Vector3(0, 6, -31);
  function updateCamera(dt) {
    var target = new THREE.Vector3(
      busState.x - Math.sin(busState.yaw) * 11,
      5.2,
      busState.z - Math.cos(busState.yaw) * 11
    );
    camPos.lerp(target, Math.min(1, 4 * dt));
    camera.position.copy(camPos);
    camera.lookAt(busState.x, 1.6, busState.z);
  }

  /* ---------- pickup ---------- */
  function openPickup() {
    var stop = targetStop;
    var boarded = 0;
    stop.waiters.forEach(function (w) {
      var rec = pax.find(function (p) { return p.mesh === w; });
      if (rec) { rec.state = 'boarding'; boarded++; }
    });
    if (boarded === 0) {
      say('No passengers here — check the next stop!', 2200);
      return;
    }
    say(stop.name + ' — Owa! Owa!!', 2000);
    beep(523, 0.12, 'square', 0.12);
  }

  /* ---------- main loop ---------- */
  function loop() {
    requestAnimationFrame(loop);
    if (!running) return;
    var dt = Math.min(clock.getDelta(), 0.05);
    var t = clock.elapsedTime;
    pickupCooldown -= dt;

    updateBus(dt);
    updateTraffic(dt);
    updatePax(dt, t);
    checkCollisions(dt);
    engineSound(busState.speed);

    bus.position.set(busState.x, 0, busState.z);
    bus.rotation.y = busState.yaw;
    bus.rotation.z = -busState.steer * Math.min(0.06, Math.abs(busState.speed) * 0.004);
    bus.rotation.x = input.brake ? 0.015 : (input.gas ? -0.01 : 0);
    bus.userData.wheels.forEach(function (w) { w.rotation.x -= (busState.speed * dt) / 0.36; });
    bus.userData.wheels[0].rotation.y = busState.steer * 0.42;
    bus.userData.wheels[1].rotation.y = busState.steer * 0.42;

    if (targetStop && pickupCooldown <= 0) {
      var d = Math.hypot(targetStop.x - busState.x, targetStop.z - busState.z);
      if (d < 9 && Math.abs(busState.speed) < 1.2) {
        openPickup();
        pickupCooldown = 4;
        setTimeout(function () {
          if (targetStop) {
            var anyLeft = targetStop.waiters.length === 0;
            if (anyLeft) pickTarget();
          }
        }, 3500);
      }
    }

    hudSpeed.textContent = Math.round(Math.abs(busState.speed) * 3.6) + ' km/h';
    updHUD();
    drawMinimap();
    updateCamera(dt);

    sun.position.set(busState.x + 60, 90, busState.z + 30);
    sun.target.position.set(busState.x, 0, busState.z);
    sun.target.updateMatrixWorld();

    renderer.render(scene, camera);
  }

  /* ---------- input ---------- */
  function bindTouch() {
    function hold(el, key) {
      var on = function (e) { e.preventDefault(); input[key] = true; el.classList.add('on'); };
      var off = function (e) { e.preventDefault(); input[key] = false; el.classList.remove('on'); };
      el.addEventListener('touchstart', on, { passive: false });
      el.addEventListener('touchend', off, { passive: false });
      el.addEventListener('touchcancel', off, { passive: false });
      el.addEventListener('mousedown', on);
      el.addEventListener('mouseup', off);
      el.addEventListener('mouseleave', off);
    }
    hold($('ctlL'), 'left');
    hold($('ctlR'), 'right');
    hold($('ctlGas'), 'gas');
    hold($('ctlBrake'), 'brake');
    $('ctlHorn').addEventListener('touchstart', function (e) { e.preventDefault(); hornSound(); }, { passive: false });
    $('ctlHorn').addEventListener('mousedown', function (e) { e.preventDefault(); hornSound(); });
  }

  /* ---------- init ---------- */
  function init() {
    renderer = new THREE.WebGLRenderer({ canvas: $('gameCanvas'), antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;

    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xd9c49c, 60, 200);
    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 700);
    clock = new THREE.Clock();

    hudMoney = $('hudMoney'); hudPax = $('hudPax'); hudRating = $('hudRating');
    hudTarget = $('hudTarget'); hudSpeed = $('hudSpeed'); sayEl = $('say');
    fxEl = $('fx'); mmCanvas = $('minimap');
    mmCtx = mmCanvas ? mmCanvas.getContext('2d') : null;

    buildSky();
    buildLight();
    buildCity();
    placeStops();
    spawnTraffic();
    spawnWaiters();

    bus = MODELS.danfo();
    scene.add(bus);

    bindTouch();
    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    $('splash').addEventListener('click', function () {
      $('splash').style.display = 'none';
      ['hudTop', 'hudTarget', 'hudSpeed'].forEach(function (id) { $(id).classList.remove('hidden'); });
      ['ctlL', 'ctlR', 'ctlGas', 'ctlBrake', 'ctlHorn'].forEach(function (id) { $(id).classList.remove('hidden'); });
      mmCanvas.classList.remove('hidden');
      initAudio();
      if (!running) { running = true; clock.start(); pickTarget(); }
    });

    loop();
  }

  return { init: init };
})();

window.addEventListener('DOMContentLoaded', GAME.init);

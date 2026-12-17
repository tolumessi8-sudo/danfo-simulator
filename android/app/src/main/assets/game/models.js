/* ============================================================
   DANFO SIMULATOR — Model Library (bus, vehicles, people)
   MSGAMES (c) 2026
   ============================================================ */
var MODELS = (function () {
  'use strict';

  function mat(p) { return new THREE.MeshStandardMaterial(p); }

  /* rounded-rect extruded box with bevels */
  function rbox(w, h, d, r) {
    r = r || 0.04;
    var s = new THREE.Shape();
    var x = -w / 2, y = h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y - r);
    s.lineTo(x + w, y - h + r); s.quadraticCurveTo(x + w, y - h, x + w - r, y - h);
    s.lineTo(x + r, y - h); s.quadraticCurveTo(x, y - h, x, y - h + r);
    s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x + r, y);
    var g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true,
      bevelThickness: r * 0.6, bevelSize: r * 0.6, bevelSegments: 1, curveSegments: 4 });
    g.translate(0, 0, -d / 2);
    return g;
  }

  /* lathe tyre + rim */
  function wheel(rT, rR, wdt) {
    var grp = new THREE.Group();
    var pts = [
      new THREE.Vector2(0, wdt * 0.5),
      new THREE.Vector2(rT * 0.55, wdt * 0.46),
      new THREE.Vector2(rT * 0.94, wdt * 0.40),
      new THREE.Vector2(rT, 0),
      new THREE.Vector2(rT * 0.94, -wdt * 0.40),
      new THREE.Vector2(0, -wdt * 0.5)
    ];
    var tyre = new THREE.Mesh(new THREE.LatheGeometry(pts, 22),
      mat({ color: 0x16181a, roughness: 0.95, metalness: 0.0 }));
    grp.add(tyre);
    var rim = new THREE.Mesh(new THREE.CylinderGeometry(rR, rR, wdt * 0.74, 18),
      mat({ color: 0xcfd2d4, roughness: 0.4, metalness: 0.7 }));
    rim.rotation.x = Math.PI / 2;
    grp.add(rim);
    var hub = new THREE.Mesh(new THREE.CylinderGeometry(rR * 0.3, rR * 0.3, wdt * 0.8, 12),
      mat({ color: 0x8a8f92, roughness: 0.5, metalness: 0.6 }));
    hub.rotation.x = Math.PI / 2;
    grp.add(hub);
    return grp;
  }

  var glassMat = mat({ color: 0x0e1216, roughness: 0.18, metalness: 0.65 });
  var chromeMat = mat({ color: 0xb9bec2, roughness: 0.3, metalness: 0.85 });
  var darkMat = mat({ color: 0x191b1d, roughness: 0.7, metalness: 0.2 });
  var headlightMat = mat({ color: 0xfff2c8, emissive: 0x8a7f55, roughness: 0.3 });
  var taillightMat = mat({ color: 0xc22014, emissive: 0x400a05, roughness: 0.4 });

  /* ================= DANFO BUS ================= */
  function danfo() {
    var bus = new THREE.Group();
    var L = 5.0, W = 1.9, H = 1.92;
    var pl = L / 2;

    var sideMat = new THREE.MeshStandardMaterial({ map: TEX.danfoSideTex(), roughness: 0.48, metalness: 0.28 });
    var wallMat = new THREE.MeshStandardMaterial({ map: TEX.busWallTex(), roughness: 0.55, metalness: 0.22 });

    /* body shell: profile in X(length) x Y(height), extruded across Z(width) */
    var p = new THREE.Shape();
    p.moveTo(-pl, 0.02);
    p.lineTo(pl - 0.16, 0.02);
    p.quadraticCurveTo(pl, 0.02, pl, 0.18);
    p.lineTo(pl, H - 0.2);
    p.quadraticCurveTo(pl, H, pl - 0.2, H);
    p.lineTo(-pl + 0.14, H);
    p.quadraticCurveTo(-pl, H, -pl, H - 0.14);
    p.lineTo(-pl, 0.16);
    p.quadraticCurveTo(-pl, 0.02, -pl + 0.14, 0.02);
    var shell = new THREE.Mesh(new THREE.ExtrudeGeometry(p, { depth: W - 0.08,
      bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1, curveSegments: 8 }), sideMat);
    shell.position.y = 0.5;
    shell.position.z = -(W - 0.08) / 2;
    bus.add(shell);

    /* windshield & rear glass planes */
    var ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.34, 0.92), glassMat);
    ws.position.set(pl + 0.05, 1.48, 0);
    ws.rotation.y = Math.PI / 2;
    ws.rotation.z = -0.09;
    bus.add(ws);
    var rw = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.5, 0.62), glassMat);
    rw.position.set(-pl - 0.05, 1.5, 0);
    rw.rotation.y = -Math.PI / 2;
    bus.add(rw);

    /* front bumper/grille */
    var bump = new THREE.Mesh(rbox(W - 0.06, 0.3, 0.22, 0.05), chromeMat);
    bump.rotation.y = Math.PI / 2;
    bump.position.set(pl - 0.02, 0.62, 0);
    bus.add(bump);
    var grille = new THREE.Mesh(rbox(W - 0.3, 0.2, 0.06, 0.02), darkMat);
    grille.rotation.y = Math.PI / 2;
    grille.position.set(pl + 0.06, 0.95, 0);
    bus.add(grille);
    var rbump = new THREE.Mesh(rbox(W - 0.1, 0.26, 0.16, 0.05), chromeMat);
    rbump.rotation.y = Math.PI / 2;
    rbump.position.set(-pl + 0.02, 0.6, 0);
    bus.add(rbump);

    /* headlights + taillights */
    [[-1, headlightMat], [1, headlightMat]].forEach(function (s) {
      var hl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.06, 14), s[1]);
      hl.rotation.z = Math.PI / 2;
      hl.position.set(pl + 0.05, 0.86, s[0] * (W / 2 - 0.22));
      bus.add(hl);
      var tl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.1), taillightMat);
      tl.position.set(-pl - 0.03, 0.9, s[0] * (W / 2 - 0.24));
      bus.add(tl);
    });

    /* sliding door (right side, front) — box hugging the body */
    var door = new THREE.Mesh(rbox(0.06, 1.42, 0.78, 0.03),
      new THREE.MeshStandardMaterial({ map: TEX.doorTex(), roughness: 0.5, metalness: 0.25 }));
    door.position.set(1.15, 1.24, W / 2 - 0.02);
    bus.add(door);

    /* mirrors */
    [[-1], [1]].forEach(function (s) {
      var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 8), darkMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(pl - 0.18, 1.68, s[0] * (W / 2 + 0.12));
      bus.add(arm);
      var mir = new THREE.Mesh(rbox(0.2, 0.14, 0.04, 0.03), darkMat);
      mir.position.set(pl - 0.18, 1.66, s[0] * (W / 2 + 0.28));
      bus.add(mir);
    });

    /* roof rack rails */
    var railMat = mat({ color: 0x2a2c2e, roughness: 0.6, metalness: 0.5 });
    [-1, 1].forEach(function (s) {
      var rail = new THREE.Mesh(new THREE.BoxGeometry(L - 0.6, 0.05, 0.05), railMat);
      rail.position.set(0, H + 0.56, s * 0.6);
      bus.add(rail);
    });
    [0, 1, 2, 3].forEach(function (i) {
      var bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.2), railMat);
      bar.position.set(-1.6 + i * 1.05, H + 0.56, 0);
      bus.add(bar);
    });
    /* roof posts */
    [-0.6, 0.6].forEach(function (s) {
      [0, 1, 2, 3].forEach(function (i) {
        var post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.04), railMat);
        post.position.set(-1.6 + i * 1.05, H + 0.51, s);
        bus.add(post);
      });
    });

    /* wheels */
    var wFL = wheel(0.36, 0.22, 0.24), wFR = wheel(0.36, 0.22, 0.24);
    var wRL = wheel(0.36, 0.22, 0.26), wRR = wheel(0.36, 0.22, 0.26);
    wFL.position.set(1.55, 0.36, W / 2 - 0.06); wFR.position.set(1.55, 0.36, -(W / 2 - 0.06));
    wRL.position.set(-1.45, 0.36, W / 2 - 0.06); wRR.position.set(-1.45, 0.36, -(W / 2 - 0.06));
    bus.add(wFL); bus.add(wFR); bus.add(wRL); bus.add(wRR);

    /* route board */
    var board = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.26, 0.05),
      new THREE.MeshStandardMaterial({ map: TEX.signTex('OSHODI - OBALVENDE', '#f4f0e6', '#141210', 512, 128, 56), roughness: 0.8 }));
    board.position.set(0.35, H + 0.62, 0);
    board.rotation.x = -0.05;
    bus.add(board);

    /* underside: chassis shadow hint + exhaust */
    var exh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.3, 10), mat({ color: 0x4a4d50, roughness: 0.6, metalness: 0.7 }));
    exh.rotation.z = Math.PI / 2;
    exh.position.set(-pl + 0.1, 0.42, 0.5);
    bus.add(exh);

    bus.userData = { wheels: [wFL, wFR, wRL, wRR], length: L, width: W };
    return bus;
  }

  /* ================= TRAFFIC CAR (sedan) ================= */
  function car(color) {
    var g = new THREE.Group();
    var sideMat = new THREE.MeshStandardMaterial({ map: TEX.carSideTex(color), roughness: 0.42, metalness: 0.45 });
    var L = 4.4, W = 1.78, H = 1.15;
    var pl = L / 2;
    var p = new THREE.Shape();
    p.moveTo(-pl, 0.35);
    p.lineTo(pl - 0.5, 0.35);
    p.quadraticCurveTo(pl - 0.1, 0.4, pl, 0.75);
    p.lineTo(pl, 0.8);
    p.quadraticCurveTo(pl - 0.05, 1.02, pl - 0.45, 1.05);
    p.lineTo(pl - 0.85, H);
    p.lineTo(-pl + 0.7, H);
    p.quadraticCurveTo(-pl + 0.2, H - 0.05, -pl + 0.1, 0.9);
    p.quadraticCurveTo(-pl, 0.8, -pl, 0.6);
    p.lineTo(-pl, 0.35);
    var body = new THREE.Mesh(new THREE.ExtrudeGeometry(p, { depth: W - 0.1,
      bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.05, bevelSegments: 1, curveSegments: 6 }), sideMat);
    body.position.z = -(W - 0.1) / 2;
    g.add(body);
    var wF = wheel(0.3, 0.19, 0.2), wR = wheel(0.3, 0.19, 0.2);
    wF.position.set(1.35, 0.3, (W - 0.1) / 2 - 0.02); wR.position.set(1.35, 0.3, -(W - 0.1) / 2 + 0.02);
    g.add(wF); g.add(wR);
    var wF2 = wheel(0.3, 0.19, 0.2), wR2 = wheel(0.3, 0.19, 0.2);
    wF2.position.set(-1.35, 0.3, (W - 0.1) / 2 - 0.02); wR2.position.set(-1.35, 0.3, -(W - 0.1) / 2 + 0.02);
    g.add(wF2); g.add(wR2);
    var hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.16), headlightMat);
    hl1.position.set(pl + 0.02, 0.68, 0.55); g.add(hl1);
    var hl2 = hl1.clone(); hl2.position.z = -0.55; g.add(hl2);
    g.userData = { wheels: [wF, wR, wF2, wR2] };
    return g;
  }

  /* ================= KEKE NAPEP (trike) ================= */
  function keke() {
    var g = new THREE.Group();
    var bodyMat = mat({ color: 0xf2c218, roughness: 0.5, metalness: 0.3 });
    var cab = new THREE.Mesh(rbox(1.5, 1.2, 0.95, 0.16), bodyMat);
    cab.position.set(0, 0.75, 0);
    g.add(cab);
    var roof = new THREE.Mesh(rbox(1.6, 0.08, 1.05, 0.04), bodyMat);
    roof.position.y = 1.62; g.add(roof);
    var wsF = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.75), glassMat);
    wsF.position.set(0.78, 1.1, 0); wsF.rotation.y = Math.PI / 2; g.add(wsF);
    [-0.45, 0.45].forEach(function (z) {
      var ws = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), glassMat);
      ws.position.set(0, 1.15, z); g.add(ws);
    });
    var wf = wheel(0.24, 0.12, 0.14);
    wf.position.set(0.85, 0.24, 0);
    wf.rotation.y = Math.PI / 2; // rotate so axis along x
    g.add(wf);
    var wl = wheel(0.24, 0.12, 0.16), wr = wheel(0.24, 0.12, 0.16);
    wl.position.set(-0.75, 0.24, 0.5); wr.position.set(-0.75, 0.24, -0.5);
    g.add(wl); g.add(wr);
    g.userData = { wheels: [wf, wl, wr] };
    return g;
  }

  /* ================= PASSENGER (low-poly human) ================= */
  var skinTones = [0x8d5524, 0xc68642, 0xe0ac69, 0x6b4226];
  var shirtTones = [0x2e6f95, 0xc0392b, 0x27ae60, 0x8e44ad, 0x34495e, 0xd35400, 0x16a085];
  function passenger() {
    var g = new THREE.Group();
    var skin = mat({ color: skinTones[(Math.random() * skinTones.length) | 0], roughness: 0.85 });
    var shirt = mat({ color: shirtTones[(Math.random() * shirtTones.length) | 0], roughness: 0.9 });
    var trous = mat({ color: [0x2c3e50, 0x4a4a4a, 0x6b4423][(Math.random() * 3) | 0], roughness: 0.95 });

    var torso = new THREE.Mesh(rbox(0.34, 0.5, 0.2, 0.07), shirt);
    torso.position.y = 1.0;
    g.add(torso);
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), skin);
    head.position.y = 1.42;
    g.add(head);
    var hair = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat({ color: 0x141210, roughness: 1 }));
    hair.position.y = 1.44;
    g.add(hair);
    var legs = [];
    [-0.08, 0.08].forEach(function (x) {
      var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.75, 8), trous);
      leg.position.set(x, 0.375, 0);
      g.add(leg);
      legs.push(leg);
    });
    var arms = [];
    [-0.22, 0.22].forEach(function (x) {
      var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8), shirt);
      arm.position.set(x, 1.0, 0);
      g.add(arm);
      arms.push(arm);
    });
    g.userData = { legs: legs, arms: arms, phase: Math.random() * Math.PI * 2 };
    return g;
  }

  return { danfo: danfo, car: car, keke: keke, passenger: passenger,
    glassMat: glassMat, chromeMat: chromeMat, darkMat: darkMat, mat: mat, rbox: rbox, wheel: wheel };
})();

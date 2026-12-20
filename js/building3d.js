/* 죽동 52 건물관리 - 3D 건물 모델 (Three.js r147, 로컬 번들)
 *
 * 대상: 대전 유성구 죽동로279번길 52 (죽동 725-4) 4층 상가주택
 *  - 정면(서쪽, +Z): 1층 좌측 필로티 주차장 + 우측 상가(THE LX), 2~3층 계단실 돌출 박스 + 우측 큰 창(난간),
 *    4층 가로 창, 비대칭 경사/박공 지붕, 측면 에어컨 실외기
 *  - 뒷면(동쪽, -Z): 1층 통유리 + 벽돌벽 + 간판 띠, 2~4층 창문(난간), 상단 박공 돌출부
 *  - 주변: 죽동로279번길 도로·보도·가로수·벤치·소화전
 *
 * 개인정보는 이 파일에 없다. 호실 이름/임대 조건은 app.js가 localStorage에서 읽어 setRooms()로 넘긴다.
 */
(function () {
  'use strict';

  var THREE = window.THREE;
  if (!THREE) { throw new Error('THREE is not loaded'); }

  var W = 11.2;      // 건물 폭 (좌우, X)
  var D = 8.6;       // 건물 깊이 (전후, Z)
  var FH = 3.05;     // 층고
  var NF = 4;        // 층 수 (1~4층)
  var hw = W / 2;
  var hd = D / 2;

  var RENT_TYPES = ['월세', '전세', '반전세', '자가', '공실'];
  var RENT_COLORS = {
    '월세': 0xf59e0b,
    '전세': 0x3b82f6,
    '반전세': 0xa855f7,
    '자가': 0x10b981,
    '공실': 0x94a3b8
  };

  /* ------------------------------------------------------------------ */
  /* 캔버스 텍스처                                                       */
  /* ------------------------------------------------------------------ */

  function mkCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function brickCanvas() {
    var c = mkCanvas(512, 512);
    var g = c.getContext('2d');
    g.fillStyle = '#8f8a82';           // 회색 모르타르
    g.fillRect(0, 0, 512, 512);
    var rows = 16, bh = 512 / rows, bw = 64;
    var palette = ['#3b3c40', '#484340', '#56504b', '#2f333a', '#4e4a45',
      '#5e5349', '#3e4650', '#433d3a', '#6a6055', '#34373d', '#52525a', '#473f39'];
    var seed = 20261220;
    function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
    for (var r = 0; r < rows; r++) {
      var off = (r % 2) ? 32 : 0;
      for (var i = -1; i < 9; i++) {
        var x = i * bw + off;
        var col = palette[Math.floor(rnd() * palette.length)];
        g.fillStyle = col;
        g.fillRect(x + 1.5, r * bh + 1.5, bw - 3, bh - 3);
        g.fillStyle = 'rgba(255,255,255,0.055)';
        g.fillRect(x + 1.5, r * bh + 1.5, bw - 3, 3);
        g.fillStyle = 'rgba(0,0,0,0.16)';
        g.fillRect(x + 1.5, r * bh + bh - 5.5, bw - 3, 4);
        if (rnd() < 0.25) {            // 간헐적 밝은 벽돌
          g.fillStyle = 'rgba(210,200,185,0.10)';
          g.fillRect(x + 1.5, r * bh + 1.5, bw - 3, bh - 3);
        }
      }
    }
    return c;
  }

  function pavingCanvas() {
    var c = mkCanvas(256, 256);
    var g = c.getContext('2d');
    g.fillStyle = '#bdb7aa'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(90,85,75,0.35)'; g.lineWidth = 3;
    for (var i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.07)';
    for (var k = 0; k < 40; k++) g.fillRect((k * 53) % 250, (k * 97) % 250, 10, 10);
    return c;
  }

  var FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';

  function signFrontCanvas() {
    var c = mkCanvas(1408, 120);
    var g = c.getContext('2d');
    g.fillStyle = '#15171b'; g.fillRect(0, 0, 1408, 120);
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(0, 0, 1408, 3);
    g.fillStyle = '#f3f4f6';
    g.font = '700 56px ' + FONT; g.textBaseline = 'middle';
    g.fillText('THE', 395, 62);
    g.fillStyle = '#cfc3f2';
    roundRect(g, 535, 22, 150, 76, 14); g.fill();
    g.fillStyle = '#231b3a'; g.font = '800 58px ' + FONT;
    g.fillText('LX', 566, 63);
    g.fillStyle = 'rgba(255,255,255,0.82)'; g.font = '500 22px ' + FONT;
    g.fillText('by winter guard PREMIUM', 705, 63);
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(720, 88); g.lineTo(1370, 88); g.stroke();
    g.textAlign = 'right';
    g.fillStyle = '#f3f4f6'; g.font = '600 30px ' + FONT;
    g.fillText('유성 죽동점', 1040, 54);
    g.font = '700 36px ' + FONT;
    g.fillText('010-8648-9797', 1372, 54);
    g.textAlign = 'left';
    return c;
  }

  function signBackCanvas() {
    var c = mkCanvas(1408, 104);
    var g = c.getContext('2d');
    g.fillStyle = '#15171b'; g.fillRect(0, 0, 1408, 104);
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(0, 0, 1408, 3);
    g.textBaseline = 'middle';
    g.fillStyle = '#e8e9ec'; g.font = '700 46px ' + FONT;
    g.fillText('THE', 560, 54);
    g.fillStyle = '#cfc3f2'; roundRect(g, 668, 18, 118, 66, 12); g.fill();
    g.fillStyle = '#231b3a'; g.font = '800 46px ' + FONT; g.fillText('LX', 692, 54);
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = '500 22px ' + FONT;
    g.fillText('by winter guard PREMIUM', 800, 55);
    g.textAlign = 'right';
    g.fillStyle = '#f3f4f6'; g.font = '600 28px ' + FONT;
    g.fillText('유성 죽동점  010-8648-9797', 1378, 55);
    g.textAlign = 'left';
    return c;
  }

  function leaseSignCanvas() {
    var c = mkCanvas(320, 224);
    var g = c.getContext('2d');
    g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 320, 224);
    g.strokeStyle = '#a9a59b'; g.lineWidth = 6; g.strokeRect(4, 4, 312, 216);
    g.fillStyle = '#1c1e22'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 34px ' + FONT; g.fillText('임대문의', 160, 40);
    g.font = '500 24px ' + FONT; g.fillText('죽동 725-4', 160, 86);
    g.font = '500 22px ' + FONT; g.fillText('상가·주택', 160, 122);
    g.fillStyle = '#b0201c'; g.font = '800 34px ' + FONT;
    g.fillText('010-8648-9797', 160, 176);
    return c;
  }

  function addressPlateCanvas() {
    var c = mkCanvas(128, 176);
    var g = c.getContext('2d');
    g.fillStyle = '#2d5fb8'; g.fillRect(0, 0, 128, 176);
    g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeRect(5, 5, 118, 166);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 22px ' + FONT; g.fillText('죽동로', 64, 34);
    g.fillText('279번길', 64, 60);
    g.font = '800 78px ' + FONT; g.fillText('52', 64, 118);
    return c;
  }

  function doorDecalCanvas() {
    var c = mkCanvas(256, 256);
    var g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(245,245,248,0.95)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 44px ' + FONT; g.fillText('THE LX', 128, 70);
    roundRect(g, 58, 112, 140, 46, 8); g.fill();
    g.fillStyle = '#1c1f24'; g.font = '700 26px ' + FONT; g.fillText('winter guard', 128, 136);
    g.fillStyle = 'rgba(245,245,248,0.95)'; g.font = '600 24px ' + FONT;
    g.fillText('010-8648-9797', 128, 196);
    return c;
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function makeTex(canvas, repeat) {
    var t = new THREE.CanvasTexture(canvas);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    if (repeat) {
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat[0], repeat[1]);
    }
    return t;
  }

  /* ------------------------------------------------------------------ */
  /* Building3D                                                          */
  /* ------------------------------------------------------------------ */

  function Building3D(container, options) {
    this.container = container;
    this.options = options || {};
    this.mode = 'solid';           // 'solid' | 'xray' | 'explode'
    this.floorFilter = 0;          // 0 = 전체, 1~4 = 해당 층만
    this.selectedId = null;
    this.roomMeshes = [];
    this.roomById = {};
    this.roomSig = '';
    this.buildingMats = [];
    this.explodeGap = 0;
    this.explodeTarget = 0;
    this.tween = null;
    this._pointer = { down: false, x: 0, y: 0, t: 0, dragged: false };
    this._hoverAt = 0;

    this._initRenderer();
    this._initScene();
    this._initLights();
    this._materials();
    this._buildBuilding();
    this._buildSurroundings();
    this._bindEvents();
  }

  Building3D.prototype._initRenderer = function () {
    var r;
    try {
      r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch (e) {
      r = new THREE.WebGLRenderer({ antialias: false });
    }
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setSize(this.container.clientWidth || 800, this.container.clientHeight || 520);
    r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.92;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.domElement.style.display = 'block';
    r.domElement.style.touchAction = 'none';
    this.container.appendChild(r.domElement);
    this.renderer = r;
    this.canvas = r.domElement;
  };

  Building3D.prototype._initScene = function () {
    var scene = new THREE.Scene();
    // 하늘 그라데이션 배경
    var sc = mkCanvas(4, 256), sg = sc.getContext('2d');
    var grad = sg.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#3f7cc9');
    grad.addColorStop(0.55, '#8fb9e6');
    grad.addColorStop(1, '#dfeaf3');
    sg.fillStyle = grad; sg.fillRect(0, 0, 4, 256);
    var bg = new THREE.CanvasTexture(sc);
    bg.encoding = THREE.sRGBEncoding;
    scene.background = bg;
    scene.fog = new THREE.Fog(0xdbe6f0, 70, 170);
    this.scene = scene;

    var cam = new THREE.PerspectiveCamera(42, (this.container.clientWidth || 800) / (this.container.clientHeight || 520), 0.1, 400);
    cam.position.set(11.5, 10.8, 21.5);
    this.camera = cam;

    var ctl = new THREE.OrbitControls(cam, this.canvas);
    ctl.target.set(0, 6.1, 0);
    ctl.enableDamping = true;
    ctl.dampingFactor = 0.08;
    ctl.minDistance = 5;
    ctl.maxDistance = 78;
    ctl.maxPolarAngle = Math.PI * 0.497;
    ctl.enablePan = true;
    ctl.screenSpacePanning = false;
    ctl.update();
    this.controls = ctl;

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
  };

  Building3D.prototype._initLights = function () {
    var hemi = new THREE.HemisphereLight(0xdfeaff, 0x74675a, 0.62);
    this.scene.add(hemi);
    var amb = new THREE.AmbientLight(0xffffff, 0.06);
    this.scene.add(amb);
    var sun = new THREE.DirectionalLight(0xfff2dd, 1.15);
    sun.position.set(-16, 26, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(window.innerWidth < 700 ? 1024 : 2048, window.innerWidth < 700 ? 1024 : 2048);
    sun.shadow.camera.left = -18; sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -12;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 90;
    sun.shadow.bias = -0.0006;
    this.scene.add(sun);
    this.sun = sun;
    var fill = new THREE.DirectionalLight(0xcfe0ff, 0.22);
    fill.position.set(18, 10, -14);
    this.scene.add(fill);
  };

  Building3D.prototype._reg = function (mat, xrayOpacity) {
    if (!mat.userData._x) {
      mat.userData._x = {
        op: xrayOpacity == null ? 0.12 : xrayOpacity,
        baseTransparent: !!mat.transparent,
        baseOpacity: mat.opacity,
        baseDepthWrite: mat.depthWrite
      };
      this.buildingMats.push(mat);
    }
    return mat;
  };

  Building3D.prototype._materials = function () {
    var self = this;

    // 벽돌 텍스처 (한 장을 repeat만 바꿔 씀)
    var bc = brickCanvas();
    this._brickTex = makeTex(bc, [1, 1]);
    this._brickTex.wrapS = THREE.RepeatWrapping;
    this._brickTex.wrapT = THREE.RepeatWrapping;
    this._brickMatCache = {};
    this.brickMat = function (rx, ry) {
      var k = Math.round(rx * 4) + 'x' + Math.round(ry * 4);
      var m = self._brickMatCache[k];
      if (!m) {
        var t = self._brickTex.clone();
        t.needsUpdate = true;
        t.repeat.set(Math.max(0.05, rx), Math.max(0.05, ry));
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.94, metalness: 0.02, color: 0xffffff });
        self._brickMatCache[k] = m;
        self._reg(m, 0.11);
      }
      return m;
    };
    // ExtrudeGeometry(미터 단위 UV)용
    var et = this._brickTex.clone();
    et.needsUpdate = true;
    et.repeat.set(1 / 1.45, 1 / 1.45);
    this.extrudeBrickMat = this._reg(new THREE.MeshStandardMaterial({ map: et, roughness: 0.94, metalness: 0.02 }), 0.11);

    this.frameMat = this._reg(new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.55, metalness: 0.55 }), 0.2);
    this.railingMat = this._reg(new THREE.MeshStandardMaterial({ color: 0x101215, roughness: 0.45, metalness: 0.65 }), 0.22);
    this.glassMat = this._reg(new THREE.MeshStandardMaterial({
      color: 0x27405a, roughness: 0.12, metalness: 0.86, emissive: 0x0a1622, emissiveIntensity: 0.55
    }), 0.05);
    this.glassLitMat = this._reg(new THREE.MeshStandardMaterial({
      color: 0x48607a, roughness: 0.15, metalness: 0.7, emissive: 0x2b3f55, emissiveIntensity: 0.7
    }), 0.05);
    this.paperMat = this._reg(new THREE.MeshStandardMaterial({
      color: 0xdfe9f1, roughness: 0.65, metalness: 0.02, emissive: 0xaebfce, emissiveIntensity: 0.5
    }), 0.12);
    this.storeGlassMat = this._reg(new THREE.MeshStandardMaterial({
      color: 0x31485c, roughness: 0.06, metalness: 0.7, transparent: true, opacity: 0.34, depthWrite: false
    }), 0.04);
    this.roofMat = this._reg(new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.86, metalness: 0.12 }), 0.12);
    this.trimMat = this._reg(new THREE.MeshStandardMaterial({ color: 0xd6cfc0, roughness: 0.92, metalness: 0.02 }), 0.12);
    this.concreteMat = this._reg(new THREE.MeshStandardMaterial({ color: 0x8f8e8a, roughness: 0.95, metalness: 0.02 }), 0.12);
    this.darkMat = this._reg(new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.8, metalness: 0.1 }), 0.15);
    this.floorMat = this._reg(new THREE.MeshStandardMaterial({ color: 0xb9ac97, roughness: 0.9, metalness: 0.02 }), 0.1);
    this.woodMat = this._reg(new THREE.MeshStandardMaterial({ color: 0x7a5c3e, roughness: 0.85, metalness: 0.03 }), 0.14);
    this.whiteMat = this._reg(new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.9, metalness: 0.02 }), 0.12);
    this.acMat = this._reg(new THREE.MeshStandardMaterial({ color: 0xd4d7da, roughness: 0.6, metalness: 0.25 }), 0.14);
    this.ledMat = this._reg(new THREE.MeshBasicMaterial({ color: 0xfff3dc }), 0.25);
    this.warmMat = this._reg(new THREE.MeshStandardMaterial({ color: 0xffd9a3, emissive: 0xffab4d, emissiveIntensity: 0.95, roughness: 0.8 }), 0.3);
    this.carBodyMat = this._reg(new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.32, metalness: 0.7 }), 0.2);
    this.carGlassMat = this._reg(new THREE.MeshStandardMaterial({ color: 0x2a3440, roughness: 0.1, metalness: 0.8 }), 0.1);
    this.tireMat = this._reg(new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.95 }), 0.3);

    this.signFrontMat = this._reg(new THREE.MeshBasicMaterial({ map: makeTex(signFrontCanvas()) }), 0.18);
    this.signBackMat = this._reg(new THREE.MeshBasicMaterial({ map: makeTex(signBackCanvas()) }), 0.18);
    this.leaseSignMat = this._reg(new THREE.MeshBasicMaterial({ map: makeTex(leaseSignCanvas()) }), 0.18);
    this.addrPlateMat = this._reg(new THREE.MeshBasicMaterial({ map: makeTex(addressPlateCanvas()) }), 0.25);
    this.decalMat = this._reg(new THREE.MeshBasicMaterial({ map: makeTex(doorDecalCanvas()), transparent: true, depthWrite: false }), 0.1);

    this.whiteLedMat = new THREE.MeshStandardMaterial({ color: 0xf3f3f0, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.4 });
  };

  /* ---------- 기본 조형 헬퍼 ---------- */

  Building3D.prototype._box = function (w, h, d, mat, x, y, z) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };

  // 벽돌 상자 (면마다 텍스처 repeat을 실제 크기에 맞춤)
  Building3D.prototype._brickBox = function (w, h, d) {
    var s = 1.45;
    var mx = this.brickMat(d / s, h / s);
    var my = this.brickMat(w / s, d / s);
    var mz = this.brickMat(w / s, h / s);
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mx, mx, my, my, mz, mz]);
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  };

  Building3D.prototype._extrudeBrick = function (profile, z0, z1) {
    var shape = new THREE.Shape();
    profile.forEach(function (p, i) {
      if (i === 0) shape.moveTo(p[0], p[1]); else shape.lineTo(p[0], p[1]);
    });
    var geo = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false });
    geo.translate(0, 0, z0);
    var m = new THREE.Mesh(geo, this.extrudeBrickMat);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };

  // 개구부(창)가 뚫린 벽: 로컬 좌표 x 0..width, y 0..height, z=0 중심 두께 thickness
  Building3D.prototype._wallWithOpenings = function (width, height, thickness, openings) {
    var self = this;
    var grp = new THREE.Group();
    var xs = [0, width], ys = [0, height];
    /* 개구부가 벽 범위를 벗어나지 않도록 잘라냄 (잘못된 좌표로 벽 밖에 상자가 생기는 것 방지) */
    openings = openings.map(function (o) {
      return { x0: Math.max(0, Math.min(width, o.x0)), x1: Math.max(0, Math.min(width, o.x1)), y0: Math.max(0, Math.min(height, o.y0)), y1: Math.max(0, Math.min(height, o.y1)) };
    }).filter(function (o) { return o.x1 - o.x0 > 0.02 && o.y1 - o.y0 > 0.02; });
    openings.forEach(function (o) { xs.push(o.x0, o.x1); ys.push(o.y0, o.y1); });
    function uniqSorted(arr) {
      var out = [];
      arr.slice().sort(function (a, b) { return a - b; }).forEach(function (v) {
        v = Math.round(v * 1000) / 1000;
        if (!out.length || out[out.length - 1] !== v) out.push(v);
      });
      return out;
    }
    var ux = uniqSorted(xs), uy = uniqSorted(ys);
    for (var j = 0; j < uy.length - 1; j++) {
      var y0 = uy[j], y1 = uy[j + 1], cy = (y0 + y1) / 2;
      if (y1 - y0 < 0.001) continue;
      var runStart = null;
      for (var i = 0; i < ux.length; i++) {
        var inside = false;
        if (i < ux.length - 1) {
          var cx = (ux[i] + ux[i + 1]) / 2;
          for (var k = 0; k < openings.length; k++) {
            var o = openings[k];
            if (cx > o.x0 && cx < o.x1 && cy > o.y0 && cy < o.y1) { inside = true; break; }
          }
        }
        if (inside || i === ux.length - 1) {
          if (runStart !== null) {
            var end = ux[i];
            if (end - runStart > 0.005) {
              var m = self._brickBox(end - runStart, y1 - y0, thickness);
              m.position.set(runStart + (end - runStart) / 2, cy, 0);
              grp.add(m);
            }
            runStart = null;
          }
        } else if (runStart === null) {
          runStart = ux[i];
        }
      }
    }
    return grp;
  };

  // 창 조립: o {side:'front'|'back', x, y, w, h, z, railing, mullions, glassMat, frameMat}
  Building3D.prototype._addWindow = function (parent, o) {
    var dir = o.side === 'back' ? -1 : 1;
    var g = new THREE.Group();
    var fm = o.frameMat || this.frameMat;
    var gm = o.glassMat || this.glassMat;
    var t = 0.07, fd = 0.16;

    var glass = new THREE.Mesh(new THREE.PlaneGeometry(o.w - 0.05, o.h - 0.05), gm);
    glass.position.set(0, 0, dir * 0.035);
    if (dir < 0) glass.rotation.y = Math.PI;
    g.add(glass);

    g.add(this._box(o.w + t, t, fd, fm, 0, o.h / 2, 0));
    g.add(this._box(o.w + t, t, fd, fm, 0, -o.h / 2, 0));
    g.add(this._box(t, o.h, fd, fm, -o.w / 2, 0, 0));
    g.add(this._box(t, o.h, fd, fm, o.w / 2, 0, 0));
    var nv = o.mullions == null ? 1 : o.mullions;
    for (var k = 1; k <= nv; k++) {
      g.add(this._box(t * 0.72, o.h, fd * 0.8, fm, -o.w / 2 + k * o.w / (nv + 1), 0, 0));
    }
    if (o.mullions !== -1) { // 가로 창틀 1개
      g.add(this._box(o.w, t * 0.6, fd * 0.8, fm, 0, 0, 0));
    }
    if (o.railing) {
      var rh = 0.98;
      var baseY = -o.h / 2;
      var rw = o.w + 0.28, rd = 0.44;
      var rm = this.railingMat;
      var rz = dir * (rd / 2 - 0.08);
      g.add(this._box(rw, 0.07, rd, rm, 0, baseY - 0.035, rz));
      g.add(this._box(rw, 0.055, 0.055, rm, 0, baseY + rh, rz));
      g.add(this._box(rw, 0.04, 0.04, rm, 0, baseY + rh * 0.5, rz));
      g.add(this._box(0.055, rh, 0.055, rm, -rw / 2 + 0.035, baseY + rh / 2, rz));
      g.add(this._box(0.055, rh, 0.055, rm, rw / 2 - 0.035, baseY + rh / 2, rz));
      var nb = Math.max(4, Math.round(rw / 0.17));
      for (var b = 1; b < nb; b++) {
        g.add(this._box(0.026, rh - 0.09, 0.026, rm, -rw / 2 + b * rw / nb, baseY + rh / 2, rz));
      }
    }
    g.position.set(o.x, o.y, o.z);
    parent.add(g);
    return g;
  };

  /* ---------- 건물 전체 조립 ---------- */

  Building3D.prototype._buildBuilding = function () {
    var self = this;
    var root = new THREE.Group();
    this.buildingRoot = root;
    this.scene.add(root);

    this.floorGroups = [];
    for (var f = 0; f < NF; f++) {
      var fg = new THREE.Group();
      fg.userData.floorBase = f * FH;
      root.add(fg);
      this.floorGroups.push(fg);
    }

    this._buildFloor1();
    this._buildUpperFloor(2);
    this._buildUpperFloor(3);
    this._buildFloor4();

    // 벽돌벽을 받치는 바닥 기단
    var plinth = this._box(W + 0.1, 0.5, D + 0.1, this.concreteMat, 0, -0.26, 0);
    this.scene.add(plinth);
  };

  Building3D.prototype._buildFloor1 = function () {
    var g = this.floorGroups[0];

    /* ===== 정면(+Z) 1층: 필로티 + 상가 THE LX ===== */
    // 필로티 (x -5.6 .. -2.2)
    var px0 = -hw, px1 = -2.2;
    // 내부 바닥
    g.add(this._box(px1 - px0, 0.08, 4.9, this.concreteMat, (px0 + px1) / 2, 0.04, 1.85));
    // 주차 구획선
    for (var i = 0; i < 3; i++) {
      var lx = px0 + 0.55 + i * 1.62;
      var line = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 3.9), new THREE.MeshBasicMaterial({ color: 0xe8e6df }));
      line.rotation.x = -Math.PI / 2;
      line.position.set(lx, 0.086, 2.0);
      g.add(line);
    }
    // 뒤쪽 벽 · 왼쪽 벽 · 천장
    var pilBack = this._brickBox(px1 - px0 + 0.1, FH, 0.26); pilBack.position.set((px0 + px1) / 2, FH / 2, -0.75); g.add(pilBack);
    g.add(this._box(0.24, FH, 4.7, this.trimMat, px0 + 0.12, FH / 2, 1.9));
    g.add(this._box(px1 - px0, 0.2, 5.0, this.concreteMat, (px0 + px1) / 2, FH - 0.1, 1.8));
    // 기둥 (필로티/상가 경계)
    var pillar = this._brickBox(0.58, FH, 0.62); pillar.position.set(-1.92, FH / 2, hd - 0.31); g.add(pillar);
    // 상단 검은 차양 띠 (필로티 위)
    g.add(this._box(px1 - px0 + 0.66, 0.5, 0.34, this.darkMat, (px0 + px1) / 2 + 0.33, 2.8, hd - 0.17));
    // 임대문의 흰 간판
    var lease = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.6), this.leaseSignMat);
    lease.position.set(-2.72, 2.78, hd + 0.012);
    g.add(lease);
    // 도로명주소판 52 (기둥 앞면)
    var plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.42), this.addrPlateMat);
    plate.position.set(-1.92, 1.85, hd + 0.012);
    g.add(plate);

    // 상가 THE LX (x -1.63 .. 5.6)
    var sx0 = -1.63, sx1 = hw;
    // 유리문 뒤 인테리어
    g.add(this._box(sx1 - sx0 - 0.2, 0.06, 4.35, this.woodMat, (sx0 + sx1) / 2, 0.03, 2.05));
    g.add(this._box(sx1 - sx0 - 0.2, 2.5, 0.16, this.darkMat, (sx0 + sx1) / 2, 1.25, -0.05));
    var warmBack = new THREE.Mesh(new THREE.PlaneGeometry(sx1 - sx0 - 0.9, 1.9), this.warmMat);
    warmBack.position.set((sx0 + sx1) / 2, 1.35, 0.04);
    g.add(warmBack);
    g.add(this._box(sx1 - sx0 - 0.2, 0.06, 4.3, this.darkMat, (sx0 + sx1) / 2, 2.52, 2.05));
    for (var li = 0; li < 4; li++) {
      g.add(this._box(0.16, 0.035, 3.5, this.ledMat, sx0 + 1.2 + li * 1.55, 2.47, 2.0));
    }
    // 폴딩도어 유리 (x -1.55 .. 3.45)
    var dx0 = -1.52, dx1 = 3.46;
    var dGlass = new THREE.Mesh(new THREE.PlaneGeometry(dx1 - dx0, 2.34), this.storeGlassMat);
    dGlass.position.set((dx0 + dx1) / 2, 1.32, hd - 0.1);
    g.add(dGlass);
    // 폴딩도어 검은 프레임
    var nPanel = 6, pw = (dx1 - dx0) / nPanel;
    for (var p = 0; p <= nPanel; p++) {
      g.add(this._box(0.085, 2.46, 0.16, this.frameMat, dx0 + p * pw, 1.29, hd - 0.06));
    }
    g.add(this._box(dx1 - dx0 + 0.1, 0.1, 0.18, this.frameMat, (dx0 + dx1) / 2, 2.5, hd - 0.06));
    g.add(this._box(dx1 - dx0 + 0.1, 0.12, 0.18, this.frameMat, (dx0 + dx1) / 2, 0.14, hd - 0.06));
    for (var f2 = 1; f2 < nPanel; f2++) { // 패널 가운데 얇은 세로살
      g.add(this._box(0.03, 2.3, 0.1, this.frameMat, dx0 + (f2 - 0.5) * pw, 1.32, hd - 0.06));
    }
    // 고정 통유리 (x 3.58 .. 5.22) + 도어 데칼
    var fx0 = 3.58, fx1 = 5.22;
    var fGlass = new THREE.Mesh(new THREE.PlaneGeometry(fx1 - fx0, 2.34), this.storeGlassMat);
    fGlass.position.set((fx0 + fx1) / 2, 1.32, hd - 0.1);
    g.add(fGlass);
    g.add(this._box(0.085, 2.46, 0.16, this.frameMat, fx0, 1.29, hd - 0.06));
    g.add(this._box(0.085, 2.46, 0.16, this.frameMat, fx1, 1.29, hd - 0.06));
    g.add(this._box(fx1 - fx0 + 0.1, 0.1, 0.18, this.frameMat, (fx0 + fx1) / 2, 2.5, hd - 0.06));
    g.add(this._box(fx1 - fx0 + 0.1, 0.12, 0.18, this.frameMat, (fx0 + fx1) / 2, 0.14, hd - 0.06));
    var decal = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), this.decalMat);
    decal.position.set(4.42, 1.08, hd - 0.035);
    g.add(decal);

    // 우측 끝 벽돌 기둥 (x 5.22 .. 5.6) 과 상부 검은 파사드
    var shopCol = this._brickBox(0.44, FH, 0.5); shopCol.position.set(5.44, FH / 2, hd - 0.25); g.add(shopCol);
    g.add(this._box(sx1 - sx0, 0.42, 0.3, this.darkMat, (sx0 + sx1) / 2, 2.84, hd - 0.15));
    // 검은 하부 베이스
    g.add(this._box(0.09, 0.34, 0.16, this.darkMat, dx0 - 0.06, 0.17, hd - 0.06));
    g.add(this._box(sx1 - sx0 + 0.5, 0.16, 0.16, this.darkMat, (sx0 + sx1) / 2, 0.08, hd - 0.04));

    // THE LX 간판 띠
    var signBox = new THREE.Mesh(
      new THREE.BoxGeometry(7.5, 0.56, 0.26),
      [this.darkMat, this.darkMat, this.darkMat, this.darkMat, this.signFrontMat, this.darkMat]
    );
    signBox.position.set(1.96, 2.8, hd + 0.15);
    signBox.castShadow = true;
    g.add(signBox);

    // 우측·좌측 외벽 (1층)
    var w1L = this._brickBox(0.3, FH, D); w1L.position.set(-hw + 0.15, FH / 2, 0); g.add(w1L);
    var w1R = this._brickBox(0.3, FH, D); w1R.position.set(hw - 0.15, FH / 2, 0); g.add(w1R);

    /* ===== 뒷면(-Z) 1층: 통유리 + 벽돌벽 + 간판 ===== */
    // 개구부(로컬 x = world x + hw)
    var backOpen = [
      { x0: 0.7, x1: 2.2, y0: 0.5, y1: 2.42 },     // 오른쪽 어두운 유리
      { x0: 3.2, x1: 4.12, y0: 0.06, y1: 2.36 },    // 어두운 문
      { x0: 6.95, x1: 8.65, y0: 0.45, y1: 2.42 },   // 흰 종이 가린 창 A
      { x0: 8.75, x1: 9.72, y0: 0.06, y1: 2.42 },   // 유리 출입문
      { x0: 9.82, x1: 10.85, y0: 0.45, y1: 2.42 }   // 흰 종이 가린 창 B
    ];
    var bw1 = this._wallWithOpenings(W, FH, 0.3, backOpen);
    bw1.position.set(-hw, 0, -hd + 0.15);
    g.add(bw1);

    var bz = -hd; // 뒷면 바깥
    // 오른쪽 어두운 유리
    this._addWindow(g, { side: 'back', x: -hw + 1.45, y: 1.46, w: 1.46, h: 1.88, z: bz, glassMat: this.glassMat, mullions: 1 });
    // 어두운 문
    this._addWindow(g, { side: 'back', x: -hw + 3.66, y: 1.2, w: 0.86, h: 2.26, z: bz, glassMat: this.darkMat, mullions: 0 });
    // 흰 종이 가린 창 A (에어로케이트) + 유리문 + 창 B
    this._addWindow(g, { side: 'back', x: -hw + 7.8, y: 1.44, w: 1.62, h: 1.92, z: bz, glassMat: this.paperMat, mullions: 1 });
    this._addWindow(g, { side: 'back', x: -hw + 9.235, y: 1.24, w: 0.92, h: 2.3, z: bz, glassMat: this.glassLitMat, mullions: 0 });
    this._addWindow(g, { side: 'back', x: -hw + 10.33, y: 1.44, w: 0.95, h: 1.92, z: bz, glassMat: this.paperMat, mullions: -1 });

    // 뒷면 간판 띠
    var bSign = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 0.52, 0.24),
      [this.darkMat, this.darkMat, this.darkMat, this.darkMat, this.darkMat, this.signBackMat]
    );
    bSign.position.set(1.45, 2.8, -hd - 0.1);
    bSign.castShadow = true;
    g.add(bSign);

    this._addCar(g, -3.65, 1.7);
  };

  Building3D.prototype._addCar = function (parent, x, z) {
    var car = new THREE.Group();
    var body = this._box(1.92, 0.78, 4.55, this.carBodyMat, 0, 0.72, 0);
    car.add(body);
    var hood = this._box(1.86, 0.26, 0.95, this.carBodyMat, 0, 1.14, 1.72);
    car.add(hood);
    var cabin = this._box(1.74, 0.62, 2.6, this.carBodyMat, 0, 1.4, -0.35);
    car.add(cabin);
    // 유리
    car.add(this._box(1.78, 0.42, 2.3, this.carGlassMat, 0, 1.42, -0.35));
    var wind = this._box(1.66, 0.5, 0.05, this.carGlassMat, 0, 1.38, 0.98);
    wind.rotation.x = -0.45; car.add(wind);
    // 바퀴
    var wg = new THREE.CylinderGeometry(0.37, 0.37, 0.26, 18);
    var tireMat = this.tireMat;
    [[-0.96, 1.45], [0.96, 1.45], [-0.96, -1.5], [0.96, -1.5]].forEach(function (p) {
      var w = new THREE.Mesh(wg, tireMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(p[0], 0.37, p[1]);
      w.castShadow = true;
      car.add(w);
    });
    // 전조등
    var hl = new THREE.MeshBasicMaterial({ color: 0xf0f2f6 });
    var hlL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.04), hl); hlL.position.set(-0.62, 1.02, 2.29); car.add(hlL);
    var hlR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.04), hl); hlR.position.set(0.62, 1.02, 2.29); car.add(hlR);
    car.add(this._box(0.6, 0.14, 0.04, this.darkMat, 0, 0.86, 2.29));
    car.position.set(x, 0.08, z);
    parent.add(car);
  };

  Building3D.prototype._buildUpperFloor = function (floorNo) {
    var f = floorNo - 1;
    var g = this.floorGroups[f];
    var base = f * FH;

    /* ===== 정면(+Z) ===== */
    // 창 개구부 (x world -> 로컬 rel = x + hw)
    var frontOpen = [
      { x0: -0.25 + hw, x1: 2.15 + hw, y0: 0.85, y1: 2.7 },     // 우측 큰 창
      { x0: -5.25 + hw, x1: -4.75 + hw, y0: 1.9, y1: 2.32 }     // 왼쪽 좁은 창
    ];
    var fw = this._wallWithOpenings(W, FH, 0.3, frontOpen);
    fw.position.set(-hw, base, hd - 0.15);
    g.add(fw);
    // 큰 창 (난간)
    this._addWindow(g, {
      side: 'front', x: 0.95, y: base + 1.775, w: 2.4, h: 1.85, z: hd,
      railing: true, mullions: 1, glassMat: this.glassLitMat
    });
    // 왼쪽 좁은 창
    this._addWindow(g, {
      side: 'front', x: -5.0, y: base + 2.11, w: 0.5, h: 0.42, z: hd,
      mullions: -1, glassMat: this.glassMat
    });

    /* ===== 뒷면(-Z) ===== */
    var backOpen = [
      { x0: 3.3 + hw, x1: 4.9 + hw, y0: 0.85, y1: 2.7 },        // 왼쪽(=+X) 큰 창 난간
      { x0: 0.8 + hw, x1: 2.0 + hw, y0: 1.45, y1: 2.4 }         // 가운데 창
    ];
    var bw = this._wallWithOpenings(W, FH, 0.3, backOpen);
    bw.position.set(-hw, base, -hd + 0.15);
    g.add(bw);
    this._addWindow(g, {
      side: 'back', x: 4.1, y: base + 1.775, w: 1.6, h: 1.85, z: -hd,
      railing: true, mullions: 1, glassMat: this.glassLitMat
    });
    this._addWindow(g, {
      side: 'back', x: 1.4, y: base + 1.925, w: 1.2, h: 0.95, z: -hd,
      mullions: 1, glassMat: this.glassMat
    });

    /* ===== 계단실 돌출 박스 (x -4.55 .. -2.15) ===== */
    var tx0 = -4.55, tx1 = -2.15, tc = (tx0 + tx1) / 2, tw = tx1 - tx0;
    var towerFront = this._brickBox(tw, FH, 0.4);
    towerFront.position.set(tc, base + FH / 2, hd + 0.2);
    g.add(towerFront);
    var towerBack = this._brickBox(tw, FH, 0.26);
    towerBack.position.set(tc, base + FH / 2, -hd - 0.13);
    g.add(towerBack);
    // 흰 세로 트림 (박스 오른쪽 모서리)
    g.add(this._box(0.2, FH, 0.12, this.trimMat, tx1 - 0.1, base + FH / 2, hd + 0.42));
    // 박스 작은 창 (정면): 가로 창 + 작은 사각 창
    this._addWindow(g, { side: 'front', x: tc - 0.45, y: base + 2.02, w: 0.66, h: 0.36, z: hd + 0.4, mullions: -1, glassMat: this.glassMat });
    this._addWindow(g, { side: 'front', x: tc + 0.55, y: base + 1.9, w: 0.52, h: 0.56, z: hd + 0.4, mullions: -1, glassMat: this.glassLitMat });
    // 박스 뒷면 창
    this._addWindow(g, { side: 'back', x: tc + 0.35, y: base + 1.9, w: 0.56, h: 0.6, z: -hd - 0.26, mullions: -1, glassMat: this.glassMat });

    /* ===== 측면 ===== */
    var wuL = this._brickBox(0.3, FH, D); wuL.position.set(-hw + 0.15, base + FH / 2, 0); g.add(wuL);
    var wuR = this._brickBox(0.3, FH, D); wuR.position.set(hw - 0.15, base + FH / 2, 0); g.add(wuR);
    // 오른쪽(+X) 측면 작은 창
    var sw = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.05), this.glassMat);
    sw.rotation.y = Math.PI / 2;
    sw.position.set(hw + 0.02, base + 1.9, -2.35);
    g.add(sw);
    g.add(this._box(0.06, 1.15, 0.09, this.frameMat, hw + 0.03, base + 1.9, -1.85));
    g.add(this._box(0.06, 1.15, 0.09, this.frameMat, hw + 0.03, base + 1.9, -2.85));
    g.add(this._box(0.06, 0.09, 1.1, this.frameMat, hw + 0.03, base + 2.46, -2.35));
    g.add(this._box(0.06, 0.09, 1.1, this.frameMat, hw + 0.03, base + 1.34, -2.35));

    // 에어컨 실외기 (측면, 2층·3층에 하나씩)
    if (floorNo === 2 || floorNo === 3) {
      var ac = new THREE.Group();
      ac.add(this._box(0.34, 0.64, 0.88, this.acMat, 0, 0, 0));
      var grille = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), this.darkMat);
      grille.rotation.y = Math.PI / 2;
      grille.position.set(0.175, 0, 0);
      ac.add(grille);
      ac.add(this._box(0.06, 0.05, 0.8, this.railingMat, -0.1, -0.36, 0));
      ac.position.set(hw + 0.19, base + 0.75, -1.0);
      g.add(ac);
    }

    // 층 바닥 슬래브 (분해 보기에서 판처럼 보이게)
    g.add(this._box(W - 0.08, 0.16, D - 0.08, this.floorMat, 0, base + 0.08, 0));
  };

  Building3D.prototype._buildFloor4 = function () {
    var g = this.floorGroups[3];
    var base = 3 * FH;        // 9.15
    var wallTopLeft = base + 2.35; // 11.5 (왼쪽 윙 벽 상단)

    /* ===== 정면(+Z) ===== */
    // 왼쪽 윙(낮은 벽)
    var lwW = (-2.15) - (-hw); // -2.15 .. -5.6 => 3.45
    var openLeft = [{ x0: -5.25 + hw, x1: -4.75 + hw, y0: 1.35, y1: 2.15 }];
    var lwWall = this._wallWithOpenings(lwW, 2.35, 0.3, openLeft);
    lwWall.position.set(-hw, base, hd - 0.15);
    g.add(lwWall);
    this._addWindow(g, { side: 'front', x: -5.0, y: base + 1.75, w: 0.42, h: 0.72, z: hd, mullions: -1, glassMat: this.glassMat });

    // 오른쪽 몸체(전체 높이)
    var rx0 = -2.15, rx1 = hw;
    var rw = rx1 - rx0;
    // rWall 은 local x 0 = world rx0(-2.15). 4층 가로 창 world x 0.1..2.85 → local 2.25..5.0
    var openRight = [{ x0: 0.1 - rx0, x1: 2.85 - rx0, y0: 0.85, y1: 1.6 }];
    var rWall = this._wallWithOpenings(rw, FH, 0.3, openRight);
    rWall.position.set(rx0, base, hd - 0.15);
    g.add(rWall);
    this._addWindow(g, {
      side: 'front', x: 1.475, y: base + 1.225, w: 2.75, h: 0.75, z: hd,
      railing: true, mullions: 3, glassMat: this.glassLitMat
    });

    /* ===== 뒷면(-Z) ===== */
    // 왼쪽 윙 뒷면
    var lwBack = this._wallWithOpenings(lwW, 2.35, 0.3, []);
    lwBack.position.set(-hw, base, -hd + 0.15);
    g.add(lwBack);
    // 오른쪽 몸체 뒷면: 4층 가로 창 (world x -2.5..0.3 → rel x 3.1..5.9), 작은 창 (x 3.0..4.1)
    // rBack 도 local x 0 = world rx0(-2.15). 가로 창 world -1.6..1.15 → local 0.55..3.3 / 작은 창 world 3.0..4.1 → local 5.15..6.25
    var openBack4 = [
      { x0: -1.6 - rx0, x1: 1.15 - rx0, y0: 0.85, y1: 1.6 },
      { x0: 3.0 - rx0, x1: 4.1 - rx0, y0: 1.35, y1: 2.15 }
    ];
    var rBack = this._wallWithOpenings(rw, FH, 0.3, openBack4);
    rBack.position.set(rx0, base, -hd + 0.15);
    g.add(rBack);
    this._addWindow(g, {
      side: 'back', x: -0.225, y: base + 1.225, w: 2.75, h: 0.75, z: -hd,
      railing: true, mullions: 3, glassMat: this.glassLitMat
    });
    this._addWindow(g, { side: 'back', x: 3.55, y: base + 1.75, w: 1.05, h: 0.78, z: -hd, mullions: 1, glassMat: this.glassMat });

    /* ===== 계단실 박스 4층 + 박공 지붕 ===== */
    var tx0 = -4.55, tx1 = -2.15, tc = (tx0 + tx1) / 2, tw = tx1 - tx0;
    var towerFront = this._brickBox(tw, FH, 0.4);
    towerFront.position.set(tc, base + FH / 2, hd + 0.2);
    g.add(towerFront);
    var towerBack = this._brickBox(tw, FH, 0.26);
    towerBack.position.set(tc, base + FH / 2, -hd - 0.13);
    g.add(towerBack);
    g.add(this._box(0.2, FH, 0.12, this.trimMat, tx1 - 0.1, base + FH / 2, hd + 0.42));
    // 4층 박스 창: 가로 창(왼쪽) + 좁은 세로 창(오른쪽)
    this._addWindow(g, { side: 'front', x: tc - 0.55, y: base + 1.5, w: 0.62, h: 0.36, z: hd + 0.4, mullions: -1, glassMat: this.glassMat });
    this._addWindow(g, { side: 'front', x: tc + 0.72, y: base + 1.9, w: 0.34, h: 1.1, z: hd + 0.4, mullions: -1, glassMat: this.glassMat });
    this._addWindow(g, { side: 'back', x: tc + 0.35, y: base + 1.75, w: 0.52, h: 0.62, z: -hd - 0.26, mullions: -1, glassMat: this.glassMat });

    /* ===== 측면 ===== */
    var w4L = this._brickBox(0.3, 2.35, D); w4L.position.set(-hw + 0.15, base + 2.35 / 2, 0); g.add(w4L);
    var w4R = this._brickBox(0.3, FH, D); w4R.position.set(hw - 0.15, base + FH / 2, 0); g.add(w4R);
    g.add(this._box(W - 0.08, 0.16, D - 0.08, this.floorMat, 0, base + 0.08, 0));

    /* ===== 지붕 (비대칭 경사 + 박공) ===== */
    var self = this;
    var zFrontRoof = hd + 0.35, zBackRoof = -hd - 0.35;
    var roofDepth = D + 0.9;

    // 1) 왼쪽 윙: 위로 갈수록 오른쪽(계단실)로 솟는 삼각 박공 벽 + 경사 지붕
    g.add(this._extrudeBrick([[-hw, wallTopLeft], [-2.15, wallTopLeft], [-2.15, base + FH - 0.1]], zBackRoof, zFrontRoof));
    g.add(this._slopedSlab(-hw - 0.2, wallTopLeft + 0.05, -2.15 + 0.05, base + FH - 0.02, 0, roofDepth, 0.16));

    // 2) 오른쪽 몸체: 왼쪽(계단실)이 높고 오른쪽으로 완만하게 내려가는 사각 박공 벽 + 지붕
    g.add(this._extrudeBrick([[rx0, base + FH], [hw, base + FH], [hw, base + FH + 0.32], [rx0, base + FH + 0.85]], zBackRoof, zFrontRoof));
    g.add(this._slopedSlab(rx0, base + FH + 0.87, hw + 0.28, base + FH + 0.34, 0, roofDepth, 0.16));

    // 3) 계단실 박스: 위로 솟는 작은 박공 지붕 (앞뒤로 삼각형 박공면)
    var towerTop = base + FH;           // 12.2
    var peakX = tc - 0.15, peakY = towerTop + 1.15;
    g.add(this._extrudeBrick([[tx0, towerTop], [tx1, towerTop], [peakX, peakY]], zBackRoof + 0.02, zFrontRoof - 0.02));
    g.add(this._slopedSlab(tx0 - 0.28, towerTop + 0.02, peakX, peakY + 0.03, 0, roofDepth - 0.18, 0.16));
    g.add(this._slopedSlab(peakX, peakY + 0.03, tx1 + 0.28, towerTop + 0.02, 0, roofDepth - 0.18, 0.16));
    // 꼭대기 처마 캡
    g.add(this._box(0.34, 0.12, roofDepth - 0.2, this.roofMat, tx0 - 0.26, towerTop + 0.02, 0));
    g.add(this._box(0.34, 0.12, roofDepth - 0.2, this.roofMat, tx1 + 0.26, towerTop + 0.02, 0));

    // 지붕 위 작은 배기통
    var vent = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 12), this.roofMat); vent.position.set(3.6, base + FH + 0.95, -2.0); g.add(vent);
  };

  Building3D.prototype._slopedSlab = function (x0, y0, x1, y1, zCenter, depth, thick) {
    var dx = x1 - x0, dy = y1 - y0;
    var L = Math.hypot(dx, dy) + 0.3;
    var ang = Math.atan2(dy, dx);
    var m = new THREE.Mesh(new THREE.BoxGeometry(L, thick, depth), this.roofMat);
    m.castShadow = true; m.receiveShadow = true;
    var inv = 1 / Math.hypot(dx, dy);
    var nx = -dy * inv * (thick * 0.5 + 0.02);
    var ny = dx * inv * (thick * 0.5 + 0.02);
    m.position.set((x0 + x1) / 2 + nx, (y0 + y1) / 2 + ny, zCenter);
    m.rotation.z = ang;
    return m;
  };

  /* ---------- 주변 경관 ---------- */

  Building3D.prototype._buildSurroundings = function () {
    var s = new THREE.Group();
    this.scene.add(s);

    // 기본 지면
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: 0xb4ac9b, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    ground.receiveShadow = true;
    s.add(ground);

    // 보도 (앞: 죽동로279번길 쪽, 뒤: 공원 쪽)
    var paveTex = makeTex(pavingCanvas());
    paveTex.wrapS = THREE.RepeatWrapping; paveTex.wrapT = THREE.RepeatWrapping;
    function walkway(zCenter, depth, color) {
      var t = paveTex.clone(); t.needsUpdate = true; t.repeat.set(44, Math.max(1, Math.round(depth)));
      var m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, color: color || 0xffffff });
      var p = new THREE.Mesh(new THREE.PlaneGeometry(70, depth), m);
      p.rotation.x = -Math.PI / 2;
      p.position.set(0, 0.045, zCenter);
      p.receiveShadow = true;
      s.add(p);
    }
    walkway(hd + 0.75, 1.5);          // 앞 보도  z 4.3..5.8
    walkway(-hd - 0.95, 1.9);         // 뒤 보도/공원 산책로 z -4.3..-6.2

    // 앞 도로 (죽동로279번길)
    var roadZ = 5.8 + 3.4;            // 도로 중심 z=9.2, 폭 6.8
    var road = new THREE.Mesh(new THREE.PlaneGeometry(90, 6.8), new THREE.MeshStandardMaterial({ color: 0x50545a, roughness: 0.96 }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.02, roadZ);
    road.receiveShadow = true;
    s.add(road);
    // 도로 경계선·중앙선
    var lineMat = new THREE.MeshBasicMaterial({ color: 0xe8e8e4 });
    var yl = new THREE.MeshBasicMaterial({ color: 0xe3b53a });
    var e1 = new THREE.Mesh(new THREE.PlaneGeometry(90, 0.14), lineMat);
    e1.rotation.x = -Math.PI / 2; e1.position.set(0, 0.035, 6.0); s.add(e1);
    var e2 = new THREE.Mesh(new THREE.PlaneGeometry(90, 0.14), lineMat);
    e2.rotation.x = -Math.PI / 2; e2.position.set(0, 0.035, 12.4); s.add(e2);
    for (var x = -40; x <= 40; x += 4) {
      var d = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.14), yl);
      d.rotation.x = -Math.PI / 2; d.position.set(x, 0.035, roadZ); s.add(d);
    }
    // 횡단보도 (왼쪽)
    for (var k = 0; k < 5; k++) {
      var stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 6.4), lineMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(-13 + k * 0.95, 0.036, roadZ);
      s.add(stripe);
    }
    // 연석
    s.add(this._box(90, 0.14, 0.18, this.concreteMat, 0, 0.07, 5.72));
    s.add(this._box(90, 0.14, 0.18, this.concreteMat, 0, 0.07, 12.68));

    // 뒤 공원 잔디
    var lawn = new THREE.Mesh(new THREE.PlaneGeometry(90, 14), new THREE.MeshStandardMaterial({ color: 0x7d9c55, roughness: 1 }));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, 0.03, -6.3 - 7);
    lawn.receiveShadow = true;
    s.add(lawn);
    s.add(this._box(90, 0.14, 0.18, this.concreteMat, 0, 0.07, -6.28));

    // 나무
    this._tree(s, -8.4, 7.0, 1.0);
    this._tree(s, 8.8, 7.0, 1.05);
    this._tree(s, -6.4, -7.0, 1.2);
    this._tree(s, -1.9, -8.6, 1.05);
    this._tree(s, 6.4, -7.0, 1.15);

    // 벤치 (뒤 공원 산책로)
    this._bench(s, -3.1, -5.35, 0);
    this._bench(s, 2.2, -5.35, 0);

    // 덤불
    this._bush(s, -6.4, -5.2, 0.75);
    this._bush(s, 6.5, -5.2, 0.8);
    this._bush(s, -4.5, -4.95, 0.5);
    this._bush(s, 4.4, -4.95, 0.55);

    // 소화전 (앞 보도)
    this._hydrant(s, -7.6, 5.15);
  };

  Building3D.prototype._tree = function (parent, x, z, sc) {
    var g = new THREE.Group();
    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * sc, 0.19 * sc, 3.1 * sc, 10), new THREE.MeshStandardMaterial({ color: 0x5a4634, roughness: 0.95 }));
    trunk.position.y = 1.55 * sc; trunk.castShadow = true;
    g.add(trunk);
    var cols = [0x5c8a36, 0x6f9c40, 0x4c782c, 0x7ea848];
    var blobs = [[0, 3.7, 0, 1.55], [0.75, 4.3, 0.3, 1.2], [-0.7, 4.2, -0.25, 1.25], [0.15, 5.1, -0.15, 1.15], [-0.2, 4.4, 0.7, 1.0]];
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      var mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(b[3] * sc, 1), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.9, flatShading: true }));
      mesh.position.set(b[0] * sc, b[1] * sc, b[2] * sc);
      mesh.castShadow = true;
      g.add(mesh);
    }
    g.position.set(x, 0.04, z);
    parent.add(g);
  };

  Building3D.prototype._bench = function (parent, x, z) {
    var g = new THREE.Group();
    var wood = new THREE.MeshStandardMaterial({ color: 0x6f5237, roughness: 0.85 });
    var iron = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.6, metalness: 0.5 });
    g.add(this._box(1.7, 0.08, 0.48, wood, 0, 0.46, 0));
    g.add(this._box(1.7, 0.42, 0.07, wood, 0, 0.78, -0.24));
    g.add(this._box(0.08, 0.46, 0.44, iron, -0.72, 0.23, 0));
    g.add(this._box(0.08, 0.46, 0.44, iron, 0.72, 0.23, 0));
    g.add(this._box(0.06, 0.42, 0.06, iron, -0.72, 0.68, -0.24));
    g.add(this._box(0.06, 0.42, 0.06, iron, 0.72, 0.68, -0.24));
    g.position.set(x, 0.04, z);
    parent.add(g);
  };

  Building3D.prototype._bush = function (parent, x, z, r) {
    var m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: 0x557a3c, roughness: 0.95, flatShading: true }));
    m.position.set(x, r * 0.55, z);
    m.scale.y = 0.62;
    m.castShadow = true;
    parent.add(m);
  };

  Building3D.prototype._hydrant = function (parent, x, z) {
    var g = new THREE.Group();
    var red = new THREE.MeshStandardMaterial({ color: 0xc42a24, roughness: 0.6, metalness: 0.2 });
    var body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.72, 14), red);
    body.position.y = 0.36; body.castShadow = true; g.add(body);
    var cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), red);
    cap.position.y = 0.76; g.add(cap);
    var nub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 10), red);
    nub.rotation.z = Math.PI / 2; nub.position.y = 0.5; g.add(nub);
    g.position.set(x, 0.04, z);
    parent.add(g);
  };

  /* ---------- 호실 블록 ---------- */

  Building3D.prototype.setRooms = function (rooms) {
    var sig = rooms.map(function (r) { return r.id + '@' + r.floor; }).join('|');
    this._rooms = rooms;
    if (sig !== this.roomSig) {
      this.roomSig = sig;
      this._rebuildRooms();
    } else {
      this._refreshRoomVisuals();
    }
  };

  Building3D.prototype._clearRoomMeshes = function () {
    var self = this;
    this.roomMeshes.forEach(function (m) {
      if (m.parent) m.parent.remove(m);
      if (m.geometry) m.geometry.dispose();
      if (m.material) m.material.dispose();
      if (m.userData.edges) { m.userData.edges.geometry.dispose(); m.userData.edges.material.dispose(); }
      if (m.userData.label) { m.userData.label.material.map.dispose(); m.userData.label.material.dispose(); }
    });
    this.roomMeshes = [];
    this.roomById = {};
  };

  Building3D.prototype._rebuildRooms = function () {
    var self = this;
    this._clearRoomMeshes();
    var rooms = this._rooms || [];

    // 층별 그룹화 (입력 순서 유지)
    var byFloor = { 1: [], 2: [], 3: [], 4: [] };
    rooms.forEach(function (r) {
      var fl = Math.max(1, Math.min(NF, parseInt(r.floor, 10) || 1));
      byFloor[fl].push(r);
    });

    Object.keys(byFloor).forEach(function (flKey) {
      var fl = parseInt(flKey, 10);
      var list = byFloor[fl];
      if (!list.length) return;
      var n = list.length;
      var x0, x1, z0, z1;
      if (fl === 1) { x0 = -1.45; x1 = hw - 0.5; z0 = -hd + 0.55; z1 = hd - 0.6; }
      else { x0 = -hw + 0.5; x1 = hw - 0.5; z0 = -hd + 0.55; z1 = hd - 0.55; }
      var cols = n <= 1 ? 1 : (n === 2 ? 2 : (n === 3 ? 3 : (n === 4 ? 2 : Math.ceil(Math.sqrt(n)))));
      var rows = Math.ceil(n / cols);
      var base = (fl - 1) * FH;
      var yBottom = base + 0.3, yTop = base + FH - 0.35;
      var cy = (yBottom + yTop) / 2, hY = yTop - yBottom;

      list.forEach(function (r, idx) {
        var c = idx % cols, rw = Math.floor(idx / cols);
        var cellW = (x1 - x0) / cols, cellD = (z1 - z0) / rows;
        var bx0 = x0 + c * cellW + 0.1, bx1 = x0 + (c + 1) * cellW - 0.1;
        var bz0 = z0 + rw * cellD + 0.1, bz1 = z0 + (rw + 1) * cellD - 0.1;
        var bw = bx1 - bx0, bd = bz1 - bz0;
        var color = RENT_COLORS[r.rentType] != null ? RENT_COLORS[r.rentType] : 0x94a3b8;

        var mat = new THREE.MeshStandardMaterial({
          color: color, transparent: true, opacity: 0.6, roughness: 0.65, metalness: 0.05,
          emissive: color, emissiveIntensity: 0.25, depthWrite: false
        });
        var mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, hY, bd), mat);
        mesh.position.set((bx0 + bx1) / 2, cy, (bz0 + bz1) / 2);
        mesh.userData.room = r;
        mesh.renderOrder = 5;

        // 외곽선
        var edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(mesh.geometry),
          new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })
        );
        edges.renderOrder = 6;
        mesh.add(edges);
        mesh.userData.edges = edges;

        // 라벨 스프라이트
        var label = this._makeLabel(r);
        label.position.set(0, hY / 2 + 0.5, 0);   // mesh 로컬 좌표 (호실 블록 윗면 위)
        mesh.add(label);
        mesh.userData.label = label;

        this.floorGroups[fl - 1].add(mesh);
        this.roomMeshes.push(mesh);
        this.roomById[r.id] = mesh;
      }, this);
    }, this);

    this._applyRoomState();
  };

  Building3D.prototype._refreshRoomVisuals = function () {
    var self = this;
    (this._rooms || []).forEach(function (r) {
      var mesh = self.roomById[r.id];
      if (!mesh) return;
      var color = RENT_COLORS[r.rentType] != null ? RENT_COLORS[r.rentType] : 0x94a3b8;
      mesh.material.color.setHex(color);
      mesh.material.emissive.setHex(color);
      // 라벨 갱신
      var old = mesh.userData.label;
      if (old) {
        var nl = self._makeLabel(r);
        nl.position.copy(old.position);
        mesh.remove(old);
        old.material.map.dispose(); old.material.dispose();
        mesh.add(nl);
        mesh.userData.label = nl;
      }
    });
    this._applyRoomState();
  };

  Building3D.prototype._makeLabel = function (r) {
    var info = { t1: r.name || '호실', t2: '', color: '#cbd5e1' };
    if (this.options.labelFor) {
      var got = this.options.labelFor(r);
      if (got) info = got;
    }
    var c = mkCanvas(512, 168);
    var g = c.getContext('2d');
    g.clearRect(0, 0, 512, 168);
    roundRect(g, 10, 14, 492, 140, 34);
    g.fillStyle = 'rgba(12,17,25,0.88)'; g.fill();
    g.lineWidth = 5; g.strokeStyle = info.color || '#cbd5e1'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff'; g.font = '700 58px ' + FONT;
    g.fillText(String(info.t1).slice(0, 14), 256, 62);
    g.fillStyle = info.color || '#cbd5e1'; g.font = '600 40px ' + FONT;
    g.fillText(String(info.t2).slice(0, 24), 256, 118);
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 2;
    var mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    var sp = new THREE.Sprite(mat);
    sp.scale.set(2.9, 0.95, 1);
    sp.renderOrder = 30;
    return sp;
  };

  /* ---------- 상태(선택/모드/층/시점) ---------- */

  Building3D.prototype._applyRoomState = function () {
    var sel = this.selectedId, ff = this.floorFilter, mode = this.mode;
    this.roomMeshes.forEach(function (m) {
      var r = m.userData.room;
      var isSel = r.id === sel;
      var floorOk = !ff || (parseInt(r.floor, 10) || 1) === ff;
      var vis = true, op = 0.6, depthTest = true, ro = 5;
      if (mode === 'solid') {
        if (isSel) { vis = true; op = 0.42; depthTest = false; ro = 18; } else { vis = false; }
      } else if (mode === 'xray') {
        vis = isSel || floorOk;
        op = isSel ? 0.8 : 0.55;
      } else { // explode
        vis = isSel || floorOk;
        op = isSel ? 0.88 : 0.68;
      }
      m.visible = vis;
      if (vis) {
        m.renderOrder = ro;
        m.material.opacity = op;
        m.material.depthTest = depthTest;
        m.material.depthWrite = false;
        m.material.emissiveIntensity = isSel ? 0.7 : 0.24;
      }
      var e = m.userData.edges;
      if (e) {
        e.visible = vis;
        e.material.color.setHex(isSel ? 0xffe066 : 0xffffff);
        e.material.opacity = isSel ? 1.0 : 0.55;
        e.material.depthTest = depthTest;
        e.renderOrder = ro + 1;
      }
      var l = m.userData.label;
      if (l) {
        l.visible = isSel || (((mode === 'xray' || mode === 'explode') && floorOk));
      }
    });
  };

  Building3D.prototype._applyModeToMaterials = function () {
    var xray = this.mode === 'xray';
    this.buildingMats.forEach(function (m) {
      var u = m.userData._x;
      if (xray) {
        m.transparent = true;
        m.opacity = u.op;
        m.depthWrite = false;
      } else {
        m.transparent = u.baseTransparent;
        m.opacity = u.baseOpacity;
        m.depthWrite = u.baseDepthWrite;
      }
      m.needsUpdate = true;
    });
    this.sun.castShadow = this.mode !== 'xray';
  };

  Building3D.prototype.setMode = function (mode) {
    if (mode !== 'solid' && mode !== 'xray' && mode !== 'explode') return;
    this.mode = mode;
    this._applyModeToMaterials();
    this.explodeTarget = mode === 'explode' ? 2.35 : 0;
    if (mode === 'explode') {
      /* 층이 위로 벌어지므로 전체가 보이도록 카메라를 살짝 뒤로 뺌 */
      var off = this.camera.position.clone().sub(this.controls.target);
      var dist = off.length();
      if (dist < 36) {
        off.setLength(36);
        var t = this.controls.target.clone();
        t.y += 2.5;
        var p = t.clone().add(off);
        this._tweenTo([p.x, p.y, p.z], [t.x, t.y, t.z], 650);
      }
    }
    this._applyRoomState();
  };

  Building3D.prototype.setFloorFilter = function (fl) {
    this.floorFilter = parseInt(fl, 10) || 0;
    this._applyRoomState();
  };

  Building3D.prototype.select = function (id) {
    this.selectedId = id || null;
    this._applyRoomState();
  };

  Building3D.prototype.setPreset = function (name) {
    var presets = {
      front: { pos: [0, 8.6, 31.5], target: [0, 7.1, 0] },
      back: { pos: [0, 8.6, -31.5], target: [0, 7.1, 0] },
      aerial: { pos: [0.01, 36, 17], target: [0, 3.5, 0] },
      iso: { pos: [13.5, 12, 24], target: [0, 6.4, 0] }
    };
    var p = presets[name] || presets.iso;
    this._tweenTo(p.pos, p.target, 750);
  };

  Building3D.prototype._tweenTo = function (pos, target, ms) {
    this.tween = {
      t0: performance.now(), dur: ms || 700,
      fromPos: this.camera.position.clone(), toPos: new THREE.Vector3(pos[0], pos[1], pos[2]),
      fromTarget: this.controls.target.clone(), toTarget: new THREE.Vector3(target[0], target[1], target[2])
    };
  };

  Building3D.prototype._pick = function (clientX, clientY) {
    var rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    var candidates = this.roomMeshes;
    if (this.mode !== 'solid') {
      candidates = this.roomMeshes.filter(function (m) { return m.visible; });
    }
    var hits = this.raycaster.intersectObjects(candidates, false);
    for (var i = 0; i < hits.length; i++) {
      var m = hits[i].object;
      if (m.userData && m.userData.room) return m.userData.room;
    }
    return null;
  };

  Building3D.prototype._bindEvents = function () {
    var self = this;
    var canvas = this.canvas;

    canvas.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' && e.isPrimary === false) { self._pointer.down = false; return; }
      self._pointer.down = true;
      self._pointer.x = e.clientX; self._pointer.y = e.clientY;
      self._pointer.t = performance.now(); self._pointer.dragged = false;
    });

    canvas.addEventListener('pointermove', function (e) {
      var p = self._pointer;
      if (p.down) {
        if (Math.abs(e.clientX - p.x) > 6 || Math.abs(e.clientY - p.y) > 6) p.dragged = true;
        return;
      }
      if (e.pointerType === 'touch') return;
      var now = performance.now();
      if (now - self._hoverAt < 70) return;
      self._hoverAt = now;
      var room = self._pick(e.clientX, e.clientY);
      canvas.style.cursor = room ? 'pointer' : 'grab';
      if (self.options.onHover) self.options.onHover(room ? room.id : null, e.clientX, e.clientY);
    });

    canvas.addEventListener('pointerup', function (e) {
      var p = self._pointer;
      if (!p.down) return;
      p.down = false;
      if (e.pointerType === 'touch' && e.isPrimary === false) return;
      var dt = performance.now() - p.t;
      if (p.dragged || dt > 650) return;
      var room = self._pick(e.clientX, e.clientY);
      if (self.options.onSelect) self.options.onSelect(room ? room.id : null);
    });

    canvas.addEventListener('pointerleave', function () {
      if (self.options.onHover) self.options.onHover(null, 0, 0);
    });

    canvas.addEventListener('pointercancel', function () { self._pointer.down = false; });

    this.controls.addEventListener('start', function () { self.tween = null; });

    // 리사이즈
    this._onResize = function () {
      var w = self.container.clientWidth || 800;
      var h = self.container.clientHeight || 520;
      self.camera.aspect = w / h;
      self.camera.updateProjectionMatrix();
      self.renderer.setSize(w, h);
    };
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(this._onResize);
      this._ro.observe(this.container);
    }
    window.addEventListener('resize', this._onResize);
  };

  Building3D.prototype.start = function () {
    var self = this;
    if (this._raf) return;
    var last = performance.now();
    function frame(now) {
      self._raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // 카메라 트윈
      if (self.tween) {
        var tw = self.tween;
        var k = Math.min(1, (now - tw.t0) / tw.dur);
        var e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        self.camera.position.lerpVectors(tw.fromPos, tw.toPos, e);
        self.controls.target.lerpVectors(tw.fromTarget, tw.toTarget, e);
        if (k >= 1) self.tween = null;
      }

      // 층 분해 애니메이션
      if (Math.abs(self.explodeGap - self.explodeTarget) > 0.005) {
        self.explodeGap += (self.explodeTarget - self.explodeGap) * Math.min(1, dt * 7);
        for (var i = 0; i < self.floorGroups.length; i++) {
          self.floorGroups[i].position.y = i * self.explodeGap;
        }
      }

      self.controls.update();
      self.renderer.render(self.scene, self.camera);
    }
    this._raf = requestAnimationFrame(frame);
  };

  Building3D.RENT_TYPES = RENT_TYPES;
  Building3D.RENT_COLORS = RENT_COLORS;
  window.Building3D = Building3D;
})();

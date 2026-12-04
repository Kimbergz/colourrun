/* Hero3D — spinning 3D medal and race tee for Warna-Warni ASPutra.
   Needs window.THREE (r158 UMD). Usage: Hero3D.mount(canvas, 'medal'|'shirt', urls, opts) -> {dispose()} */
(function () {
  var TURN_SECONDS = 7;

  function b64ToArray(str, Type) {
    var bin = atob(str), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Type(bytes.buffer);
  }

  function makeEnv(renderer) {
    var T = THREE, scene = new T.Scene();
    var geo = new T.SphereGeometry(10, 32, 16), cols = [], p = geo.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var t = (p.getY(i) / 10 + 1) / 2, c = new T.Color().setRGB(0.10 + 0.85 * t, 0.10 + 0.80 * t, 0.14 + 0.72 * t);
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    scene.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    function box(x, y, z, w, h, col, k) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m);
    }
    box(0, 6, 6, 8, 3, '#ffffff', 1.5);     // key softbox
    box(-7, 1, 2, 3, 6, '#ffe9c2', 1.8);    // warm side strip
    box(7, 2, -2, 3, 6, '#cfe0ff', 1.6);    // cool rim
    var pm = new T.PMREMGenerator(renderer), rt = pm.fromScene(scene, 0.035);
    pm.dispose();
    return rt.texture;
  }

  function loadTex(loader, url, srgb) {
    return new Promise(function (res, rej) {
      loader.load(url, function (t) { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }, undefined, rej);
    });
  }

  function buildMedal(data, tex) {
    var T = THREE, shape = new T.Shape(data.outer[0].map(function (p) { return new T.Vector2(p[0], p[1]); }));
    data.holes.forEach(function (h) { shape.holes.push(new T.Path(h.map(function (p) { return new T.Vector2(p[0], p[1]); }))); });
    var depth = 0.05, bevel = 0.009;
    var g = new T.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.006, bevelSegments: 3, curveSegments: 6 });
    var cap = g.groups[0].count / 2;
    g.clearGroups();
    g.addGroup(0, cap, 2);                       // back face
    g.addGroup(cap, cap, 0);                     // front face
    var total = g.attributes.position.count;
    g.addGroup(cap * 2, total - cap * 2, 1);     // edge
    g.scale(data.aspect, 1, 1);
    g.center();
    var gold = new T.Color('#D9B13B');
    var front = new T.MeshStandardMaterial({ map: tex.front, metalnessMap: tex.orm, roughnessMap: tex.orm, bumpMap: tex.bump, bumpScale: 2.2, metalness: 1, roughness: 1, envMapIntensity: 0.85 });
    var edge = new T.MeshStandardMaterial({ color: gold, metalness: 1, roughness: 0.26, envMapIntensity: 1.35 });
    var back = new T.MeshStandardMaterial({ map: tex.back, bumpMap: tex.backBump, bumpScale: 3, color: '#ffffff', metalness: 1, roughness: 0.32, envMapIntensity: 1.3 });
    var mesh = new T.Mesh(g, [front, edge, back]);
    var grp = new T.Group(); grp.add(mesh);
    return { group: grp, height: 1.0 };
  }

  function buildCloth(data, tex) {
    var T = THREE, g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(b64ToArray(data.pos, Float32Array), 3));
    g.setAttribute('uv', new T.BufferAttribute(b64ToArray(data.uv, Float32Array), 2));
    var f = b64ToArray(data.groups.front, Uint16Array), b = b64ToArray(data.groups.back, Uint16Array), idx = [];
    for (var i = 0; i < f.length; i++) idx.push(f[i]);
    for (i = 0; i < b.length; i++) idx.push(b[i]);
    g.setIndex(idx); g.addGroup(0, f.length, 0); g.addGroup(f.length, b.length, 1);
    g.computeVertexNormals();
    var fabric = { roughness: 0.9, metalness: 0, side: T.FrontSide, envMapIntensity: 0.5 };
    var grp = new T.Group();
    grp.add(new T.Mesh(g, [new T.MeshStandardMaterial(Object.assign({ map: tex.front }, fabric)), new T.MeshStandardMaterial(Object.assign({ map: tex.back }, fabric))]));
    var inner = new T.MeshStandardMaterial({ color: '#d8dae4', roughness: 0.95, side: T.BackSide });
    grp.add(new T.Mesh(g, [inner, inner]));
    var rib = new T.MeshStandardMaterial({ color: '#f2f2f6', roughness: 0.9 });
    [data.neckFront, data.neckBack].forEach(function (pts) {
      if (pts.length < 4) return;
      var curve = new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); }));
      grp.add(new T.Mesh(new T.TubeGeometry(curve, 60, 0.006, 10, false), rib));
    });
    return { group: grp };
  }

  function buildUVMesh(data, tex) {
    var T = THREE, g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(b64ToArray(data.pos, Float32Array), 3));
    g.setAttribute('uv', new T.BufferAttribute(b64ToArray(data.uv, Float32Array), 2));
    g.setAttribute('normal', new T.BufferAttribute(b64ToArray(data.normal, Float32Array), 3));
    g.setIndex(new T.BufferAttribute(b64ToArray(data.index, data.index32 ? Uint32Array : Uint16Array), 1));
    tex.front.flipY = true; tex.front.anisotropy = 8;
    var grp = new T.Group();
    grp.add(new T.Mesh(g, new T.MeshStandardMaterial({ map: tex.front, roughness: 0.88, metalness: 0, side: T.FrontSide, envMapIntensity: 0.55 })));
    grp.add(new T.Mesh(g, new T.MeshStandardMaterial({ color: '#d6d8e2', roughness: 0.95, side: T.BackSide })));
    return { group: grp };
  }

  function buildShirt(data, tex) {
    if (data.format === 'uvmesh') return buildUVMesh(data, tex);
    if (data.format === 'cloth') return buildCloth(data, tex);
    var T = THREE, g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(b64ToArray(data.pos, Float32Array), 3));
    g.setAttribute('uv', new T.BufferAttribute(b64ToArray(data.uv, Float32Array), 2));
    var order = ['front', 'back', 'side', 'neck'], mats = [0, 1, 0, 2], all = [], start = 0;
    order.forEach(function (k, i) {
      var a = b64ToArray(data.groups[k], Uint16Array);
      for (var j = 0; j < a.length; j++) all.push(a[j]);
      g.addGroup(start, a.length, mats[i]); start += a.length;
    });
    g.setIndex(all);
    g.computeVertexNormals();
    var fabric = { roughness: 0.92, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.45 };
    function sideBlend(mat, blurTex) {
      if (!blurTex) return mat;
      mat.onBeforeCompile = function (sh) {
        sh.uniforms.mapBlur = { value: blurTex };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFacing;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacing = abs(normal.z);');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFacing;\nuniform sampler2D mapBlur;')
          .replace('#include <map_fragment>', '#ifdef USE_MAP\n vec4 sharpC = texture2D( map, vMapUv );\n vec4 blurC = texture2D( mapBlur, vMapUv );\n diffuseColor *= mix( blurC, sharpC, smoothstep( 0.25, 0.7, vFacing ) );\n#endif');
      };
      return mat;
    }
    var mFront = sideBlend(new T.MeshStandardMaterial(Object.assign({ map: tex.front }, fabric)), tex.frontBlur);
    var mBack = sideBlend(new T.MeshStandardMaterial(Object.assign({ map: tex.back }, fabric)), tex.backBlur);
    var mInside = new T.MeshStandardMaterial({ color: '#b9bccb', roughness: 0.95, side: T.DoubleSide });
    var grp = new T.Group();
    grp.add(new T.Mesh(g, [mFront, mBack, mInside]));
    // ribbed collar along the neckline, front and back
    var rib = new T.MeshStandardMaterial({ color: '#f4f4f8', roughness: 0.9 });
    [data.neckFront, data.neckBack].forEach(function (pts) {
      if (pts.length < 4) return;
      var curve = new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); }));
      grp.add(new T.Mesh(new T.TubeGeometry(curve, 80, 0.013, 12, false), rib));
    });
    return { group: grp, height: 1.0 };
  }

  function mount(canvas, kind, urls, opts) {
    opts = opts || {};
    var T = THREE, disposed = false, raf = 0;
    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opts.preserve });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.NoToneMapping;
    var scene = new T.Scene();
    scene.environment = makeEnv(renderer);
    var cam = new T.PerspectiveCamera(28, 1, 0.1, 50);
    scene.add(new T.HemisphereLight(0xffffff, 0x5a5a70, kind === 'medal' ? 0.6 : 1.1));
    var key = new T.DirectionalLight(0xffffff, kind === 'medal' ? 1.6 : 1.9); key.position.set(2, 3, 4); scene.add(key);
    var rim = new T.DirectionalLight(0xffe2b0, 0.8); rim.position.set(-3, 1, -3); scene.add(rim);
    var root = new T.Group(); scene.add(root);
    root.rotation.x = kind === 'medal' ? 0.06 : 0.08;
    var spinner = new T.Group(); root.add(spinner);

    var bounds = { w: kind === 'medal' ? 1.12 : 1.65, h: 1.0 };
    function size() {
      var w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
      renderer.setSize(w, h, false); cam.aspect = w / h;
      var t = Math.tan(cam.fov * Math.PI / 360), m = opts.margin || 1.06;
      var dist = Math.max(bounds.h * m / (2 * t), bounds.w * m / (2 * t * cam.aspect)) + 0.25;
      cam.position.set(0, 0, dist); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    }
    size();
    var ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(canvas);

    var loader = new T.TextureLoader();
    var job = kind === 'medal'
      ? Promise.all([fetch(urls.shape).then(function (r) { return r.json(); }), loadTex(loader, urls.front, true), loadTex(loader, urls.orm, false), loadTex(loader, urls.bump, false), loadTex(loader, urls.back, true), loadTex(loader, urls.backBump, false)])
          .then(function (r) { return buildMedal(r[0], { front: r[1], orm: r[2], bump: r[3], back: r[4], backBump: r[5] }); })
      : Promise.all([fetch(urls.mesh).then(function (r) { return r.json(); }), loadTex(loader, urls.front, true), urls.back ? loadTex(loader, urls.back, true) : null, urls.frontBlur ? loadTex(loader, urls.frontBlur, true) : null, urls.backBlur ? loadTex(loader, urls.backBlur, true) : null])
          .then(function (r) { return buildShirt(r[0], { front: r[1], back: r[2], frontBlur: r[3], backBlur: r[4] }); });

    var t0 = performance.now();
    job.then(function (obj) {
      if (disposed) return;
      spinner.add(obj.group);
      var box = new T.Box3().setFromObject(obj.group), sz = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3());
      obj.group.position.sub(c);
      bounds = { w: Math.max(sz.x, sz.z), h: sz.y }; size();
      function frame(now) {
        if (disposed) return;
        var a = opts.angle != null ? opts.angle : ((now - t0) / 1000) * (2 * Math.PI / TURN_SECONDS) + (opts.phase || 0);
        spinner.rotation.y = a;
        renderer.render(scene, cam);
        if (opts.angle == null) raf = requestAnimationFrame(frame);
        else if (opts.onReady) opts.onReady();
      }
      raf = requestAnimationFrame(frame);
    }).catch(function (e) { console.error('Hero3D', e); });

    return {
      dispose: function () {
        disposed = true; cancelAnimationFrame(raf); if (ro) ro.disconnect();
        scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
        renderer.dispose();
      }
    };
  }

  window.Hero3D = { mount: mount };
})();

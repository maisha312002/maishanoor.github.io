/* The 3D stage behind the page. Each section names a scene with data-scene;
   scrolling blends from one scene's numbers to the next. */
const Stage = (() => {
  const canvas = document.querySelector('#stage');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let gl;
  try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch { canvas.remove(); return { focus() {}, pause() {} }; }

  const ROSE = 0xff5d8f, BLUE = 0x6c8cff, PALE = 0xffe9df, BG = 0x130913;
  gl.outputEncoding = THREE.sRGBEncoding; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.setClearColor(BG);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 1, .1, 60);
  cam.position.z = 11;
  scene.fog = new THREE.Fog(BG, 10, 22);

  /* reflections: a small studio of glowing panels */
  {
    const room = new THREE.Scene(), panel = (c, k, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
    room.background = new THREE.Color(0x0a0410);
    panel(BLUE, 5, 3, 7, -7, 2, 3); panel(PALE, 5, 6, 1.5, 1, 7, 3); panel(ROSE, 3, 2, 6, 7, -1, 2); panel(PALE, 1.5, 1, 6, 3, 0, 8);
    const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .03).texture; pm.dispose();
  }
  const core = new THREE.PointLight(ROSE, 26, 7, 1.3), hand = new THREE.PointLight(PALE, 1.6, 12, 1.4);
  hand.position.set(0, 0, 4); scene.add(hand);

  const obj = new THREE.Group(); scene.add(obj); obj.add(core);
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const small = innerWidth < 900;

  /* ---- the black box: 98 glossy blocks forming a hollow cube ---- */
  const roundBox = (s, r) => {
    const a = s / 2 - r, sh = new THREE.Shape(); sh.moveTo(-a, -a); sh.lineTo(a, -a); sh.lineTo(a, a); sh.lineTo(-a, a); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 2 * a, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3 }); g.translate(0, 0, -a); return g;
  };
  const N = 5, PITCH = .56, blocks = [];
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) for (let z = 0; z < N; z++) {
    if (![x, y, z].some(v => v === 0 || v === N - 1)) continue;
    const p = new THREE.Vector3(x - 2, y - 2, z - 2).multiplyScalar(PITCH);
    blocks.push({ p, dir: p.clone().normalize().add(new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(.7)), far: .7 + rnd() * 1.1, spin: new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(5), ph: rnd() * 6.28 });
  }
  const shell = new THREE.InstancedMesh(roundBox(.545, .035), new THREE.MeshStandardMaterial({ color: 0x150b18, metalness: .85, roughness: .22 }), blocks.length);
  shell.frustumCulled = false; obj.add(shell);

  /* ---- soft glow sprite ---- */
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.42)'); r.addColorStop(.6, 'rgba(255,255,255,.08)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: ROSE, blending: 2, depthWrite: false, transparent: true, fog: false, toneMapped: false })); obj.add(glow);

  /* ---- the brain: points on folded hemispheres, cut into 8 slices ---- */
  const COUNT = small ? 14000 : 26000, pos = new Float32Array(COUNT * 3), info = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const inside = i % 5 === 0, th = rnd() * 6.283, u = rnd() * 2 - 1, q = Math.sqrt(1 - u * u);
    let x = q * Math.cos(th), y = u, z = q * Math.sin(th);
    const s = x < 0 ? -1 : 1, X = Math.abs(x);
    const w = Math.sin(7 * z + 2.6 * Math.sin(5 * y + s) + 1.7 * Math.sin(6 * X)) + .6 * Math.sin(9 * y + 3 * Math.sin(4 * z + 2 * s) + 2 * X);
    const ridge = Math.min(1, Math.abs(w)), mid = Math.exp(-((X / .13) ** 2)) * (y > -.35 ? 1 : .3);
    let r = (.88 + .12 * ridge) * (1 - .24 * mid); if (inside) r *= .25 + .72 * Math.sqrt(rnd());
    x = s * (X * r * .8 + .035); y = y * r * (y < 0 ? .58 : .78); z = z * r * 1.04;
    if (y < -.1) x *= 1 - .18 * Math.max(0, z);
    pos.set([x, y, z], i * 3);
    info.set([Math.max(0, Math.min(7, Math.floor((.76 - y) / 1.3 * 8))), inside ? .25 : ridge, rnd()], i * 3);
  }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bg.setAttribute('info', new THREE.BufferAttribute(info, 3));
  const lit = new Float32Array(8);
  const U = { split: { value: 0 }, time: { value: 0 }, alpha: { value: 1 }, px: { value: 1 }, lit: { value: lit } };
  const brain = new THREE.Points(bg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: 2,
    vertexShader: `attribute vec3 info; uniform float split,time,px; uniform float lit[8]; varying float vA; varying vec3 vC;
      void main(){ int k=int(info.x+.5); float on=0.; for(int i=0;i<8;i++) if(i==k) on=lit[i];
        float mid=.76-(info.x+.5)*.1625; vec3 p=position;
        p.y=mix(p.y,(3.5-info.x)*.36+(p.y-mid)*.22,split); p.xz*=1.+split*.12+on*split*.14;
        float wave=smoothstep(.12,.0,abs(fract(time*.16+info.z*.05)*2.6-1.3-position.z));
        vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v;
        gl_PointSize=px*(.55+info.y*.75+on*split*.7+wave*.6)*(9./-v.z);
        vec3 rose=vec3(1.,.24,.44), pale=vec3(1.,.86,.78), blue=vec3(.3,.42,1.);
        vC=mix(mix(rose,pale,info.y*info.y*.7+wave*.6),mix(blue,pale,on),split);
        vA=(.16+.62*info.y+wave*.5)*mix(1.,.3+on*.9,split); }`,
    fragmentShader: `uniform float alpha; varying float vA; varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor=vec4(vC,vA*alpha*smoothstep(.5,.1,d)); }`
  })); brain.scale.setScalar(1.2); brain.frustumCulled = false; obj.add(brain);

  /* ---- 1,000 applicants, 30 chosen ---- */
  const field = new THREE.Group(); scene.add(field);
  const chosen = new Set(); while (chosen.size < 30) chosen.add(Math.floor(rnd() * 1000));
  const seats = []; for (let i = 0; i < 1000; i++) seats.push({ x: (i % 40 - 19.5) * .27, z: (Math.floor(i / 40) - 12) * .27, on: chosen.has(i), h: 1 + rnd() * 2.4, r: rnd() });
  const cube = new THREE.BoxGeometry(.2, 1, .2); cube.translate(0, .5, 0);
  const plain = new THREE.InstancedMesh(cube, new THREE.MeshStandardMaterial({ color: 0x3a2340, metalness: .5, roughness: .4 }), 970);
  const stars = new THREE.InstancedMesh(cube, new THREE.MeshBasicMaterial({ color: ROSE, fog: false, toneMapped: false }), 30);
  plain.frustumCulled = stars.frustumCulled = false; field.add(plain, stars);
  const fieldLight = new THREE.PointLight(ROSE, 5, 9, 1.4); fieldLight.position.y = 1.8; field.add(fieldLight);
  const halos = seats.filter(s => s.on).map(s => { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: ROSE, blending: 2, depthWrite: false, transparent: true, fog: false, toneMapped: false })); field.add(h); return h; });

  /* ---- drifting dust, so scrolling has depth ---- */
  {
    const d = new Float32Array(900); for (let i = 0; i < 300; i++) d.set([(rnd() - .5) * 22, (rnd() - .5) * 26, -rnd() * 11 + 3], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d, 3));
    var dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcdb4c0, size: .03, transparent: true, opacity: .6 })); scene.add(dust);
  }

  /* open: how far the box has come apart   shell: block size   brain: brightness   split: whole brain to slices
     x,y,s: place and size   tilt, turn: rotation   field: the 1,000 blocks   show: canvas opacity on phones */
  const S = {
    box:    { open: .1, shell: 1, brain: .5, split: 0, x: 2.75, y: .1, s: 1.08, tilt: .42, turn: .7, glow: 1, field: 0, mx: 0, my: 1.35, ms: .66, show: 1 },
    open:   { open: 1.15, shell: 1, brain: 1, split: 0, x: 2.9, y: 0, s: 1.35, tilt: .2, turn: 2.2, glow: .55, field: 0, mx: 0, my: 1.3, ms: .8, show: 1 },
    slices: { open: 3.4, shell: 0, brain: 1, split: 1, x: 3.3, y: 0, s: 1.3, tilt: .42, turn: 2.6, glow: 0, field: 0, mx: 0, my: 0, ms: .95, show: .3 },
    far:    { open: 4, shell: 0, brain: .28, split: 0, x: 0, y: .2, s: 2.7, tilt: .1, turn: 4.2, glow: .25, field: 0, mx: 0, my: 0, ms: 1.2, show: .5 },
    field:  { open: 4, shell: 0, brain: 0, split: 0, x: 0, y: 5, s: .6, tilt: 0, turn: 5, glow: 0, field: 1, mx: 0, my: 4, ms: .5, show: 1 },
    calm:   { open: 4, shell: 0, brain: 0, split: 0, x: 3, y: 3, s: .6, tilt: 0, turn: 6, glow: 0, field: 0, mx: 0, my: 2, ms: .5, show: .6 },
    lit:    { open: .3, shell: 1, brain: 1, split: 0, x: 3.2, y: .3, s: 1.05, tilt: .5, turn: 7.2, glow: 1.7, field: 0, mx: 0, my: 2.05, ms: .46, show: 1 }
  };
  const parts = [...document.querySelectorAll('[data-scene]')], keys = Object.keys(S.box);
  const now = { ...S.box }, goal = { ...S.box }, mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  let W = 1, H = 1, phone = false, active = 0, paused = calm, raf = 0, last = 0, T = 0, drawnW = 0, need = true;
  const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const aim = () => {
    Object.assign(goal, S[parts[0].dataset.scene]);
    for (let i = 1; i < parts.length; i++) {
      const top = parts[i].getBoundingClientRect().top, t = smooth(1 - (top - H * .12) / (H * .8));
      if (t > 0) { const s = S[parts[i].dataset.scene]; for (const k of keys) goal[k] += (s[k] - goal[k]) * t; }
    }
  };
  const size = () => {
    W = innerWidth; H = canvas.clientHeight || innerHeight; phone = W < 900;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75)); gl.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix(); U.px.value = gl.getPixelRatio() * (H / 800) * 2.5; need = true;
  };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Z = new THREE.Vector3();
  const place = dt => {
    const k = calm || !dt ? 1 : 1 - Math.exp(-dt * 5); aim();
    for (const q of keys) now[q] += (goal[q] - now[q]) * k;
    mouse.sx += (mouse.x - mouse.sx) * k * .7; mouse.sy += (mouse.y - mouse.sy) * k * .7;
    const n = now, fit = Math.min(1, cam.aspect / 1.55);
    obj.position.set(phone ? n.mx : n.x * fit, phone ? n.my : n.y, 0); obj.scale.setScalar((phone ? n.ms : n.s * Math.max(.75, fit)));
    obj.rotation.set(n.tilt + mouse.sy * .25, n.turn + T * .1 * (1 - n.split * .6) + mouse.sx * .45, 0);
    hand.position.set(mouse.sx * 5, -mouse.sy * 3.4, 4);
    shell.visible = n.shell > .02;
    if (shell.visible) {
      blocks.forEach((b, i) => {
        const o = n.open * b.far * (n.open < .5 ? .55 + .45 * Math.sin(T * 1.1 + b.ph) : 1), a = Math.max(0, n.open - .25);
        V.copy(b.p).addScaledVector(b.dir, o); V.y += a * Math.sin(T * .6 + b.ph) * .12;
        E.set(b.spin.x * a, b.spin.y * a, b.spin.z * a); M.compose(V, Q.setFromEuler(E), Z.setScalar(n.shell * (1 - Math.min(.45, a * .4)))); shell.setMatrixAt(i, M);
      }); shell.instanceMatrix.needsUpdate = true;
    }
    core.intensity = 26 * n.glow; glow.material.opacity = Math.min(1, n.glow * .9); glow.scale.setScalar(3.4 + n.glow * 1.3);
    brain.visible = n.brain > .01; U.alpha.value = n.brain; U.split.value = n.split; U.time.value = T;
    for (let i = 0; i < 8; i++) lit[i] += ((i === active ? 1 : 0) - lit[i]) * k;
    field.visible = n.field > .01;
    if (field.visible) {
      field.position.set(phone ? 0 : 3.7 * fit, phone ? .9 : -1.4, phone ? -4.5 : -1.2); field.rotation.set(phone ? .75 : .5, -.55 + T * .04 + mouse.sx * .2 + (1 - n.field) * .9, 0); field.scale.setScalar(phone ? .62 : .78);
      let a = 0, c = 0; Q.identity();
      for (const s of seats) {
        const up = smooth(n.field * 1.7 - s.r * .5), lift = smooth(n.field * 3 - 2 - s.r * .3 + .3);
        const h = s.on ? .12 * up + lift * s.h * .8 : up * (.1 + .05 * Math.sin(T * 1.4 + s.x * 1.5 + s.z)) ;
        M.compose(V.set(s.x, 0, s.z), Q, Z.set(1, Math.max(.001, h), 1));
        if (s.on) { stars.setMatrixAt(a, M); halos[a].position.set(s.x, h, s.z); halos[a].scale.setScalar(.95 * lift + .001); halos[a].material.opacity = .55 * lift; a++; } else plain.setMatrixAt(c++, M);
      }
      plain.instanceMatrix.needsUpdate = stars.instanceMatrix.needsUpdate = true; fieldLight.intensity = 1.6 * n.field;
    }
    dust.position.y = (scrollY * .0022) % 6 - 1; dust.rotation.y = mouse.sx * .05;
    canvas.style.opacity = phone ? n.show : 1;
    gl.render(scene, cam);
  };
  const loop = t => { const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t; T += dt; place(dt); raf = requestAnimationFrame(loop); };
  const start = () => { cancelAnimationFrame(raf); if (!paused && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } else place(0); };
  addEventListener('resize', () => { size(); if (paused) place(0); });
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse.x = e.clientX / W * 2 - 1; mouse.y = e.clientY / H * 2 - 1; } }, { passive: true });
  addEventListener('scroll', () => { if (paused) place(0); }, { passive: true });
  document.addEventListener('visibilitychange', start);
  size(); aim(); Object.assign(now, goal); if (!calm && scrollY < 50) now.open = 1.6; /* the box assembles itself on arrival */
  start();
  return { focus(i) { if (i !== active) { active = i; if (paused) place(0); } }, pause(v) { paused = v; start(); }, calm };
})();

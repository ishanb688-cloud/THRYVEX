// THRYVEX cinematic infrastructure fly-through. Procedural geometry is generated at runtime.
const mount = document.querySelector('#scene3d');
if (mount) {
  import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js').then((THREE) => {
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x111512, 0.035);
    const camera = new THREE.PerspectiveCamera(43, mount.clientWidth / mount.clientHeight, 0.1, 140);
    camera.position.set(8, 5.2, 12);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.replaceChildren(renderer.domElement);
    scene.background = new THREE.Color(0x111512);

    scene.add(new THREE.HemisphereLight(0xbfc9c3, 0x111512, 1.35));
    const key = new THREE.DirectionalLight(0xffe7cf, 3.2); key.position.set(5, 12, 8); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);
    const rim = new THREE.PointLight(0xe45e38, 48, 25); rim.position.set(-5, 4, -2); scene.add(rim);
    const cool = new THREE.PointLight(0x7899a0, 32, 22); cool.position.set(4, 3, -8); scene.add(cool);

    const mat = (color, metalness = .45, roughness = .38, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
    const graphite = mat(0x252c29, .78, .29), edge = mat(0x65706a, .75, .3), black = mat(0x0b100e, .35, .52);
    const orange = mat(0xe45e38, .55, .28), glass = new THREE.MeshPhysicalMaterial({ color: 0x81918b, metalness: .65, roughness: .16, transparent: true, opacity: .25, transmission: .18 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), mat(0x202824, .38, .27)); floor.rotation.x = -Math.PI / 2; floor.position.y = -.04; floor.receiveShadow = true; scene.add(floor);
    const grid = new THREE.GridHelper(70, 90, 0x59635b, 0x303a34); grid.position.y = .015; grid.material.transparent = true; grid.material.opacity = .25; scene.add(grid);

    const world = new THREE.Group(); scene.add(world);
    const addBox = (parent, size, position, material, cast = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), material); m.position.set(...position); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
    function rack(x, z, scale = 1) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(scale); world.add(g);
      addBox(g, [1.45, 4.8, 1.35], [0, 2.4, 0], graphite);
      addBox(g, [1.32, 4.62, .08], [0, 2.4, .72], black);
      for (let i = 0; i < 12; i++) {
        const y = .42 + i * .33;
        addBox(g, [1.15, .25, .07], [0, y, .79], i % 4 === 0 ? edge : graphite, false);
        addBox(g, [.035, .045, .025], [-.43, y, .84], i % 3 === 0 ? orange : mat(0x91b6a0, .2, .25), false);
        addBox(g, [.035, .045, .025], [-.31, y, .84], mat(0x8da3a0, .2, .25), false);
        // vent slots
        for (let v = 0; v < 5; v++) addBox(g, [.018, .12, .012], [.08 + v * .09, y, .84], edge, false);
      }
      addBox(g, [1.5, .09, 1.4], [0, 4.84, 0], edge);
      const sideGlow = new THREE.PointLight(0xe45e38, 1.5, 3); sideGlow.position.set(.85, 2.1, .7); g.add(sideGlow);
      return g;
    }
    // A deep, repeated aisle of real rack-shaped equipment, not a floating logo sculpture.
    for (let row = 0; row < 2; row++) for (let i = 0; i < 7; i++) rack((i - 3) * 2.05, row ? -7.5 : 2.5, row ? .95 : 1.05);
    // Central glass-core enclosure and luminous data spine.
    const core = new THREE.Group(); core.position.set(0, 2.4, -2.5); world.add(core);
    const coreFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.2, 2.4), glass); core.add(coreFrame);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(.16, 3.2, .16), orange); spine.position.y = -.05; core.add(spine);
    for (let i = 0; i < 5; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25 + i * .12, .012, 6, 100), new THREE.MeshBasicMaterial({ color: i === 2 ? 0xe45e38 : 0x9ca9a1, transparent: true, opacity: .5 })); ring.rotation.x = Math.PI / 2.7 + i * .12; ring.rotation.y = i * .42; core.add(ring); }
    // Suspended light strips and ceiling trusses add scale and architectural depth.
    for (let i = -2; i <= 2; i++) {
      addBox(world, [.045, .045, 27], [i * 2.05, 5.3, -2], edge, false);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(.055, .025, 18), new THREE.MeshBasicMaterial({ color: i === 0 ? 0xe8a17e : 0x8daca3 })); strip.position.set(i * 2.05, 5.22, -2); world.add(strip);
    }
    // Fine connection paths with travelling signal packets.
    const packets = [];
    for (let i = 0; i < 9; i++) {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-7 + i * 1.6, .5 + (i % 3) * .45, 5), new THREE.Vector3(-3 + i, 1.4, 1), new THREE.Vector3(0, 2.1 + (i % 2), -2.5), new THREE.Vector3(4 - i * .45, 1.2, -7)]);
      const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, .009, 5, false), new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xe45e38 : 0x82958b, transparent: true, opacity: .45 })); world.add(line);
      const packet = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffa17d })); world.add(packet); packets.push({ packet, curve, offset: i / 9 });
    }
    // Soft vertical light shafts.
    for (let i = 0; i < 4; i++) { const beam = new THREE.Mesh(new THREE.CylinderGeometry(.08, .8, 6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xe4b69b, transparent: true, opacity: .035, side: THREE.DoubleSide, depthWrite: false })); beam.position.set(-5 + i * 3.2, 2.9, -3 - (i % 2) * 3); world.add(beam); }

    let mx = 0, my = 0, scroll = 0;
    mount.addEventListener('pointermove', e => { const r = mount.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - .5; my = (e.clientY - r.top) / r.height - .5; });
    window.addEventListener('scroll', () => { const r = mount.getBoundingClientRect(); scroll = Math.max(-1, Math.min(1, -r.top / Math.max(window.innerHeight, 1))); }, { passive: true });
    const clock = new THREE.Clock();
    function animate() {
      requestAnimationFrame(animate); const t = clock.getElapsedTime();
      core.rotation.y = Math.sin(t * .12) * .1 + mx * .05;
      packets.forEach(({ packet, curve, offset }) => packet.position.copy(curve.getPoint((t * .055 + offset) % 1)));
      camera.position.x += ((7.2 + mx * 1.25) - camera.position.x) * .018;
      camera.position.y += ((4.5 - my * .55 + Math.sin(t * .13) * .12) - camera.position.y) * .018;
      camera.position.z += ((12.5 - scroll * 1.2) - camera.position.z) * .012;
      camera.lookAt(0, 2.05, -2.2); renderer.render(scene, camera);
    }
    animate();
    new ResizeObserver(() => { camera.aspect = mount.clientWidth / mount.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(mount.clientWidth, mount.clientHeight); }).observe(mount);
  }).catch(err => { console.error('THRYVEX 3D scene unavailable:', err); });
}

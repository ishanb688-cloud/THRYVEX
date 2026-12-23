// Dedicated cinematic server-aisle scene for sign-in and registration.
const mount = document.querySelector('#authScene');
if (mount) {
  import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js').then(THREE => {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x101512); scene.fog = new THREE.FogExp2(0x101512, .045);
    const camera = new THREE.PerspectiveCamera(42, mount.clientWidth / mount.clientHeight, .1, 90); camera.position.set(5, 3.5, 10);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6)); renderer.setSize(mount.clientWidth, mount.clientHeight); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2; renderer.outputColorSpace = THREE.SRGBColorSpace; mount.replaceChildren(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xc9d4cd, 0x111713, 1.6)); const key = new THREE.DirectionalLight(0xffe4ce, 3.5); key.position.set(3, 9, 6); key.castShadow = true; scene.add(key);
    const glow = new THREE.PointLight(0xe45e38, 42, 20); glow.position.set(-3, 2.5, -1); scene.add(glow);
    const material = (c, m=.5, r=.35) => new THREE.MeshStandardMaterial({ color:c, metalness:m, roughness:r });
    const dark=material(0x242c28,.8,.25), black=material(0x0b100e,.3,.5), steel=material(0x67716a,.75,.3), orange=material(0xe45e38,.6,.25);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(70,70),material(0x1c2420,.45,.28)); floor.rotation.x=-Math.PI/2; floor.position.y=-.02; scene.add(floor);
    const grid = new THREE.GridHelper(50,60,0x657169,0x36413a); grid.position.y=.01; grid.material.transparent=true; grid.material.opacity=.2; scene.add(grid);
    const room = new THREE.Group(); scene.add(room);
    function box(parent,w,h,d,x,y,z,mat){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o;}
    for(let side of [-1,1]) for(let i=0;i<5;i++){
      const x=side*(2.4+i*.35), z=-i*3.3-1;
      box(room,1.35,4.7,1.25,x,2.35,z,dark); box(room,1.23,4.48,.06,x,2.35,z+.66,black);
      for(let u=0;u<11;u++){const y=.45+u*.36;box(room,1.08,.25,.05,x,y,z+.71,steel);box(room,.035,.04,.025,x-.42,y,z+.75,u%3===0?orange:material(0x86a99b,.2,.3));}
    }
    const portal = new THREE.Group(); portal.position.set(0,2.3,-5); room.add(portal);
    const frameMat=material(0x7c8880,.9,.2); box(portal,2.5,4.5,.18,0,0,0,frameMat); box(portal,2.25,4.22,.2,0,0,.14,black);
    const inner=box(portal,.13,3.1,.16,0,0,.27,orange); inner.material.emissive=new THREE.Color(0x8b2e17); inner.material.emissiveIntensity=1.2;
    for(let i=0;i<3;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(2+i*.32,.012,6,120),new THREE.MeshBasicMaterial({color:i===1?0xe45e38:0xa6b3aa,transparent:true,opacity:.5}));ring.position.set(0,2,-4);ring.rotation.x=Math.PI/2.8+i*.12;ring.rotation.y=i*.45;room.add(ring);}
    const points=[]; for(let i=0;i<7;i++){const p=new THREE.Mesh(new THREE.SphereGeometry(.04,8,8),new THREE.MeshBasicMaterial({color:0xffa17d}));room.add(p);points.push(p);}
    let mx=0,my=0;mount.addEventListener('pointermove',e=>{const r=mount.getBoundingClientRect();mx=(e.clientX-r.left)/r.width-.5;my=(e.clientY-r.top)/r.height-.5;});
    const clock=new THREE.Clock();function tick(){requestAnimationFrame(tick);const t=clock.getElapsedTime();portal.rotation.y=Math.sin(t*.18)*.045+mx*.06;points.forEach((p,i)=>{const a=t*.28+i*Math.PI*2/7;p.position.set(Math.cos(a)*(2.4+i*.06),1.2+Math.sin(t+i)*.7,-3+Math.sin(a)*2);});camera.position.x+=(5+mx*.7-camera.position.x)*.02;camera.position.y+=(3.4-my*.4-camera.position.y)*.02;camera.lookAt(0,2,-3);renderer.render(scene,camera);}tick();
    new ResizeObserver(()=>{camera.aspect=mount.clientWidth/mount.clientHeight;camera.updateProjectionMatrix();renderer.setSize(mount.clientWidth,mount.clientHeight);}).observe(mount);
  }).catch(err=>console.error('THRYVEX auth scene unavailable:',err));
}

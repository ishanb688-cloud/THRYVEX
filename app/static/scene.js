// THRYVEX — procedural cinematic 3D infrastructure environment.
// Three.js is progressively enhanced: if WebGL/CDN is unavailable, the page remains usable.
const mount = document.querySelector("#scene3d");
if (mount) {
  import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js").then((THREE) => {
    const scene = new THREE.Scene();
    scene.background = null;
    scene.fog = new THREE.FogExp2(0x211747, 0.026);
    const camera = new THREE.PerspectiveCamera(42, Math.max(mount.clientWidth,1) / Math.max(mount.clientHeight,1), .1, 120);
    camera.position.set(8, 5.2, 13);
    const renderer = new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:"high-performance"});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.85));
    renderer.setSize(mount.clientWidth,mount.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.45;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000,0);
    mount.replaceChildren(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xece5ff,0x30205e,2.0));
    const key = new THREE.DirectionalLight(0xffffff,3.0); key.position.set(5,10,8); key.castShadow=true; scene.add(key);
    const violet = new THREE.PointLight(0x9674ff,65,28); violet.position.set(-5,5,-1); scene.add(violet);
    const mint = new THREE.PointLight(0x9cf4dc,58,28); mint.position.set(5,3,-7); scene.add(mint);
    const rose = new THREE.PointLight(0xff9aaf,36,22); rose.position.set(0,2,7); scene.add(rose);

    const material=(color,metalness=.45,roughness=.3,extra={})=>new THREE.MeshStandardMaterial({color,metalness,roughness,...extra});
    const dark=material(0x30245d,.72,.28), edge=material(0x9b8bd1,.6,.28);
    const violetMat=material(0x8a6af2,.48,.22,{emissive:0x392078,emissiveIntensity:.55});
    const mintMat=material(0x9af0d6,.28,.2,{emissive:0x347d68,emissiveIntensity:.7});
    const glass=new THREE.MeshPhysicalMaterial({color:0xb6a5ff,metalness:.3,roughness:.1,transparent:true,opacity:.24,transmission:.5,thickness:.8, clearcoat:1});
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(90,90),material(0x30245a,.35,.3)); floor.rotation.x=-Math.PI/2; floor.position.y=-.06; floor.receiveShadow=true; scene.add(floor);
    const grid=new THREE.GridHelper(64,72,0xa38cf0,0x7259ba); grid.position.y=-.035; grid.material.transparent=true; grid.material.opacity=.13; scene.add(grid);

    const world=new THREE.Group(); scene.add(world);
    const box=(parent,size,pos,mat,cast=true)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(...size),mat);m.position.set(...pos);m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m;};
    // Receding server towers create the deep cinematic aisle.
    function rack(x,z,s=1){
      const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);world.add(g);
      box(g,[1.35,4.4,1.25],[0,2.2,0],dark);
      box(g,[1.23,4.2,.07],[0,2.2,.67],material(0x211943,.55,.34));
      for(let i=0;i<18;i++){
        const y=.42+i*.37;
        box(g,[1.08,.25,.06],[0,y,.72],i%3===0?edge:dark,false);
        for(let j=0;j<4;j++)box(g,[.025,.035,.018],[-.39+j*.16,y,.765],(i+j)%4===0?mintMat:violetMat,false);
      }
      box(g,[1.4,.08,1.3],[0,4.44,0],edge);
      const glow=new THREE.PointLight(0x9272ff,1.8,3);glow.position.set(.7,2,.6);g.add(glow);
      return g;
    }
    for(let row=0;row<2;row++)for(let i=0;i<6;i++)rack((i-2.5)*2.25,row?-8:2.7,row?.88:1);
    // Central suspended glass intelligence core.
    const core=new THREE.Group();core.position.set(0,2.55,-2.4);world.add(core);
    const shell=new THREE.Mesh(new THREE.OctahedronGeometry(1.45,1),glass);shell.scale.set(1,1.18,1);shell.castShadow=true;core.add(shell);
    const inner=new THREE.Mesh(new THREE.IcosahedronGeometry(.83,1),violetMat);core.add(inner);
    const heart=new THREE.Mesh(new THREE.SphereGeometry(.32,32,32),mintMat);core.add(heart);
    const rings=[];
    for(let i=0;i<4;i++){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(1.65+i*.22,.014,8,128),new THREE.MeshBasicMaterial({color:i%2?0x9af0d6:0xa58cff,transparent:true,opacity:.68}));
      ring.rotation.set(.8+i*.3,.2+i*.55,.3);core.add(ring);rings.push(ring);
    }
    // Floating glass status panels, arranged as an interface around the core.
    const panelMat=new THREE.MeshPhysicalMaterial({color:0xebe5ff,metalness:.2,roughness:.18,transparent:true,opacity:.58,transmission:.15,clearcoat:1});
    const panelGroup=new THREE.Group();world.add(panelGroup);
    const panelSpecs=[[-4.1,3.1,-1.8,1.45,.9],[4.15,2.8,-2.8,1.55,.95],[-3.4,1.25,-6.1,1.35,.78],[3.7,1.4,-7,1.45,.82]];
    panelSpecs.forEach(([x,y,z,w,h],i)=>{
      const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=x<0?.24:-.24;panelGroup.add(g);
      const pane=box(g,[w,h,.055],[0,0,0],panelMat,false);
      const lineMat=i%2?mintMat:violetMat;
      for(let k=0;k<4;k++)box(g,[w*.68,.025,.025],[-w*.02,h*.25-k*.15,.05],k===0?lineMat:edge,false);
      const bar=box(g,[w*.42,.08,.03],[-w*.08,-h*.28,.06],lineMat,false);bar.userData.pulse=true;
      const dot=new THREE.Mesh(new THREE.SphereGeometry(.055,12,12),new THREE.MeshBasicMaterial({color:0x9af0d6}));dot.position.set(w*.36,h*.32,.07);g.add(dot);
      g.userData.phase=i*.8;g.userData.baseY=y;
    });
    // Light paths and moving telemetry packets.
    const packets=[];
    for(let i=0;i<10;i++){
      const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-7+i*1.45,.6+(i%3)*.5,5),new THREE.Vector3(-3+i*.6,1.5,1),new THREE.Vector3(0,2.5,-2.4),new THREE.Vector3(4-i*.4,1.2,-8)]);
      const tube=new THREE.Mesh(new THREE.TubeGeometry(curve,54,.012,5,false),new THREE.MeshBasicMaterial({color:i%3?0x9b87ed:0x9af0d6,transparent:true,opacity:.48}));world.add(tube);
      const dot=new THREE.Mesh(new THREE.SphereGeometry(.055,12,12),new THREE.MeshBasicMaterial({color:i%3?0xb9a8ff:0xa7f7df}));world.add(dot);packets.push({dot,curve,offset:i/10});
    }
    for(let i=0;i<9;i++){
      const beam=new THREE.Mesh(new THREE.CylinderGeometry(.08,.7,6,24,1,true),new THREE.MeshBasicMaterial({color:0xc3b3ff,transparent:true,opacity:.045,side:THREE.DoubleSide,depthWrite:false}));
      beam.position.set(-5+i*2.5,3,-4-(i%2)*3);world.add(beam);
    }

    let mx=0,my=0,scroll=0;
    mount.addEventListener("pointermove",e=>{const r=mount.getBoundingClientRect();mx=(e.clientX-r.left)/Math.max(r.width,1)-.5;my=(e.clientY-r.top)/Math.max(r.height,1)-.5;});
    const onScroll=()=>{const r=mount.getBoundingClientRect();scroll=Math.max(0,Math.min(1,-r.top/Math.max(window.innerHeight,1)));};
    window.addEventListener("scroll",onScroll,{passive:true});

    // Floating holographic geometry surrounding the intelligence core.
    const holograms=new THREE.Group();world.add(holograms);
    const holoShapes=[];
    for(let i=0;i<14;i++){
      const geo=i%3===0?new THREE.TorusKnotGeometry(.22+(i%4)*.07,.018,96,8):i%3===1?new THREE.IcosahedronGeometry(.22+(i%4)*.06,1):new THREE.OctahedronGeometry(.25+(i%3)*.08,1);
      const mesh=new THREE.Mesh(geo,new THREE.MeshPhysicalMaterial({color:0x9af0d6,metalness:.45,roughness:.12,transparent:true,opacity:.24,wireframe:true,emissive:0x347d68,emissiveIntensity:.35}));
      const a=i/14*Math.PI*2,rad=4.2+(i%3)*.7;
      mesh.position.set(Math.cos(a)*rad,1.4+Math.sin(i*2)*1.4,-2.5+Math.sin(a)*rad);
      mesh.userData={phase:i*.63,baseY:mesh.position.y};
      holograms.add(mesh);holoShapes.push(mesh);
    }
    const clock=new THREE.Clock();
    let frame=0;
    function animate(){
      frame=requestAnimationFrame(animate);
      const t=clock.getElapsedTime();
      core.rotation.y=.18*Math.sin(t*.35)+mx*.13;core.rotation.x=.08*Math.sin(t*.24);
      inner.rotation.x=t*.16;inner.rotation.y=-t*.22;heart.scale.setScalar(1+.08*Math.sin(t*2.1));
      rings.forEach((r,i)=>{r.rotation.z+=.0015*(i%2?1:-1);});
      panelGroup.children.forEach(g=>{g.position.y=g.userData.baseY+Math.sin(t*1.1+g.userData.phase)*.045;g.rotation.z=Math.sin(t*.35+g.userData.phase)*.025;});
      packets.forEach(({dot,curve,offset})=>dot.position.copy(curve.getPoint((t*.11+offset)%1)));
      holoShapes.forEach((mesh,i)=>{mesh.rotation.x=t*(.16+i*.006);mesh.rotation.y=-t*(.21+i*.008);mesh.position.y=mesh.userData.baseY+Math.sin(t*1.4+mesh.userData.phase)*.22;});
      camera.position.x+=(7.5+mx*1.4-camera.position.x)*.018;
      camera.position.y+=(4.4-my*.65+Math.sin(t*.18)*.16-camera.position.y)*.018;
      camera.position.z+=(13.4-scroll*2.1-camera.position.z)*.014;
      camera.lookAt(0,2.15,-2.4);
      renderer.render(scene,camera);
    }
    animate();
    const resize=()=>{const w=Math.max(mount.clientWidth,1),h=Math.max(mount.clientHeight,1);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);};
    const observer=new ResizeObserver(resize);observer.observe(mount);
    document.addEventListener("visibilitychange",()=>{if(document.hidden){cancelAnimationFrame(frame);}else{clock.getDelta();animate();}});
  }).catch(error=>console.info("THRYVEX 3D scene enhancement unavailable:",error));
}

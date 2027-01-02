(() => {
"use strict";
const root=document.querySelector("#tvxTransition");
const cfg=window.THRYVEX_GOVERNANCE||{};
const order=["overview","processes","services","rules","governance"];
const names=["Overview","Processes","Services & Startup","Detection Rules","Governance"];
const reduce=false;
let busy=false,renderer=null,scene=null,camera=null,core=null,rings=[],particles=[],raf=0,clockStart=0,direction=1;
function setup3D(){
 if(!root||reduce||renderer)return;
 const canvas=root.querySelector("canvas");
 import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js").then(T=>{
  scene=new T.Scene();camera=new T.PerspectiveCamera(42,innerWidth/innerHeight,.1,100);camera.position.set(0,0,10);
  renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(innerWidth,innerHeight);renderer.setClearColor(0x000000,0);
  scene.add(new T.AmbientLight(0xffffff,1.5));
  const key=new T.PointLight(0xa7f0d8,38,30);key.position.set(-3,4,6);scene.add(key);
  const warm=new T.PointLight(0xe46540,24,25);warm.position.set(4,-3,3);scene.add(warm);
  core=new T.Group();scene.add(core);
  const shell=new T.Mesh(new T.IcosahedronGeometry(1.45,1),new T.MeshPhysicalMaterial({color:0x9debd5,metalness:.45,roughness:.12,transparent:true,opacity:.32,transmission:.55,thickness:.8,clearcoat:1}));
  core.add(shell);
  const inner=new T.Mesh(new T.OctahedronGeometry(.88,1),new T.MeshStandardMaterial({color:0x557b70,metalness:.7,roughness:.18,emissive:0x183d34,emissiveIntensity:1.1}));core.add(inner);
  const heart=new T.Mesh(new T.SphereGeometry(.28,32,32),new T.MeshBasicMaterial({color:0xe9a07e}));core.add(heart);
  for(let i=0;i<4;i++){const ring=new T.Mesh(new T.TorusGeometry(1.9+i*.22,.012,8,128),new T.MeshBasicMaterial({color:i%2?0xa7f0d8:0xe78a69,transparent:true,opacity:.75}));ring.rotation.set(.7+i*.3,.3+i*.55,.2);core.add(ring);rings.push(ring);}
  const geo=new T.BufferGeometry(),pos=[];
  for(let i=0;i<240;i++){pos.push((Math.random()-.5)*22,(Math.random()-.5)*13,(Math.random()-.5)*9);}
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  const points=new T.Points(geo,new T.PointsMaterial({color:0xc0f0df,size:.025,transparent:true,opacity:.75}));scene.add(points);particles.push(points);
  const grid=new T.GridHelper(26,32,0x9debd5,0x9debd5);grid.position.y=-3.2;grid.material.transparent=true;grid.material.opacity=.09;scene.add(grid);
  function frame(){raf=requestAnimationFrame(frame);if(!root.classList.contains("is-active"))return;const t=(performance.now()-clockStart)/1000;core.rotation.y=t*.32*direction;core.rotation.x=Math.sin(t*.45)*.12;inner.rotation.x=-t*.5*direction;inner.rotation.y=t*.7*direction;heart.scale.setScalar(1+.12*Math.sin(t*3));rings.forEach((r,i)=>r.rotation.z+=.002*(i%2?1:-1)*direction);points[0].rotation.y=t*.025;camera.position.x=Math.sin(t*.35)*.25;camera.lookAt(0,0,0);renderer.render(scene,camera);}
  root._start3d=()=>{clockStart=performance.now();cancelAnimationFrame(raf);frame();};if(root.classList.contains("is-active"))root._start3d();
  addEventListener("resize",()=>{if(!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
 }).catch(()=>{root.classList.add("no-webgl");});
}
function navigate(url,dir=1){
 if(busy)return;
 if(reduce){location.href=url;return;}
 busy=true;direction=dir<0?-1:1;
 const target=new URL(url,location.origin);
 const targetKey=target.pathname.split("/").pop();
 const title=names[order.indexOf(targetKey)]||"THRYVEX";
 const heading=root?.querySelector("strong"),sub=root?.querySelector("small");
 if(heading)heading.textContent=title;
 if(sub)sub.textContent=dir<0?"REWINDING MODULE SEQUENCE":"ADVANCING MODULE SEQUENCE";
 root?.classList.toggle("reverse",dir<0);
 root?.classList.add("is-active");
 setup3D();root?._start3d?.();
 const sourceUrl=location.href;
 setTimeout(()=>location.assign(target.href),1080);
 // Fail-safe: never let a transition cover the console if navigation is interrupted.
 setTimeout(()=>{if(location.href===sourceUrl){root?.classList.remove("is-active","reverse");busy=false;}},2400);
}
window.THRYVEXNavigate=navigate;
const clearStaleTransition=()=>{root?.classList.remove("is-active","reverse");busy=false;};
window.addEventListener("pageshow",clearStaleTransition);
document.addEventListener("DOMContentLoaded",()=>{
 clearStaleTransition();
 document.body.classList.add("tvx-governance-arrive");
 setup3D();
 document.querySelectorAll('.sidebar a.side-link[href^="/console/"]').forEach(a=>a.addEventListener("click",e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const target=new URL(a.href,location.origin);if(target.pathname===location.pathname)return;
  e.preventDefault();const from=order.indexOf(cfg.module),to=order.indexOf(target.pathname.split("/").pop());navigate(target.href,to>=from?1:-1);
 }));
});
})();

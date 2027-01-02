/* THRYVEX interactions: progressive GSAP/ScrollTrigger, theme, sidebar, page transitions. */
(() => {
 "use strict";
 const root=document.documentElement, body=document.body;
 const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 const themeKey="thryvex-theme", sidebarKey="thryvex-sidebar-collapsed";
 try{const saved=localStorage.getItem(themeKey);if(saved==="light"||saved==="dark")root.dataset.theme=saved;}catch(_){}
 if(body.classList.contains("console-page")){
  const stage=document.querySelector(".console-heading > div:last-child");
  const theme=document.createElement("button");theme.type="button";theme.id="tvxThemeToggle";theme.setAttribute("aria-label","Toggle colour theme");theme.innerHTML='<span aria-hidden="true">◐</span><span>LIGHT MODE</span>';
  stage?.prepend(theme);
  const sidebar=document.querySelector(".sidebar");
  if(sidebar){
   const toggle=document.createElement("button");toggle.type="button";toggle.id="tvxSidebarToggle";toggle.innerHTML='<span aria-hidden="true">☷</span><span>COLLAPSE</span>';toggle.setAttribute("aria-label","Collapse sidebar");sidebar.insertBefore(toggle,sidebar.children[1]||null);
   try{if(localStorage.getItem(sidebarKey)==="1"&&innerWidth>900)body.classList.add("tvx-sidebar-collapsed");}catch(_){}
   toggle.addEventListener("click",()=>{body.classList.toggle("tvx-sidebar-collapsed");const collapsed=body.classList.contains("tvx-sidebar-collapsed");toggle.querySelector("span:last-child").textContent=collapsed?"EXPAND":"COLLAPSE";toggle.setAttribute("aria-label",collapsed?"Expand sidebar":"Collapse sidebar");try{localStorage.setItem(sidebarKey,collapsed?"1":"0");}catch(_){}});
  }
  const syncTheme=()=>{const light=root.dataset.theme==="light";theme.querySelector("span:last-child").textContent=light?"DARK MODE":"LIGHT MODE";theme.setAttribute("aria-pressed",String(light));};
  syncTheme();
  theme.addEventListener("click",e=>{const x=e.clientX/innerWidth*100,y=e.clientY/innerHeight*100;root.style.setProperty("--switch-x",x+"%");root.style.setProperty("--switch-y",y+"%");body.classList.add("tvx-theme-switching");root.dataset.theme=root.dataset.theme==="light"?"dark":"light";syncTheme();setTimeout(()=>body.classList.remove("tvx-theme-switching"),700);try{localStorage.setItem(themeKey,root.dataset.theme);}catch(_){}});
 }
 if(!reduce){
  document.querySelectorAll(".manifesto,.feature,.closing,.console-heading,.metric-card,.panel,.auth-card-face").forEach((el,i)=>{if(!el.hasAttribute("data-tvx-reveal"))el.setAttribute("data-tvx-reveal","");});
  const gsapPromise=Promise.all([
   import("https://cdn.jsdelivr.net/npm/gsap@3.13.0/index.js"),
   import("https://cdn.jsdelivr.net/npm/gsap@3.13.0/ScrollTrigger.js")
  ]);
  gsapPromise.then(([g,s])=>{
   const gsap=g.gsap||g.default;const ScrollTrigger=s.ScrollTrigger||s.default;gsap.registerPlugin(ScrollTrigger);
   gsap.utils.toArray("[data-tvx-reveal]").forEach((el,i)=>gsap.fromTo(el,{autoAlpha:0,y:24,rotateX:2},{autoAlpha:1,y:0,rotateX:0,duration:.72,delay:(i%3)*.07,ease:"power3.out",scrollTrigger:{trigger:el,start:"top 88%",once:true}}));
  }).catch(()=>{
   const io=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("tvx-reveal-in");entry.target.animate([{opacity:0,transform:"translateY(22px)"},{opacity:1,transform:"translateY(0)"}],{duration:650,easing:"cubic-bezier(.2,.8,.2,1)",fill:"both"});io.unobserve(entry.target);}}),{threshold:.12});
   document.querySelectorAll("[data-tvx-reveal]").forEach(el=>io.observe(el));
  });
  // Count-up telemetry only animates actual numeric values supplied by the API.
  const counter=new IntersectionObserver(entries=>entries.forEach(entry=>{
   if(!entry.isIntersecting)return;const el=entry.target;counter.unobserve(el);
   const raw=el.textContent.trim(),match=raw.match(/^(\\d+(?:\\.\\d+)?)(.*)$/);if(!match)return;
   const target=Number(match[1]),suffix=match[2];if(!Number.isFinite(target)||el.dataset.counted==="1")return;
   el.dataset.counted="1";const start=performance.now(),duration=850;
   const tick=now=>{const p=Math.min(1,(now-start)/duration),eased=1-Math.pow(1-p,3);el.textContent=(Number.isInteger(target)?Math.round(target*eased):(target*eased).toFixed(1))+suffix;if(el.id==="postureScore")el.style.setProperty("--gauge-value",String(target*eased));if(p<1)requestAnimationFrame(tick);};
   requestAnimationFrame(tick);
  }),{threshold:.5});
  const metricNodes=[...document.querySelectorAll("#postureScore,#totalProcesses,#activeAnomalies,#totalServices")];
  const maybeObserve=el=>{if(el.dataset.counted!=="1"&&/^\\d+(?:\\.\\d+)?%?$/.test(el.textContent.trim()))counter.observe(el);};
  metricNodes.forEach(el=>{maybeObserve(el);new MutationObserver(()=>maybeObserve(el)).observe(el,{childList:true,characterData:true,subtree:true});});
 }
 // Same-origin navigation gets a short exit transition; modified clicks keep browser behaviour.
 document.addEventListener("click",event=>{
  const a=event.target.closest("a[href]");if(!a||event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||a.target||a.hasAttribute("download"))return;
  const url=new URL(a.href,location.href);if(url.origin!==location.origin||url.pathname===location.pathname&&url.search===location.search||reduce)return;
  if(a.closest(".sidebar"))return;event.preventDefault();body.classList.add("tvx-page-leave");setTimeout(()=>location.assign(url.href),240);
 });
})();

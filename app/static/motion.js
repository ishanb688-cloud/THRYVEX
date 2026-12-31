// THRYVEX motion layer: GSAP + ScrollTrigger, with a safe no-dependency fallback.
(async()=>{
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  try{
    const [gsapModule,triggerModule]=await Promise.all([
      import("https://cdn.jsdelivr.net/npm/gsap@3.12.5/index.js/+esm"),
      import("https://cdn.jsdelivr.net/npm/gsap@3.12.5/ScrollTrigger.js/+esm")
    ]);
    const gsap=gsapModule.gsap||gsapModule.default;
    const ScrollTrigger=triggerModule.ScrollTrigger||triggerModule.default;
    if(!gsap||!ScrollTrigger)return;
    gsap.registerPlugin(ScrollTrigger);
    const groups=[
      ".manifesto > *, .feature, .closing > *",
      ".metric-card, .console-grid > .panel, .planned-panel",
      ".auth-card-stage"
    ];
    groups.forEach(selector=>{
      document.querySelectorAll(selector).forEach((element,index)=>{
        if(element.closest(".cinema-hero"))return;
        gsap.fromTo(element,
          {autoAlpha:0,y:22},
          {autoAlpha:1,y:0,duration:.65,delay:Math.min(index*.045,.18),ease:"power2.out",
           scrollTrigger:{trigger:element,start:"top 90%",once:true}}
        );
      });
    });
    document.querySelectorAll(".feature,.metric-card,.panel").forEach(element=>{
      element.addEventListener("pointerenter",()=>gsap.to(element,{y:-3,duration:.2,ease:"power2.out"}));
      element.addEventListener("pointerleave",()=>gsap.to(element,{y:0,duration:.25,ease:"power2.out"}));
    });
    ScrollTrigger.refresh();
  }catch(error){
    // Motion is progressive enhancement; the site remains fully usable without CDN access.
    console.info("THRYVEX motion enhancement unavailable; using CSS interactions.");
  }
})();
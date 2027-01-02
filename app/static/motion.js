// THRYVEX motion layer: GSAP + ScrollTrigger, with a safe no-dependency fallback.
(async()=>{
  // Cinematic mode: full motion is enabled throughout the experience.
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
          {autoAlpha:0,y:58,rotateX:7,scale:.94,filter:"blur(12px)"},
          {autoAlpha:1,y:0,rotateX:0,scale:1,filter:"blur(0px)",duration:1.05,delay:Math.min(index*.09,.36),ease:"expo.out",
           scrollTrigger:{trigger:element,start:"top 96%",once:true}}
        );
      });
    });
    document.querySelectorAll(".feature,.metric-card,.panel").forEach(element=>{
      element.addEventListener("pointerenter",()=>gsap.to(element,{y:-9,rotateX:2,scale:1.012,duration:.42,ease:"elastic.out(1,.55)"}));
      element.addEventListener("pointerleave",()=>gsap.to(element,{y:0,rotateX:0,scale:1,duration:.55,ease:"power3.out"}));
    });
    ScrollTrigger.refresh();
  }catch(error){
    // Motion is progressive enhancement; the site remains fully usable without CDN access.
    console.info("THRYVEX motion enhancement unavailable; using CSS interactions.");
  }
})();
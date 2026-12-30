document.addEventListener('DOMContentLoaded',()=>{
  document.documentElement.classList.add('is-ready');
  document.body.classList.add('tvx-page-enter');
  document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
    const href=a.getAttribute('href');
    if(!href||href==='#')return;
    const target=document.querySelector(href);
    if(target){e.preventDefault();target.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}
  }));
  // Same-origin document navigation gets a short cinematic exit. Forms, OAuth,
  // downloads, external links, hash links and modified clicks remain untouched.
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href]');
    if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    if(link.target&&link.target!=='_self'||link.hasAttribute('download')||link.hasAttribute('data-flip-to'))return;
    let url;try{url=new URL(link.href,location.href)}catch{return;}
    if(url.origin!==location.origin||url.pathname===location.pathname&&url.search===location.search||url.hash)return;
    if(link.pathname.startsWith('/auth/'))return;
    event.preventDefault();
    document.body.classList.add('tvx-page-leaving');
    window.setTimeout(()=>location.assign(url.href),190);
  });
});
window.addEventListener('pageshow',()=>document.body.classList.remove('tvx-page-leaving'));

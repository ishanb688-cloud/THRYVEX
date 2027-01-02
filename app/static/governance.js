(() => {
"use strict";
const cfg=window.THRYVEX_GOVERNANCE||{};
const order=["overview","processes","services","rules","governance"];
const labels=["Overview","Processes","Services & Startup","Detection Rules","Governance"];
const $=s=>document.querySelector(s);
const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(path,opts={}){const r=await fetch("/api/governance"+path,{headers:{"Content-Type":"application/json"},...opts});let d={};try{d=await r.json()}catch{}if(!r.ok)throw new Error(d.detail||"Request failed");return d}
function go(delta){const i=order.indexOf(cfg.module);const next=Math.max(0,Math.min(order.length-1,i+delta));if(next!==i){const url="/console/"+order[next];if(window.THRYVEXNavigate)window.THRYVEXNavigate(url,delta);else location.href=url}}
const pageIndex=order.indexOf(cfg.module);
const greeting=$("#operatorGreeting");if(greeting){const hour=new Date().getHours();const period=hour<12?"Good morning":hour<17?"Good afternoon":"Good evening";greeting.textContent=period+", "+(cfg.operatorName||"Operator")+". Your endpoint workspace is ready.";}
if($("#previousPage"))$("#previousPage").disabled=pageIndex<=0;
if($("#nextPage"))$("#nextPage").disabled=pageIndex>=order.length-1;
$("#previousPage")?.addEventListener("click",()=>go(-1));
$("#nextPage")?.addEventListener("click",()=>go(1));
document.addEventListener("keydown",e=>{if(e.key==="Escape"){const drawer=$("#processInspector");if(drawer)drawer.hidden=true;return;}if(["INPUT","TEXTAREA","SELECT"].includes(document.activeElement?.tagName)||document.activeElement?.isContentEditable)return;if(e.key==="ArrowLeft"){e.preventDefault();go(-1)}if(e.key==="ArrowRight"){e.preventDefault();go(1)}});
const endpoint=$("#endpointSelect");if(endpoint){endpoint.value=cfg.endpoint||"DESKTOP-SOC01";endpoint.addEventListener("change",async()=>{try{await api("/endpoint",{method:"POST",body:JSON.stringify({endpoint:endpoint.value})});$("#endpointName").textContent=endpoint.value;await load()}catch(e){alert(e.message)}})}
$("#exportState")?.addEventListener("click",async()=>{try{const data=await api("/export");const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="thryvex-governance-export.json";a.click();URL.revokeObjectURL(url)}catch(e){alert(e.message)}});
$("#simulateThreat")?.addEventListener("click",async()=>{try{const r=await api("/simulate",{method:"POST"});alert("Simulated threat added · PID "+r.process.pid);await load()}catch(e){alert(e.message)}});
function row(title,sub,action="",status=""){return '<div class="connection-row"><div><strong>'+safe(title)+'</strong><small>'+safe(sub)+'</small></div>'+ (status?'<span class="state '+safe(status)+'">'+safe(status.replaceAll("_"," "))+'</span>':"")+action+'</div>'}
async function loadOverview(){const d=await api("/bootstrap");const o=d.overview;$("#totalProcesses").textContent=o.total_processes;$("#activeAnomalies").textContent=o.active_anomalies;$("#totalServices").textContent=o.total_services;$("#postureScore").textContent=o.posture_score+"%";$("#flaggedProcesses").innerHTML=d.processes.filter(p=>p.threat!=="clean").map(p=>row(p.parent+" → "+p.name,"PID "+p.pid+" · "+p.cmd+' · Rule '+p.rule,'<button class="mini-btn" data-inspect="'+p.pid+'">INSPECT ↗</button>',p.threat)).join("")||'<div class="empty-state">No active anomalies.</div>';$("#auditFeed").innerHTML=d.audit_events.map(e=>row(e.time+" · "+e.message,e.actor)).join("")||'<div class="empty-state">No audit events.</div>';document.querySelectorAll("[data-inspect]").forEach(b=>b.onclick=()=>{const url="/console/processes?pid="+b.dataset.inspect;if(window.THRYVEXNavigate)window.THRYVEXNavigate(url,1);else location.href=url})}
async function loadProcesses(){const search=$("#processSearch");async function render(){const d=await api("/processes?q="+encodeURIComponent(search.value));$("#processList").innerHTML=d.map(p=>row(p.name+" · PID "+p.pid,"Parent: "+p.parent+" · User: "+p.user+' · Rule: '+(p.rule||"—"),'<button class="mini-btn" data-inspect="'+p.pid+'">INSPECT ↗</button>',p.threat)).join("")||'<div class="empty-state">No matching processes.</div>';document.querySelectorAll("[data-inspect]").forEach(b=>b.onclick=()=>inspect(Number(b.dataset.inspect)))}async function inspect(pid){const p=await api("/processes/"+pid);$("#processInspector").hidden=false;$("#inspectTitle").textContent=p.name+" · PID "+p.pid;$("#inspectDetails").textContent=JSON.stringify({lineage:p.parent+" → "+p.name,command:p.cmd,user:p.user,sha256:p.sha256,sockets:p.sockets,rule:p.rule},null,2);const term=$("#terminateProcess");term.hidden=cfg.role!=="admin";term.onclick=async()=>{if(!confirm("Remove this process from simulated endpoint telemetry?"))return;try{await api("/processes/"+pid+"/terminate",{method:"POST"});$("#processInspector").hidden=true;await render()}catch(e){alert(e.message)}}}search.addEventListener("input",render);$("#closeInspector").onclick=()=>$("#processInspector").hidden=true;await render();const pid=Number(new URLSearchParams(location.search).get("pid"));if(pid)await inspect(pid)}
async function loadServices(){const d=await api("/services");$("#serviceList").innerHTML=d.services.map(s=>row(s.display_name+" ("+s.name+")",s.binary_path,'<button class="mini-btn" data-service="'+safe(s.name)+'" data-status="'+(s.status==="running"?"stopped":"running")+'">'+(s.status==="running"?"STOP":"START")+'</button>',s.flagged?"warning":s.status)).join("");$("#startupList").innerHTML=d.startup_keys.map(s=>row(s.name,s.location+" · "+s.command,"",s.status)).join("");document.querySelectorAll("[data-service]").forEach(b=>b.onclick=async()=>{try{await api("/services/"+encodeURIComponent(b.dataset.service),{method:"PATCH",body:JSON.stringify({status:b.dataset.status})});await loadServices()}catch(e){alert(e.message)}})}
async function loadRules(){const d=await api("/rules");$("#ruleList").innerHTML=d.map(r=>row(r.id+" · "+r.name,r.description,'<button class="mini-btn" data-rule="'+r.id+'" data-enabled="'+(!r.enabled)+'">'+(r.enabled?"DISABLE":"ENABLE")+'</button>',r.enabled?"enabled":"disabled")).join("");document.querySelectorAll("[data-rule]").forEach(b=>b.onclick=async()=>{try{await api("/rules/"+b.dataset.rule,{method:"PATCH",body:JSON.stringify({enabled:b.dataset.enabled==="true"})});await loadRules()}catch(e){alert(e.message)}})}
async function loadOperators(){const d=await api("/operators");$("#operatorList").innerHTML=d.map(o=>row(o.name+" · "+o.email,"Operator role",cfg.role==="admin"&&o.email!=="admin@sentinelproc.local"?'<select data-role="'+safe(o.email)+'"><option value="analyst" '+(o.role==="analyst"?"selected":"")+'>Analyst</option><option value="admin" '+(o.role==="admin"?"selected":"")+'>Admin</option></select>':"",o.role)).join("");document.querySelectorAll("[data-role]").forEach(s=>s.onchange=async()=>{try{await api("/operators/role",{method:"PATCH",body:JSON.stringify({email:s.dataset.role,role:s.value})})}catch(e){alert(e.message);await loadOperators()}})}
async function checkAgent(){const host=$("#agentStatus");if(!host)return;try{const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),1200);const response=await fetch("http://127.0.0.1:8787/api/health",{signal:controller.signal,mode:"cors"});clearTimeout(timeout);if(!response.ok)throw new Error("Agent health check failed");const health=await response.json();host.textContent="LOCAL AGENT RESPONDS · HEALTH CHECK ONLY · "+(health.product||health.service||"Endpoint agent");host.dataset.state="connected"}catch(e){host.textContent="LOCAL AGENT OFFLINE · Embedded demo telemetry active";host.dataset.state="fallback"}}
async function load(){
 checkAgent();
 const host=document.querySelector(".console-main");
 const target=$("#processList")||$("#serviceList")||$("#ruleList")||$("#operatorList")||$("#flaggedProcesses");
 try{
  await api("/session",{method:"POST"});
  if(cfg.module==="overview")await loadOverview();
  if(cfg.module==="processes")await loadProcesses();
  if(cfg.module==="services")await loadServices();
  if(cfg.module==="rules")await loadRules();
  if(cfg.module==="governance")await loadOperators();
 }catch(e){
  const message=(e&&e.message)||"Unknown module loading error";
  console.error("THRYVEX module load failed:",cfg.module,message);
  const box=document.createElement("div");
  box.className="panel";
  box.setAttribute("role","alert");
  box.style.cssText="margin:18px 0;padding:22px;border:1px solid #b85c4a;color:#f0b6a8;background:#261b19";
  box.innerHTML='<strong>MODULE DATA COULD NOT LOAD</strong><p style="margin:8px 0 0">'+safe(message)+'</p><small>Module: '+safe(cfg.module)+' · API: /api/governance</small>';
  (target?.parentElement||host)?.append(box);
 }
}
load();
})();
const $=s=>document.querySelector(s);
async function api(url,opts={}){const r=await fetch(url,{headers:{"Content-Type":"application/json",...(opts.headers||{})},...opts});let d={};try{d=await r.json()}catch{}if(!r.ok)throw new Error(d.detail||"Request failed");return d}
function safe(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function refresh(){
 try{
  const [overview,connections,metrics]=await Promise.all([api("/api/overview"),api("/api/connections"),api("/api/metrics/local")]);
  $("#mConnections").textContent=overview.connections;$("#mConnected").textContent=overview.connected;$("#mErrors").textContent=overview.errors;$("#mCpu").textContent=metrics.cpu_percent+"%";
  [["cpu",metrics.cpu_percent],["mem",metrics.memory_percent],["disk",metrics.disk_percent]].forEach(([k,v])=>{$("#"+k+"Label").textContent=v+"%";$("#"+k+"Bar").style.width=v+"%";});
  $("#connectionList").innerHTML=connections.length?connections.map(c=>`<div class="connection-row"><div><strong>${safe(c.name)}</strong><small>${safe(c.kind.toUpperCase())} · ${safe((c.purpose||"general").replaceAll("_"," ").toUpperCase())} · ${safe(c.endpoint)}</small></div><span class="state ${safe(c.status)}">${safe(c.status.replace("_"," "))}</span><button class="mini-btn" data-test="${c.id}">TEST ↗</button></div>`).join(""):`<div class="empty-state">No connections registered yet.<br>Add a database to begin.</div>`;
  document.querySelectorAll("[data-test]").forEach(b=>b.onclick=async()=>{b.textContent="TESTING…";try{const r=await api(`/api/connections/${b.dataset.test}/test`,{method:"POST"});alert(r.message);refresh()}catch(e){alert(e.message);b.textContent="TEST ↗"}});
 }catch(e){console.error(e)}
}
$("#addOpen").onclick=()=>$("#modal").classList.add("open");$("#modalClose").onclick=()=>$("#modal").classList.remove("open");$("#modal").onclick=e=>{if(e.target.id==="modal")$("#modal").classList.remove("open")};
async function save(test){const f=$("#connectionForm"),data=Object.fromEntries(new FormData(f));const msg=$("#formMessage");msg.className="form-message";msg.textContent="Saving encrypted connection…";try{const item=await api("/api/connections",{method:"POST",body:JSON.stringify(data)});if(test){msg.textContent="Connection saved. Testing…";const result=await api(`/api/connections/${item.id}/test`,{method:"POST"});msg.textContent=result.message;msg.classList.add(result.ok?"good":"bad")}else{msg.textContent="Connection saved.";msg.classList.add("good")}f.reset();refresh()}catch(e){msg.textContent=e.message;msg.classList.add("bad")}}
$("#connectionForm").onsubmit=e=>{e.preventDefault();save(false)};$("#testBeforeSave").onclick=()=>save(true);
refresh();setInterval(refresh,12000);

// Personal welcome: time-aware greeting and opt-in browser geolocation weather.
(() => {
 const greeting=document.querySelector('#welcomeGreeting');
 const date=document.querySelector('#welcomeDate');
 if(greeting){const hour=new Date().getHours();greeting.textContent=hour<12?'Good morning':hour<17?'Good afternoon':'Good evening';}
 if(date){date.textContent=new Intl.DateTimeFormat(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date()).toUpperCase();}
 const enable=document.querySelector('#weatherEnable');
 const locationLabel=document.querySelector('#weatherLocation');
 const temp=document.querySelector('#weatherTemp');
 const desc=document.querySelector('#weatherDescription');
 const icon=document.querySelector('#weatherIcon');
 if(!enable||!navigator.geolocation)return;
 const symbols={0:['☀','Clear sky'],1:['🌤','Mainly clear'],2:['⛅','Partly cloudy'],3:['☁','Overcast'],45:['〰','Fog'],48:['〰','Depositing rime fog'],51:['☂','Light drizzle'],53:['☂','Drizzle'],55:['☂','Dense drizzle'],61:['☂','Light rain'],63:['☂','Rain'],65:['☂','Heavy rain'],71:['❄','Light snow'],73:['❄','Snow'],75:['❄','Heavy snow'],80:['☂','Rain showers'],81:['☂','Rain showers'],82:['☂','Heavy showers'],95:['⚡','Thunderstorm'],96:['⚡','Thunderstorm with hail'],99:['⚡','Thunderstorm with hail']};
 const fail=message=>{desc.textContent=message;locationLabel.innerHTML='<button type="button" id="weatherRetry">Try location again ↗</button>';document.querySelector('#weatherRetry')?.addEventListener('click',loadWeather);};
 async function loadWeather(){
  if(!navigator.geolocation){fail('Location is not available in this browser');return;}
  enable.disabled=true;enable.textContent='Finding your location…';
  navigator.geolocation.getCurrentPosition(async position=>{
   try{
    const {latitude,longitude}=position.coords;
    const url=`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`;
    const response=await fetch(url);if(!response.ok)throw new Error('Weather service unavailable');
    const data=await response.json();const current=data.current;const [symbol,label]=symbols[current.weather_code]||['◌','Current conditions'];
    temp.textContent=`${Math.round(current.temperature_2m)}°`;
    icon.textContent=symbol;desc.textContent=`${label} · feels like ${Math.round(current.apparent_temperature)}° · humidity ${Math.round(current.relative_humidity_2m)}%`;
    const zone=String(data.timezone||'local time').replaceAll('_',' ');
    locationLabel.textContent=`YOUR AREA · ${zone}`;
   }catch(error){fail('Could not load live weather');}
  },error=>{enable.disabled=false;enable.textContent='Enable location ↗';fail(error.code===1?'Location permission was not granted':'Location unavailable');},{enableHighAccuracy:false,timeout:10000,maximumAge:600000});
 }
 enable.addEventListener('click',loadWeather);
})();


async function loadAgents(){
 const host=$("#agentList");if(!host)return;
 try{
  const agents=await api("/api/agents");
  if(!agents.length){host.innerHTML='<div class="empty-state">No endpoint agents registered yet. Create a token to enrol your first machine.</div>';return;}
  const details=await Promise.all(agents.map(a=>api("/api/agents/"+a.id+"/latest").then(x=>({a,x})).catch(()=>({a,x:null}))));
  host.innerHTML=details.map(({a,x})=>{
   const sample=x?.sample;
   const seen=a.last_seen?new Date(a.last_seen).toLocaleString():"Never";
   const metrics=sample?("CPU "+sample.cpu_percent+"% · RAM "+sample.memory_percent+"% · Disk "+sample.disk_percent+"% · Processes "+sample.process_count):"Waiting for first heartbeat";
   return '<div class="connection-row"><div><strong>'+safe(a.name)+'</strong><small>'+safe(metrics)+' · Last seen: '+safe(seen)+'</small></div><span class="state '+safe(a.status)+'">'+safe(a.status)+'</span><button class="mini-btn" data-agent-history="'+a.id+'">HISTORY ↗</button></div>';
  }).join("");
  host.querySelectorAll("[data-agent-history]").forEach(button=>button.addEventListener("click",async()=>{
   button.disabled=true;button.textContent="LOADING…";
   try{
    const history=await api("/api/agents/"+button.dataset.agentHistory+"/history?limit=20");
    if(!history.samples.length){alert("No telemetry history has been received yet.");return;}
    const lines=history.samples.map(sample=>new Date(sample.sampled_at).toLocaleString()+" | CPU "+sample.cpu_percent+"% | RAM "+sample.memory_percent+"% | Disk "+sample.disk_percent+"% | Processes "+sample.process_count);
    alert("LATEST TELEMETRY — "+history.agent+"\n\n"+lines.join("\n"));
   }catch(error){alert(error.message);}
   finally{button.disabled=false;button.textContent="HISTORY ↗";}
  }));
 }catch(e){host.innerHTML='<div class="empty-state">'+safe(e.message)+'</div>';}
}
const agentForm=$("#agentForm");
if(agentForm)agentForm.addEventListener("submit",async e=>{
 e.preventDefault();const button=agentForm.querySelector("button");button.disabled=true;button.textContent="CREATING…";
 const name=new FormData(agentForm).get("name");
 const panel=$("#agentTokenPanel");
 try{
  const created=await api("/api/agents",{method:"POST",body:JSON.stringify({name})});
  const commands='$env:THRYVEX_URL = "https://thryvex.onrender.com"\n$env:THRYVEX_AGENT_TOKEN = "'+created.token+'"\npy -m pip install psutil\npy .\\thryvex_agent.py';
  panel.hidden=false;panel.className="form-message good";
  panel.innerHTML='<strong>Token created — copy it now. It will not be shown again.</strong><pre>'+safe(commands)+'</pre><button type="button" class="mini-btn" id="copyAgentSetup">COPY SETUP</button><p>Download agent/thryvex_agent.py from the THRYVEX GitHub repository, save it as thryvex_agent.py, then run these PowerShell commands on the endpoint.</p>';
  $("#copyAgentSetup").onclick=async()=>{await navigator.clipboard.writeText(commands);$("#copyAgentSetup").textContent="COPIED";};
  agentForm.reset();await loadAgents();
 }catch(err){panel.hidden=false;panel.className="form-message bad";panel.textContent=err.message;}
 finally{button.disabled=false;button.textContent="+ Create agent token";}
});
loadAgents();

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

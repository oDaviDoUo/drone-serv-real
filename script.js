
const RESOLUTIONS=[
  {group:"4:3",name:"16MP (4616×3464)",w:4616,h:3464},{group:"4:3",name:"12MP (4000×3000)",w:4000,h:3000},
  {group:"4:3",name:"10MP (3648×2736)",w:3648,h:2736},{group:"4:3",name:"8MP (3264×2448)",w:3264,h:2448},
  {group:"4:3",name:"5MP (2560×1920)",w:2560,h:1920},{group:"4:3",name:"3MP (2048×1536)",w:2048,h:1536},
  {group:"4:3",name:"2MP (1600×1200)",w:1600,h:1200},{group:"4:3",name:"0.7MP (1024×768)",w:1024,h:768},
  {group:"4:3",name:"SVGA (800×600)",w:800,h:600},{group:"4:3",name:"VGA (640×480)",w:640,h:480},
  {group:"Widescreen",name:"8MP - 4K (3840×2160)",w:3840,h:2160},{group:"Widescreen",name:"7MP (4096×1800)",w:4096,h:1800},
  {group:"Widescreen",name:"4MP - 1520p (2592×1520)",w:2592,h:1520},{group:"Widescreen",name:"3MP - 1440p (2560×1440)",w:2560,h:1440},
  {group:"Widescreen",name:"2MP - 1080p (1920×1080)",w:1920,h:1080},{group:"Widescreen",name:"900p (1600×900)",w:1600,h:900},
  {group:"Widescreen",name:"1MP - 720p (1280×720)",w:1280,h:720},
  {group:"1:1",name:"9MP (2992×2992)",w:2992,h:2992},{group:"1:1",name:"6MP (2560×2560)",w:2560,h:2560},
  {group:"1:1",name:"4MP (2048×2048)",w:2048,h:2048},
  {group:"Other",name:"1MP (1280×1024)",w:1280,h:1024},{group:"Other",name:"D1 (720×480)",w:720,h:480},
  {group:"Other",name:"2CIF (704×240)",w:704,h:240},{group:"Other",name:"360p (640×360)",w:640,h:360},
  {group:"Other",name:"1CIF (352×240)",w:352,h:240},{group:"Other",name:"180p (320×180)",w:320,h:180},
];

function populateRes(){
  const sel=document.getElementById("res"); const groups={};
  for(const r of RESOLUTIONS) (groups[r.group] ??= []).push(r);

  for(const g of ["4:3","Widescreen","1:1","Other"]){
    const og=document.createElement("optgroup"); og.label=g;
    for(const r of (groups[g]||[])){
      const o=document.createElement("option");
      o.value = `${r.w}x${r.h}`;
      o.textContent = r.name;
      og.appendChild(o);
    }
    sel.appendChild(og);
  }
  sel.value="1920x1080";
}
populateRes();

function clamp(x,a,b){return Math.max(a,Math.min(b,x));}
function activityFactor(a){return a==="low"?0.75:a==="high"?1.35:1.0;}
function codecBpp(c){return c==="h264"?0.085:c==="h265"?0.055:c==="h265p"?0.035:c==="av1"?0.028:0.055;}
function gopFactor(gop){return clamp(1.0-Math.log10(clamp(gop,1,300)/30)*0.04,0.90,1.10);}
function estimateBr(w,h,fps,gop,codec,act){return clamp((w*h*clamp(fps,1,60)*codecBpp(codec)*activityFactor(act)*gopFactor(gop))/1e6,0.2,60);}

function getDisk(){
  const p=document.getElementById("diskPreset").value;
  if(p==="surv_hdd")return{name:"Surveillance HDD",write:180,read:180,mixed:110, iops:75};
  if(p==="fast_hdd")return{name:"Faster HDD (enterprise)",write:230,read:230,mixed:150, iops:120};
  if(p==="ssd_sata")return{name:"SSD SATA",write:500,read:500,mixed:450, iops:20000};

  const mMixed = clamp(parseFloat(document.getElementById("mbsMixed").value||"150"),10,50000);
  return {
    name:"Manual",
    write:clamp(parseFloat(document.getElementById("mbsWrite").value||"180"),10,50000),
    read:clamp(parseFloat(document.getElementById("mbsRead").value||"180"),10,50000),
    mixed:mMixed,
    iops:(mMixed >= 400 ? 20000 : 75)
  };
}

function syncDisk(){
  const m=document.getElementById("diskPreset").value==="manual";
  for(const id of ["mbsWrite","mbsRead","mbsMixed"]){
    const el=document.getElementById(id);
    el.disabled=!m;
    el.style.opacity=m?"1":"0.3";
  }
}
document.getElementById("diskPreset").addEventListener("change",syncDisk);
syncDisk();

const STB=[4,6,8,10,12,14,16,18,20,22,24,26];

function arrThr(raid,n,mixed,safe){
  const s=mixed*safe;
  return raid==="raid10" ? Math.max(1,Math.floor(n/2))*s : n*s;
}

function estIOPS(mbPerSec, ioKB){
  return (mbPerSec*1024)/ioKB; // MB/s -> IOPS at given IO size
}

function tbToTiB(t){return t*(1000**4)/(1024**4);}

function calculate(){
  const cams=clamp(parseFloat(document.getElementById("cams").value||"1"),1,1e5);
  const hours=clamp(parseFloat(document.getElementById("hours").value||"24"),1,24);
  const days=clamp(parseFloat(document.getElementById("days").value||"30"),1,36500);

  const [ws,hs]=(document.getElementById("res").value||"1920x1080").split("x");
  const w=parseInt(ws,10), h=parseInt(hs,10);

  const fps=clamp(parseFloat(document.getElementById("fps").value||"15"),1,60);
  const gop=clamp(parseFloat(document.getElementById("gop").value||"30"),1,300);

  const codec=document.getElementById("codec").value;
  const activity=document.getElementById("activity").value;

  const brMode=document.getElementById("brMode").value;
  const brMan=clamp(parseFloat(document.getElementById("brManual").value||"4"),0.05,1000);

  const recMode=document.getElementById("recordMode").value;
  const motPct=clamp(parseFloat(document.getElementById("motionPct").value||"100"),0,100)/100;

  const streams=document.getElementById("streams").value;
  const lowF=clamp(parseFloat(document.getElementById("lowFactor").value||"0.2"),0.05,0.60);

  const pbCams=clamp(parseFloat(document.getElementById("playbackCams").value||"0"),0,cams);
  const pbPref=document.getElementById("playbackStream").value;

  const raid="jbod";
  const wp=1;

  const safe=clamp(parseFloat(document.getElementById("safePct").value||"70"),10,99)/100;
  const disk=getDisk();

  const hi = (brMode==="manual") ? brMan : estimateBr(w,h,fps,gop,codec,activity);
  const lo = hi*lowF;

  let rHi=0, rLo=0;

  if(recMode==="always"){
    if(streams==="low") rLo=lo;
    else if(streams==="dual"){ rHi=hi; rLo=lo; }
    else rHi=hi;
  } else if(recMode==="motion"){
    if(streams==="low") rLo = lo*motPct;
    else if(streams==="dual"){ rHi=hi*motPct; rLo=lo*motPct; }
    else rHi = hi*motPct;
  } else if(recMode==="motion_low"){
    rLo=lo;
    rHi=hi*motPct;
  }

  const twMbps = cams*(rHi+rLo);

  const lowRecorded =
    (recMode==="always" && (streams==="low" || streams==="dual")) ||
    (recMode==="motion_low") ||
    (recMode==="motion" && (streams==="low" || streams==="dual"));

  let pbUse = pbPref; // hi/low only
  if(pbUse==="low" && !lowRecorded) pbUse="hi";

  const pbMpc = (pbUse==="low") ? lo : hi;
  const pbSpd=clamp(parseFloat(document.getElementById("pbSpeed").value||"1"),0.25,32);
  const pbScr=clamp(1.0+Math.log2(pbSpd)*0.10,1.0,1.7);

  const trMbps = pbCams*pbMpc*pbSpd*pbScr;

  const wMBs = twMbps/8;
  const rMBs = trMbps/8;

  const actF=activityFactor(activity);
  const gs=clamp(30/gop,0.5,3.0);
  const ds=(streams==="dual"||recMode==="motion_low")?1.15:1.0;
  const rs=rMBs>0?1.10:1.0;
  const pe=clamp(1.0+Math.log2(pbSpd)*0.07,1.0,1.5);

  let sf = 1.0 + (actF-1.0)*0.35 + (gs-1.0)*0.20;
  sf = clamp(sf*ds*rs*pe,1.0,2.2);

  const load = (wMBs*wp + rMBs)*sf;

  const ioKB = clamp(256 / sf, 16, 256);
  const reqIOPS = estIOPS(load, ioKB);

  const useTB = (wMBs*3600*hours/1000)*days/1000;
  const useTiB = tbToTiB(useTB);

  const cands=[];
  for(let n=1;n<=24;n++){
    const uf=1; // JBOD
    const arrI = n * disk.iops * safe;
    const iopsUtil = reqIOPS / (arrI || 1);

    for(const tb of STB){
      const utb = n*tb*uf;
      if(utb < useTB) continue;

      const arr = arrThr(raid,n,disk.mixed,safe);
      if(arr < load) continue;

      if(arrI < reqIOPS) continue;

      let level="MIN";
      if(iopsUtil <= 0.65) level="SAFE";
      else if(iopsUtil <= 0.75) level="OPT";
      else if(iopsUtil <= 0.85) level="MIN";
      else continue;

      cands.push({n,tb,raw:n*tb,utb,waste:utb-useTB,arr,arrI,iopsUtil,uf,level});
    }
  }

  const priority={SAFE:0, OPT:1, MIN:2};
  cands.sort((a,b)=>{
    if(priority[a.level] !== priority[b.level]) return priority[a.level]-priority[b.level];
    if(a.n !== b.n) return a.n - b.n;
    return a.raw - b.raw;
  });

  const prof = `${disk.name} | mixed ${disk.mixed} MB/s | safe ${Math.round(safe*100)}%`;

  document.getElementById("kpi_bw").textContent =
    `${wMBs.toFixed(2)} MB/s write + ${rMBs.toFixed(2)} MB/s read`;
  document.getElementById("kpi_load").textContent = `${load.toFixed(2)} MB/s`;
  document.getElementById("kpi_usable").textContent = `${useTB.toFixed(2)} TB · ${useTiB.toFixed(2)} TiB`;
  document.getElementById("kpi_profile").textContent = prof;

  const warns=[];
  const best = cands[0];

  if(best){
    const util = best.iopsUtil;
    if(util >= 0.85) warns.push(`IOPS utilization is ${Math.round(util*100)}% of budget — critical for HDD. Solution: more disks / SSD / less playback load.`);
    else if(util >= 0.70) warns.push(`IOPS utilization is ${Math.round(util*100)}% of budget — borderline. Consider more disks or reducing playback load.`);
  }

  if(recMode==="motion" && motPct<0.2) warns.push("Motion % is very low — in practice it is often higher.");
  if(cands.length===0) warns.push("With these assumptions, no configuration is found for 1..24 disks.");
  if(pbPref==="low" && !lowRecorded) warns.push("Playback set to LOW, but LOW is not recorded in this mode/streams — switched to HI.");

  const warnHtml = warns.length
    ? `<hr><div class="warn">${warns.map(w=>`• ${w}`).join("<br>")}</div>`
    : "";

  const iopsBlock = (() => {
    const best = cands[0];
    const budget = best ? best.arrI : 0;
    const utilPct = best ? (best.iopsUtil * 100) : 0;

    let band = "OK";
    let hint = "Safe margin (recommended for HDD).";
    if (best) {
      if (best.iopsUtil >= 0.85) { band = "CRITICAL"; hint = "Very high random/seek risk for HDD. Recommendation: more disks or SSD/NVMe."; }
      else if (best.iopsUtil >= 0.70) { band = "BORDERLINE"; hint = "Recommendation: increase disk count or reduce playback load."; }
      else if (best.iopsUtil >= 0.50) { band = "CAUTION"; hint = "May work, but peak load can cause stutter."; }
    }

    return `
      <div>IO size (heuristic): <b>${ioKB.toFixed(0)} KB</b></div>
      <div><b>IOPS:</b> demand <b>${reqIOPS.toFixed(0)}</b> / allowed <b>${budget ? budget.toFixed(0) : "—"}</b>
        ${budget ? `(<b>${utilPct.toFixed(0)}%</b> of budget) · <b>${band}</b>` : ""}
      </div>
      <div style="margin-top:6px;color:var(--muted2);font-size:11px">
        HDD thresholds: <b>&lt;65%</b> safe · <b>65–85%</b> borderline · <b>&gt;85%</b> critical.
        ${best ? ` ${hint}` : ""}
      </div>
    `;
  })();

  document.getElementById("out").innerHTML = `
    <div><b>Estimated Hi bitrate:</b> ${hi.toFixed(2)} Mbps ${
      brMode==="manual"
        ? `<span style="color:var(--mag);font-size:11px">(manual)</span>`
        : `<span style="color:var(--muted2);font-size:11px">(auto)</span>`
    }</div>
    <div><b>Recording per camera:</b> ${(rHi+rLo).toFixed(2)} Mbps <span style="color:var(--muted2)">(Hi ${rHi.toFixed(2)} + Low ${rLo.toFixed(2)})</span></div>
    <div><b>Playback:</b> ${pbUse.toUpperCase()} | ${pbCams.toFixed(1)} cams | ${pbSpd}×</div>
    <hr>
    <div>Write: <b>${wMBs.toFixed(2)} MB/s</b> (${twMbps.toFixed(2)} Mbps) · Read: <b>${rMBs.toFixed(2)} MB/s</b> (${trMbps.toFixed(2)} Mbps)</div>
    <div>Write penalty: <b>${wp.toFixed(1)}×</b> · Seek factor: <b>${sf.toFixed(2)}×</b></div>
    <div><b>Effective mixed load: ${load.toFixed(2)} MB/s</b></div>
    <hr>
    ${iopsBlock}
    ${warnHtml}
    <hr>
    <div><b>Required archive:</b> ${useTB.toFixed(2)} TB (${useTiB.toFixed(2)} TiB) — ${days} days</div>
    <div><b>Disk profile:</b> <span style="color:var(--cyan)">${prof}</span></div>
    <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(65,174,169,0.15);color:var(--muted2);font-size:11px">
      TB = 10¹² (manufacturers). OS shows TiB = 2⁴⁰.
    </div>
  `;

  const top=cands.slice(0,1);
  if(top.length){
    const pc=['pill pill-1','pill pill-2','pill pill-3'];
    const pt=['★ Option','◆ Min. RAW','◇ Alternative'];

    document.getElementById("tableWrap").innerHTML = `
      <div class="tbl-label" style="margin-top:20px">Recommended configurations</div>
      <div class="tbl-wrapper"><table class="tbl">
        <thead>
          <tr>
            <th>Option</th><th>Disks</th><th>Size</th><th>RAID</th><th>Usable %</th>
            <th>Usable TB</th><th>RAW TB</th><th>Safe MB/s</th><th>Safe IOPS</th>
          </tr>
        </thead>
        <tbody>
          ${top.map((c,i)=>`
            <tr>
              <td>
                <span class="${pc[i]}">${pt[i]}</span>
                <div style="margin-top:4px;font-size:10px;opacity:0.7">
                  IOPS ${(c.iopsUtil*100).toFixed(0)}% · ${c.level}
                </div>
              </td>
              <td class="mono">${c.n}</td>
              <td class="mono">${c.tb} TB</td>
              <td class="mono">${raid==="jbod"?"JBOD":raid.toUpperCase()}</td>
              <td class="mono">${(c.uf*100).toFixed(1)}%</td>
              <td class="mono">${c.utb.toFixed(2)} TB</td>
              <td class="mono">${c.raw.toFixed(2)} TB</td>
              <td class="mono">${c.arr.toFixed(1)} MB/s</td>
              <td class="mono">${c.arrI.toFixed(0)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table></div>
      <div class="small">Safe throughput = mixed MB/s × safe %. (JBOD in this calculator.)</div>
    `;
  } else {
    document.getElementById("tableWrap").innerHTML="";
  }
}

document.getElementById("btn").addEventListener("click",calculate);

const bm=document.getElementById("brMode"), be=document.getElementById("brManual");
function syncBr(){be.disabled=bm.value!=="manual";be.style.opacity=bm.value!=="manual"?"0.3":"1";}
bm.addEventListener("change",syncBr);
syncBr();

calculate();
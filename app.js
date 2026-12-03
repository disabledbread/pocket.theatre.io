(function(){
"use strict";
const $=i=>document.getElementById(i);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast=m=>{const t=$("toast");t.textContent=m;t.classList.remove("wait");t.classList.add("on");clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove("on"),2600)};
/* várakozásjelző: addig látszik, amíg a következő üzenet vagy a toastDone le nem váltja */
const toastWait=m=>{const t=$("toast");clearTimeout(toast.h);t.textContent=m;t.classList.add("on","wait")};
const toastDone=()=>{const t=$("toast");if(t.classList.contains("wait"))t.classList.remove("on","wait")};
const copy=t=>{const f=()=>{const a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();try{document.execCommand("copy")}catch(e){}a.remove()};
 navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t).catch(f):f()};
const today=()=>new Date().toLocaleDateString("sv-SE");
/* időbélyeg alapú azonosító; egymás után kérve mindig nagyobb az előzőnél, így tömeges felvételnél (pl. megosztott előadás) sem ismétlődhet */
let uidL=0;
const uid=()=>uidL=Math.max(uidL+1,Date.now()+Math.floor(Math.random()*100000));
/* indításkor egy hibás rész (pl. sérült adat) ne akassza meg a többit: a Beállítások és a visszatöltés így is elérhető marad */
const safe=f=>{try{f()}catch(e){console.error(e)}};
const BELL='<svg class="i" style="width:14px;height:14px;vertical-align:-2px" viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
const CHEV='<svg class="i chev" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>';
const KEY="lt-app-v3";
/* saját párbeszédablak: a natív confirm/prompt beágyazott nézetekben (és egyes böngészőkben) le van tiltva */
/* egyszerre egy kérdés látszik: ha közben egy másik is érkezik, az megvárja az előző válaszát */
let dlgQ=Promise.resolve();
function dialog(o){const p=dlgQ.then(()=>dialogShow(o));dlgQ=p.catch(()=>{});return p}
function dialogShow(o){return new Promise(res=>{
 const L=$("dlg"),I=$("di2"),Y=$("dyes"),N=$("dno");
 $("dm").textContent=o.msg;I.style.display=o.input?"block":"none";I.value=o.def==null?"":o.def;
 Y.textContent=o.ok||"OK";Y.className="btn "+(o.danger?"rd":"pr");N.textContent=o.no||"Mégse";
 L.classList.add("on");if(o.input)setTimeout(()=>{I.focus();I.select()},60);
 const done=v=>{L.classList.remove("on");Y.onclick=N.onclick=L.onclick=null;document.removeEventListener("keydown",kd);res(v)};
 const kd=e=>{if(e.key==="Escape")done(null);if(e.key==="Enter"&&o.input)done(I.value)};
 document.addEventListener("keydown",kd);
 Y.onclick=()=>done(o.input?I.value:true);N.onclick=()=>done(null);L.onclick=e=>{if(e.target===L)done(null)};
})}
const ask=(msg,ok,danger)=>dialog({msg,ok:ok||"Igen",danger:danger!==false}).then(v=>v===true);
const askText=(msg,def)=>dialog({msg,input:true,def,ok:"Mentés"});

/* ---- képek: IndexedDB (nagyobb hely, mint a localStorage) ---- */
const DB=new Promise((res,rej)=>{const r=indexedDB.open("pocket-theatre",1);r.onupgradeneeded=()=>r.result.createObjectStore("img");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const idb=(mode,fn)=>DB.then(db=>new Promise((res,rej)=>{const t=db.transaction("img",mode),q=fn(t.objectStore("img"));t.oncomplete=()=>res(q&&q.result);t.onerror=t.onabort=()=>rej(t.error)}));
const imgPut=(k,v)=>idb("readwrite",s=>s.put(v,k));
const imgGet=k=>idb("readonly",s=>s.get(k));
const imgDel=k=>idb("readwrite",s=>s.delete(k));
/* a bélyegképek csak akkor töltődnek be a tárból, amikor a képernyő közelébe érnek (rejtett oldalon és csukott listában nem) */
const imgFill=im=>imgGet(im.dataset.gk||im.dataset.k).then(v=>{if(v)im.src=v}).catch(()=>{});
const imgIO={};
function imgLazy(sel){
 const l=document.querySelectorAll(sel);
 if(!window.IntersectionObserver){l.forEach(imgFill);return}
 if(imgIO[sel])imgIO[sel].disconnect();
 const io=imgIO[sel]=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);imgFill(e.target)}}),{rootMargin:"300px"});
 l.forEach(im=>io.observe(im));
}
const shrink=f=>new Promise((res,rej)=>{const r=new FileReader();r.onerror=rej;
 r.onload=()=>{const im=new Image();im.onerror=rej;
  im.onload=()=>{const k=Math.min(1,1400/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);res(c.toDataURL("image/jpeg",0.75))};
  im.src=r.result};
 r.readAsDataURL(f)});

/* A régi, már nem használt adatok (S.macros, S.plan, a kézzel rögzített túlórák: S.ot) nem törlődnek, a tárban maradnak. */
const D={venues:[],
 dd:"down",gep:[],shows:[],notes:[],theatres:[],rigs:[],chOv:{},tours:[],set:{wage:0},tax:{e:false,u:false},beo:{w:{}}};
let S;try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!S||typeof S!=="object"||Array.isArray(S))S={};
/* átállás a korábbi verziókról */
if(Array.isArray(S.patch)&&S.patch.length&&!S.stages){
 const fl=S.patch[0].fx?S.patch:[{id:uid(),name:"Korábbi import",fx:S.patch}];
 S.stages=[{id:uid(),n:"Általános",files:fl.map(f=>({id:f.id,n:f.name,fx:f.fx}))}];
}
delete S.patch;
if(Array.isArray(S.rig)&&S.rig.length&&!S.rigs)S.rigs=[{id:uid(),n:"Korábbi lista",items:S.rig}];
delete S.rig;
/* hiányzó vagy sérült (más fajtájú) mező helyére az alapérték kerül, a listákból pedig kimarad, ami nem bejegyzés:
   így egy hibás mentésfájl sem tudja megakasztani az indulást */
const kind=v=>Array.isArray(v)?"array":v===null?"null":typeof v;
Object.keys(D).forEach(k=>{
 if(kind(S[k])!==kind(D[k]))S[k]=JSON.parse(JSON.stringify(D[k]));
 else if(Array.isArray(S[k]))S[k]=S[k].filter(x=>kind(x)==="object");
});
if(typeof S.set.wage!=="number")S.set.wage=+S.set.wage||0;
if(kind(S.beo.w)!=="object")S.beo.w={};
/* átállás a színház > színpad > fájl szerkezetre: a beépített patch saját színházat kap, a többi színpad a „Saját” alá kerül; a beépített nem törölhető */
if(Array.isArray(S.stages)){
 const own=[];
 S.stages.forEach(s=>{
  const f=s.files.find(x=>x.n==="Nagyszínpad"||x.n==="Nagyszínpad.xml");
  if(f&&(s.b||(S.nszSeed&&s.n==="Győri Nemzeti Színház"))){f.b=true;S.theatres.push({id:s.id,n:s.n,b:true,stages:[{id:uid(),n:"Nagyszínpad",b:true,files:s.files}]})}
  else own.push(s);
 });
 if(own.length)S.theatres.push({id:uid(),n:"Saját",stages:own});
 delete S.stages;
}
safe(()=>S.theatres.forEach(t=>t.stages.forEach(s=>s.files.forEach(f=>{f.n=String(f.n).replace(/\.xml$/i,"")}))));
/* a Drive-kapcsolat külön kulcson van, így a mentésfájlba nem kerül bele */
const DK="lt-drive";
let DR={};try{DR=JSON.parse(localStorage.getItem(DK))||{}}catch(e){}
let DJ=null;
/* push értesítések beállításai: eszközönként külön (nem kerül a mentésbe), lásd lent a push résznél */
const PK="lt-push";
let PU={};try{PU=JSON.parse(localStorage.getItem(PK))||{}}catch(e){}
let puHook=null;
/* eszközök közötti szinkron állapota (eszközönként, nem kerül a mentésbe); a működése lent, a Drive rész után */
const SYK="lt-sync";
let SY={};try{SY=JSON.parse(localStorage.getItem(SYK))||{}}catch(e){}
let syHook=null;
const save=()=>{try{const j=JSON.stringify(S);localStorage.setItem(KEY,j);if(DJ!==null&&j!==DJ){DJ=j;driveTouch()}}catch(e){toast("A tár megtelt")}if(puHook)puHook();if(syHook)syHook()};
/* korábbi egyképes jegyzetek átemelése az új, többképes tárolóba */
S.notes.forEach(n=>{
 if(n.imgs)return;
 n.imgs=[];
 if(n.img){let v=null;try{v=localStorage.getItem("lt-img-"+n.id)}catch(e){}
  if(v){const k=n.id+"-0";n.imgs=[k];imgPut(k,v).then(()=>{try{localStorage.removeItem("lt-img-"+n.id)}catch(e){}}).catch(()=>{})}}
 delete n.img;
});
save();
DJ=JSON.stringify(S);
/* tartós tárhely kérése, hogy a böngésző helyhiány esetén se törölje az adatokat (a döntés a böngészőé, ezért indításonként újra próbáljuk) */
if(navigator.storage&&navigator.storage.persist)navigator.storage.persisted().then(p=>p||navigator.storage.persist()).then(p=>{$("sto").textContent=p?"Tartós tárhely: bekapcsolva.":"Tartós tárhely: a böngésző még nem engedélyezte, a következő indításkor újra kérjük."}).catch(()=>{});

/* ---- mentés fájlba / visszatöltés ---- */
async function backupBlob(){
 /* a kulcsok és a képek egy tranzakcióban, hogy biztosan összetartozzanak */
 let keys=[],vals=[];const imgs={};
 await idb("readonly",s=>{const k=s.getAllKeys(),v=s.getAll();k.onsuccess=()=>keys=k.result;v.onsuccess=()=>vals=v.result});
 keys.forEach((k,i)=>imgs[k]=vals[i]);
 return new Blob([JSON.stringify({app:"pocket-theatre",v:1,at:new Date().toISOString(),state:S,imgs})],{type:"application/json"});
}
$("bks").onclick=async()=>{
 try{
  const name="pocket-theatre-mentes-"+today()+".json",blob=await backupBlob();
  const f=new File([blob],name,{type:"application/json"});
  /* telefonon a megosztás menü a megbízható út, különösen a kezdőképernyős iPhone-appban */
  if(matchMedia("(pointer:coarse)").matches&&navigator.canShare&&navigator.canShare({files:[f]})){
   try{await navigator.share({files:[f]})}catch(e){if(e.name!=="AbortError")toast("A mentés nem sikerült")}
   return}
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);toast("Mentés kész");
 }catch(e){toast("A mentés nem sikerült")}
};
$("bkl").onclick=()=>$("bkf").click();
$("bkf").onchange=async()=>{
 const f=$("bkf").files[0];$("bkf").value="";if(!f)return;
 restoreBackup(await f.text());
};
async function restoreBackup(txt){
 let b;try{b=JSON.parse(txt)}catch(e){}
 const imgs=b&&b.imgs;
 if(!b||b.app!=="pocket-theatre"||!b.state||typeof b.state!=="object"||Array.isArray(b.state)||!imgs||typeof imgs!=="object"||Object.values(imgs).some(v=>typeof v!=="string"||!v.startsWith("data:image/"))){toast("Ez nem Pocket Theatre mentés");return}
 if(!await ask("Visszatöltöd a mentést ("+String(b.at||"").slice(0,10)+")?\n\nA mostani adatok helyére a fájl tartalma kerül.","Visszatöltés"))return;
 toastWait("Visszatöltés…");
 /* előbb az adatok, utána a képek (egy tranzakcióban): ha bármelyik hibázik, a régi állapot marad */
 const old=localStorage.getItem(KEY);
 try{
  localStorage.setItem(KEY,JSON.stringify(b.state));
  await idb("readwrite",s=>{s.clear();Object.keys(imgs).forEach(k=>s.put(imgs[k],k))});
  DJ=null;DR.dirty=false;driveStore();
  location.reload();
 }catch(e){
  try{localStorage.setItem(KEY,old)}catch(e2){}
  toast("A visszatöltés nem sikerült, a régi adatok maradtak");
 }
}

/* ---- Google Drive mentés: a felhasználó saját Drive-jába, szerver nélkül. Csak a saját fájljait látja (drive.file). Nem ment magától: változás esetén wifin 3, mobilneten 7 nap után a Konzol fülön felajánlja a mentést. Naponta és eszközönként egy fájl, eszközönként az utolsó 2 marad. ---- */
const DRIVE_ID="625403851691-lbe1b86urdojd0m24e2sggiljnl9k7i1.apps.googleusercontent.com";
const DRIVE_DIR="Pocket Theatre",DRIVE_KEEP=2,DRIVE_DAYS=3,DRIVE_DAYS_MOBILE=7,DRIVE_API="https://www.googleapis.com";
if(!DR.dev)DR.dev=Math.random().toString(36).slice(2,8);
let driveTc=null,driveWait=null,driveBusy=false,driveGen=0,driveListOn=false,driveCardOff=false;
function driveStore(){try{localStorage.setItem(DK,JSON.stringify(DR))}catch(e){}}
const driveHasTok=()=>DR.tok&&DR.exp>Date.now()+60000;
function driveLoad(){
 if(!driveLoad.p)driveLoad.p=new Promise((res,rej)=>{const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.onload=res;s.onerror=()=>{driveLoad.p=null;rej(new Error("offline"))};document.head.appendChild(s)}).then(()=>{
  driveTc=google.accounts.oauth2.initTokenClient({client_id:DRIVE_ID,scope:"https://www.googleapis.com/auth/drive.file",
   callback:r=>{const w=driveWait;driveWait=null;if(!r.error){DR.tok=r.access_token;DR.exp=Date.now()+r.expires_in*1000;driveStore()}if(w){if(r.error)w.rej(new Error(r.error));else w.res()}},
   error_callback:e=>{const w=driveWait;driveWait=null;if(w)w.rej(new Error(e.type||"popup"))}});
 });
 return driveLoad.p;
}
/* a Google új bejelentkezést csak koppintásra enged megnyitni, ezért ezt mindig gombnyomásból hívjuk */
/* a bezárt Google-ablakról a böngésző nem mindig szól, ezért idővel feladjuk a várakozást */
function driveLogin(prompt){return driveLoad().then(()=>new Promise((res,rej)=>{const w=driveWait={res,rej};setTimeout(()=>{if(driveWait===w){driveWait=null;rej(new Error("popup_closed"))}},120000);driveTc.requestAccessToken({prompt})}))}
async function driveApi(path,opt){
 opt=opt||{};
 const r=await fetch(DRIVE_API+path,Object.assign({},opt,{headers:Object.assign({Authorization:"Bearer "+DR.tok},opt.headers)}));
 if(!r.ok){const e=new Error("drive "+r.status);e.status=r.status;try{e.reason=((await r.json()).error.errors[0]||{}).reason}catch(x){}throw e}
 return r;
}
/* nem végleges törlés: a Drive kukájába kerül, onnan a felhasználó visszahozhatja */
const driveTrash=id=>driveApi(`/drive/v3/files/${id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({trashed:true})});
async function driveDir(make){
 const q=encodeURIComponent(`name='${DRIVE_DIR}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
 const f=(await (await driveApi(`/drive/v3/files?q=${q}&fields=files(id)`)).json()).files[0];
 if(f||!make)return f&&f.id;
 return (await (await driveApi("/drive/v3/files?fields=id",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:DRIVE_DIR,mimeType:"application/vnd.google-apps.folder"})})).json()).id;
}
async function driveFiles(dir){
 const q=encodeURIComponent(`'${dir}' in parents and trashed=false`);
 return (await (await driveApi(`/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=100&fields=files(id,name,modifiedTime,size)`)).json()).files.filter(f=>/^pocket-theatre-\d.*\.json$/.test(f.name));
}
function driveFail(e){
 if(e.status===401){DR.tok=null;driveStore();driveNote="A Drive-kapcsolat megszakadt, jelentkezz be újra."}
 else if(e.status===403&&e.reason==="storageQuotaExceeded")driveNote="A Google Drive megtelt, a mentés nem sikerült.";
 else if(e.status===403||e.status===404)driveNote="A Drive nem engedte a mentést, próbáld újra később.";
 else driveNote="Nem sikerült elérni a Drive-ot. Ellenőrizd az internetet, és próbáld újra.";
 renderDrive();
}
let driveNote="";
async function driveUpload(){
 if(driveBusy||!DR.on||!driveHasTok())return false;
 driveBusy=true;const gen=driveGen;
 try{
  const name=`pocket-theatre-${today()}-${DR.dev}.json`,tail=`-${DR.dev}.json`,dir=await driveDir(true),files=await driveFiles(dir),old=files.find(f=>f.name===name);
  const blob=await backupBlob();
  const st=await driveApi(old?`/upload/drive/v3/files/${old.id}?uploadType=resumable`:"/upload/drive/v3/files?uploadType=resumable",{method:old?"PATCH":"POST",headers:{"Content-Type":"application/json; charset=UTF-8","X-Upload-Content-Type":"application/json","X-Upload-Content-Length":String(blob.size)},body:JSON.stringify(old?{}:{name,parents:[dir]})});
  const up=await fetch(st.headers.get("Location"),{method:"PUT",body:blob});
  if(!up.ok){const e=new Error("feltöltés "+up.status);e.status=up.status;throw e}
  const mine=files.filter(f=>f.name.endsWith(tail)&&f.name!==name).sort((a,b)=>b.name.localeCompare(a.name));
  for(const f of mine.slice(DRIVE_KEEP-1))await driveTrash(f.id);
  try{DR.list=await driveFiles(dir)}catch(x){}
  DR.last=new Date().toISOString();if(gen===driveGen)DR.dirty=false;driveNote="";driveCardOff=false;driveListOn=false;driveStore();renderDrive();
  return true;
 }catch(e){driveFail(e);return false}
 finally{driveBusy=false}
}
/* mobilnetet csak ott tudunk kizárni, ahol a böngésző megmondja a kapcsolat típusát (iPhone-on nem) */
const driveWifi=()=>{const t=navigator.connection&&navigator.connection.type;return !t||["wifi","ethernet","unknown","other"].includes(t)};
const driveNext=()=>DR.last?new Date(DR.last).getTime()+(driveWifi()?DRIVE_DAYS:DRIVE_DAYS_MOBILE)*864e5:0;
const driveDue=()=>DR.on&&DR.dirty&&navigator.onLine!==false&&Date.now()>=driveNext();
/* a változás jelölve marad akkor is, ha közben bezárul az app */
function driveTouch(){
 if(!DR.on)return;
 driveGen++;DR.dirty=true;driveStore();
 renderDrive();
}
async function driveShowList(){
 const dir=await driveDir(false),files=dir?await driveFiles(dir):[];
 DR.list=files;driveListOn=true;driveStore();renderDrive();
 return files;
}
function renderDrive(){
 const on=!!DR.on;
 const lastT=DR.last?"Utolsó mentés: "+new Date(DR.last).toLocaleString("hu-HU",{dateStyle:"short",timeStyle:"short"}):"Még nincs mentés a Drive-on.";
 const nextT=!DR.dirty?"":Date.now()<driveNext()?"\nKövetkező felajánlás: "+new Date(driveNext()).toLocaleDateString("hu-HU"):"\nVan új változás.";
 $("gdc").style.display=on?"none":"";
 $("gdo").style.display=on?"":"none";
 $("gds").textContent=driveNote||(!on?"A saját Drive-odra ment, egy „Pocket Theatre” mappába. A többi fájlodat az app nem látja.":lastT+nextT);
 $("gdx").style.display=on?"":"none";
 const sd=syDue();
 $("gdk").style.display=on&&(sd||driveDue())&&!driveCardOff?"":"none";
 $("gdk").querySelector("h2").textContent=sd?"Szinkron":"Mentés esedékes";$("gdb").textContent=sd?"Frissítés":"Mentés";
 $("gdt").textContent=sd?"Koppints, és összehangolom a többi eszközöddel.":driveWifi()?"Van új változás.":"Régóta nincs mentés. Mobilnetet használsz.";
 safe(syRender);
 $("gdr").textContent=driveListOn?"Mégse":"Visszatöltés";
 /* a lista mindig látszik, de kiválasztani csak a Visszatöltés gomb után lehet belőle */
 $("gdl").innerHTML=!on||!DR.list?"":!DR.list.length?(driveListOn?'<p class="sub" style="margin:10px 0 0">Nincs még mentés a Drive-on.</p>':""):`<p class="sub" style="margin:12px 0 8px">${driveListOn?"Melyiket töltsük vissza?":"Mentések a Drive-on"}</p>`+DR.list.map(f=>`<button class="bkr" ${driveListOn?"":"disabled"} data-gdf="${esc(f.id)}"><b>${esc(new Date(f.modifiedTime).toLocaleString("hu-HU",{dateStyle:"short",timeStyle:"short"}))}</b><span>${Math.max(1,Math.round((+f.size||0)/1024))} KB${f.name.endsWith(`-${DR.dev}.json`)?" · ez az eszköz":" · másik eszköz"}</span></button>`).join("");
}
const driveOffMsg=e=>e.message==="offline"?"Nem érhető el a Google, ellenőrizd az internetet":e.message==="popup_failed_to_open"||e.message==="popup_closed"?"A bejelentkezés nem fejeződött be":"A Google-bejelentkezés nem sikerült";
/* érvényes hozzáférés kell: ha lejárt, koppintásra újra kér (már engedélyezett fióknál jóváhagyás nélkül) */
async function driveEnsure(){if(!driveHasTok())await driveLogin(DR.on?"":"consent")}
/* Drive-művelet várakozásjelzővel: a gomb addig nem nyomható, a kiírás pedig mutatja, hogy dolgozik az app */
async function driveRun(btn,msg,fn){
 if(btn){btn.disabled=true;btn.classList.add("busy")}
 toastWait(msg);
 try{await fn()}
 catch(e){if(e.status){driveFail(e);toast(driveNote)}else toast(driveOffMsg(e))}
 finally{if(btn){btn.disabled=false;btn.classList.remove("busy")}toastDone()}
}
const driveSave=async()=>{await driveEnsure();toast(await driveUpload()?"Mentés kész":driveNote||"A mentés nem sikerült")};
$("gdc").onclick=()=>driveRun($("gdc"),"Csatlakozás…",async()=>{
 await driveLogin("consent");
 DR.on=true;DR.dirty=false;driveNote="";driveStore();
 const files=await driveShowList();
 if(files.length)toast("Találtam korábbi mentést, alul visszatöltheted");
 else toast(await driveUpload()?"Első mentés kész":driveNote||"A mentés nem sikerült");
});
$("gdn").onclick=()=>driveRun($("gdn"),"Mentés a Drive-ra…",driveSave);
/* a kártya a gombnyomásra azonnal eltűnik; sikertelen mentésnél a következő megnyitáskor jön vissza */
$("gdb").onclick=()=>{
 const sd=syDue();driveCardOff=true;renderDrive();
 if(sd)driveRun(null,"Szinkron…",async()=>{await driveEnsure();await syRun();driveCardOff=false;renderDrive()});
 else driveRun(null,"Mentés a Drive-ra…",driveSave);
};
$("gdr").onclick=()=>{
 if(driveListOn){driveListOn=false;renderDrive();return}
 driveRun($("gdr"),"Mentések betöltése…",async()=>{await driveEnsure();await driveShowList()});
};
$("gdl").addEventListener("click",e=>{
 const b=e.target.closest("[data-gdf]");if(!b)return;
 driveRun(b,"Mentés letöltése…",async()=>{
  await driveEnsure();
  const txt=await (await driveApi(`/drive/v3/files/${encodeURIComponent(b.dataset.gdf)}?alt=media`)).text();
  toastDone();await restoreBackup(txt);
 });
});
$("gdx").onclick=async()=>{
 if(!await ask("Leválasztod a Google Drive-ot?\n\nA mentés leáll, a telefonon lévő adatok megmaradnak.","Leválasztás"))return;
 let wipe=false,gone=false;
 try{
  await driveEnsure();
  wipe=await ask("A Drive kukájába teszed az ezzel az appal készült összes mentést is?\n\nA Google általában 30 nap után véglegesen törli őket, addig onnan visszahozhatók.","Kukába");
  toastWait("Leválasztás…");
  if(wipe){const dir=await driveDir(false);if(dir)for(const f of await syList(dir))await driveTrash(f.id)}
  await driveLoad();await new Promise(res=>google.accounts.oauth2.revoke(DR.tok,res));gone=true;
 }catch(e){}
 DR={dev:DR.dev};SY={};syStore();driveNote="";driveListOn=false;driveStore();renderDrive();
 toast(gone?(wipe?"Leválasztva, a mentések a Drive kukájában vannak":"Leválasztva"):"Leválasztva ezen a telefonon. A hozzáférést a Google-fiókodban is visszavonhatod");
};
document.addEventListener("visibilitychange",renderDrive);
if(navigator.connection&&navigator.connection.addEventListener)navigator.connection.addEventListener("change",renderDrive);
/* ---- Szinkron az eszközök között, a saját Drive-on keresztül (szerver nélkül) ----
   Egy közös fájl (pocket-theatre-sync.json) a Pocket Theatre mappában. Az adatok bejegyzésenként kerülnek bele
   (egy jegyzet, egy táj, egy hét beosztása…), mindegyik a módosítás idejével; összefésüléskor bejegyzésenként a frissebb nyer,
   és a törlésnek is van ideje, így a törölt elem nem tér vissza. Nem kerül bele: a beállítások (az órabér kivételével),
   a beépített, jelszóval védett patch, a pultok címei, a DIP irány és a jelszavak. A képek külön fájlokban, egyszer töltődnek fel.
   A Google-hozzáférés egy óráig érvényes: addig magától szinkronizál, utána a Ma oldal alján egy koppintás kell hozzá. */
const SYF="pocket-theatre-sync.json",SY_ARR=["gep","shows","notes","rigs","tours","theatres"],SY_MAP=["chOv"];
function syStore(){try{localStorage.setItem(SYK,JSON.stringify(SY))}catch(e){}}
const syHash=t=>{let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))|0;return h};
function syFlat(){const o={},J=JSON.stringify;
 SY_ARR.forEach(k=>{const a=(S[k]||[]).filter(x=>!(k==="theatres"&&x.b));a.forEach(x=>{o[k+":"+x.id]=J(x)});o["ord:"+k]=J(a.map(x=>String(x.id)))});
 SY_MAP.forEach(k=>Object.keys(S[k]||{}).forEach(m=>{o[k+":"+m]=J(S[k][m])}));
 Object.keys(S.beo.w||{}).forEach(m=>{o["beo.w:"+m]=J(S.beo.w[m])});
 o["tax"]=J(S.tax);o["beo.from"]=J(S.beo.from===undefined?null:S.beo.from);o["set.wage"]=J(S.set.wage);
 return o}
/* a helyi változások időbélyegzése; init: a már meglévő adatok „régiként” kerülnek be, így ütközésnél a Drive-on lévő nyer */
function syMark(init){
 const f=syFlat(),now=Date.now();let n=0;SY.t=SY.t||{};SY.d=SY.d||{};SY.h=SY.h||{};
 Object.keys(f).forEach(k=>{const h=syHash(f[k]);if(SY.h[k]!==h){SY.h[k]=h;SY.t[k]=init?1:now;delete SY.d[k];n++}});
 Object.keys(SY.h).forEach(k=>{if(!(k in f)){delete SY.h[k];delete SY.t[k];SY.d[k]=now;n++}});
 syStore();return {f,n}}
function syMerge(Rm){
 const {f}=syMark(),E={},Dl={},now=Date.now(),re=Rm.e||{},rdel=Rm.d||{};
 new Set([...Object.keys(f),...Object.keys(SY.d),...Object.keys(re),...Object.keys(rdel)]).forEach(k=>{
  const lt=k in f?(SY.t[k]||1):-1,ld=SY.d[k]||-1,rt=re[k]?re[k][0]:-1,rd=rdel[k]||-1,best=Math.max(lt,ld,rt,rd);
  /* egyforma időnél a Drive-on lévő nyer, így minden eszköz ugyanarra áll be */
  if(rt>=0&&best===rt)E[k]=[rt,re[k][1]];
  else if(lt>=0&&best===lt)E[k]=[lt,f[k]];
  else if(now-best<90*864e5)Dl[k]=best});
 return {e:E,d:Dl}}
function syApply(M){
 const P=k=>JSON.parse(M.e[k][1]),pre=c=>{const o={};Object.keys(M.e).forEach(k=>{if(k.startsWith(c+":"))o[k.slice(c.length+1)]=P(k)});return o};
 SY_ARR.forEach(c=>{const it=pre(c),ord=(M.e["ord:"+c]?P("ord:"+c):[]).filter(id=>it[id]);Object.keys(it).forEach(id=>{if(!ord.includes(id))ord.push(id)});
  const a=ord.map(id=>it[id]);S[c]=c==="theatres"?S.theatres.filter(t=>t.b).concat(a):a});
 SY_MAP.forEach(c=>{S[c]=pre(c)});S.beo.w=pre("beo.w");
 if(M.e.tax)S.tax=P("tax");
 const bf=M.e["beo.from"]?P("beo.from"):null;if(bf===null)delete S.beo.from;else S.beo.from=bf;
 if(M.e["set.wage"]&&typeof P("set.wage")==="number")S.set.wage=P("set.wage");
}
const syImgKeys=()=>{const o=new Set(),w=x=>{if(Array.isArray(x))x.forEach(w);else if(x&&typeof x==="object")Object.keys(x).forEach(k=>{if(k==="imgs"&&Array.isArray(x[k]))x[k].forEach(v=>{if(typeof v==="string")o.add(v)});else w(x[k])})};
 SY_ARR.filter(k=>k!=="theatres").forEach(k=>w(S[k]));return o};
const syImgName=k=>"img-"+encodeURIComponent(k)+".txt";
async function syList(dir){let all=[],pt="";
 do{const q=encodeURIComponent(`'${dir}' in parents and trashed=false`),r=await (await driveApi(`/drive/v3/files?q=${q}&pageSize=1000&fields=nextPageToken,files(id,name)${pt?"&pageToken="+pt:""}`)).json();all=all.concat(r.files||[]);pt=r.nextPageToken||""}while(pt);
 return all}
async function syPut(dir,name,id,body,type){
 if(id)return driveApi(`/upload/drive/v3/files/${id}?uploadType=media`,{method:"PATCH",headers:{"Content-Type":type},body});
 const b="pt"+Math.random().toString(36).slice(2);
 return driveApi("/upload/drive/v3/files?uploadType=multipart&fields=id",{method:"POST",headers:{"Content-Type":"multipart/related; boundary="+b},
  body:`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name,parents:[dir]})}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n${body}\r\n--${b}--`})}
const syDevName=()=>{const u=navigator.userAgent,t=/iPad/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1)?"iPad":/iPhone/.test(u)?"iPhone":/Android/.test(u)?"Android":/Windows/.test(u)?"Windows":/Mac/.test(u)?"Mac":"Eszköz";
 return t+((matchMedia("(display-mode: standalone)").matches||navigator.standalone)?" · app":" · böngésző")};
let syBusy=false,syAgain=false,syT=null;
async function syRun(mode){
 if(syBusy){syAgain=true;return false}
 if(!SY.on||!DR.on||!driveHasTok())return false;
 syBusy=true;
 try{
  const dir=await driveDir(true),all=await syList(dir),sf=all.find(f=>f.name===SYF);
  let Rm={};if(sf)Rm=await (await driveApi(`/drive/v3/files/${sf.id}?alt=media`)).json();
  if(!Rm||typeof Rm!=="object")Rm={};
  const M=mode==="replace"?{e:Rm.e||{},d:Rm.d||{}}:syMerge(Rm);
  const before=JSON.stringify(S);syApply(M);const changed=JSON.stringify(S)!==before;
  /* hiányzó képek: le a Drive-ról, fel a Drive-ra */
  const have=new Map(all.filter(f=>f.name.startsWith("img-")).map(f=>[f.name,f.id])),loc=new Set(await idb("readonly",st=>st.getAllKeys())||[]);
  for(const k of syImgKeys()){const nm=syImgName(k);
   if(loc.has(k)&&!have.has(nm)){const v=await imgGet(k);if(v)await syPut(dir,nm,null,v,"text/plain")}
   else if(!loc.has(k)&&have.has(nm)){const v=await (await driveApi(`/drive/v3/files/${have.get(nm)}?alt=media`)).text();if(v.startsWith("data:image/"))await imgPut(k,v)}}
  const dev=Object.assign({},Rm.dev||{});dev[DR.dev]={n:syDevName(),t:Date.now()};
  Object.keys(dev).forEach(k=>{if(!dev[k]||Date.now()-dev[k].t>120*864e5)delete dev[k]});
  await syPut(dir,SYF,sf&&sf.id,JSON.stringify({app:"pocket-theatre-sync",v:1,at:new Date().toISOString(),e:M.e,d:M.d,dev}),"application/json");
  /* a helyi nyilvántartás a közös állapothoz igazodik */
  SY.t={};Object.keys(M.e).forEach(k=>{SY.t[k]=M.e[k][0]});SY.d=M.d;SY.h={};const f=syFlat();Object.keys(f).forEach(k=>{SY.h[k]=syHash(f[k])});
  SY.dev=dev;SY.last=Date.now();SY.pend=false;SY.err="";syStore();
  if(changed){save();safe(renderMa);if(!$("shx").classList.contains("on")&&!$("dlg").classList.contains("on"))safe(()=>go(navCur()))}
  return true;
 }catch(e){if(e.status){driveFail(e);SY.err=driveNote}else SY.err="Nem sikerült elérni a Drive-ot.";syStore();return false}
 finally{syBusy=false;renderDrive();if(syAgain){syAgain=false;setTimeout(syRun,1000)}}
}
/* változás után pár másodperccel magától szinkronizál, ha van érvényes hozzáférés; ha nincs, a Ma oldal alján szól */
syHook=()=>{if(!SY.on)return;clearTimeout(syT);syT=setTimeout(()=>{if(syMark().n){SY.pend=true;syStore();if(driveHasTok()&&navigator.onLine!==false)syRun();else renderDrive()}},2500)};
function syDue(){return !!(SY.on&&DR.on&&!driveHasTok()&&(SY.pend||Date.now()-(SY.last||0)>30*60000))}
const syAuto=()=>{if(SY.on&&DR.on&&driveHasTok()&&navigator.onLine!==false&&Date.now()-(SY.last||0)>60000)syRun()};
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")syAuto()});
setTimeout(syAuto,1500);
async function syEnable(){
 await driveEnsure();
 const dir=await driveDir(true),sf=(await syList(dir)).find(f=>f.name===SYF);let mode="merge";
 if(sf&&!await ask("Már van szinkronizált adat a Drive-on egy másik eszközödről.\n\nÖsszefésüljem az itt lévőkkel? (Ha nem, választhatod, hogy a Drive-on lévők kerüljenek ide.)","Összefésülés",false)){
  if(!await ask("A Drive-on lévő adatok kerüljenek ide, az itteniek helyére?\n\nA beállítások, a védett részek és a pultok címei itt maradnak.","Csere"))return;mode="replace"}
 SY={on:true};syMark(true);syStore();
 toast(await syRun(mode)?"Szinkron bekapcsolva":SY.err||"A szinkron nem sikerült");
}
const syAgo=t=>{const m=Math.round((Date.now()-t)/60000);return m<1?"most":m<60?m+" perce":m<1440?Math.round(m/60)+" órája":new Date(t).toLocaleDateString("hu-HU")};
function syRender(){
 const X=document.querySelector("#sx .gsy");if(!X)return;
 if(!DR.on){X.innerHTML="";return}
 const dv=Object.entries(SY.dev||{}).sort((a,b)=>b[1].t-a[1].t);
 X.innerHTML=`<button class="tgr sytg" data-syt><div class="tx"><b>Szinkron az eszközeid között</b><span>${SY.on?esc(SY.err||(SY.last?"Utoljára: "+syAgo(SY.last):"Még nem futott")):"Telefon, iPad és web ugyanazzal a Drive-val"}</span></div><i class="tg${SY.on?" on":""}"></i></button>`
  +(SY.on?`<div class="syd"><div class="syh">Csatlakozott eszközök · ${dv.length}</div>${dv.map(([id,d])=>`<div class="syr"><b>${esc(d.n||"Eszköz")}${id===DR.dev?" <em>ez az eszköz</em>":""}</b><span>${syAgo(d.t)}</span></div>`).join("")}
   <button class="btn2 sec" data-syn style="margin:10px 0 0">Szinkron most</button>
   <p class="syi">Nem kerül át: a beállítások, a védett részek, a pultok címei és a jelszavak. A Google-hozzáférés óránként lejár, utána a Ma oldal alján egy koppintással frissül.</p></div>`:"");
}
document.addEventListener("click",e=>{
 if(e.target.closest("#sx [data-syt]")){
  if(SY.on){ask("Kikapcsolod a szinkront ezen az eszközön?\n\nAz adatok itt és a Drive-on is megmaradnak.","Kikapcsolás").then(ok=>{if(ok){SY={};syStore();renderDrive()}})}
  else driveRun(null,"Szinkron bekapcsolása…",syEnable);return}
 if(e.target.closest("#sx [data-syn]"))driveRun(e.target.closest("[data-syn]"),"Szinkron…",async()=>{await driveEnsure();toast(await syRun()?"Szinkron kész":SY.err||"A szinkron nem sikerült")});
});

setInterval(renderDrive,600000);
driveStore();renderDrive();
/* a Google-szkript előtöltése (hogy a koppintásra rögtön nyílhasson a bejelentkezés) ne az indulással versenyezzen */
if(DR.on)setTimeout(()=>driveLoad().catch(()=>{}),1500);

/* ---- megjelenés: automatikus, világos vagy sötét; eszközönként, a mentésfájlba nem kerül ---- */
function renderTheme(){const v=document.documentElement.dataset.theme||"";document.querySelectorAll("#thm button").forEach(b=>b.classList.toggle("on",b.dataset.th===v))}
$("thm").addEventListener("click",e=>{const b=e.target.closest("[data-th]");if(!b)return;const v=b.dataset.th;
 if(v)document.documentElement.dataset.theme=v;else delete document.documentElement.dataset.theme;
 try{v?localStorage.setItem("lt-theme",v):localStorage.removeItem("lt-theme")}catch(x){}renderTheme()});
renderTheme();

/* ---- új felület: közös váz (fejléc-gombok, alulról felcsúszó lap, oldalon belüli aloldalak) ---- */
const SVG=(i,c="ic")=>`<svg class="${c}"><use href="#${i}"/></svg>`;
/* oldalanként a fejléc jobb oldali kerek gombjai: [ikon, művelet] */
const ACT={"v-console":[["i-plus","remAdd"]],"v-beo":[["i-share","beoIcs"]],"v-patch":[["i-plus","patchImport"]],"v-notes":[["i-plus","noteNew"]],
 "v-hours":[["i-gear","berSet"],["i-plus","tourNew"]],"v-rig":[["i-scan","scan"],["i-plus","rigNew"]],"v-shows":[["i-plus","showNew"]],
 "v-calc":[["i-share","calcShare"]],"v-gep":[["i-scan","gepScan"],["i-plus","gepNew"]]};
const ACTF={};
function setAct(id){$("tact").innerHTML=(PG[id]?[]:ACT[id]||[]).map(([i,a])=>`<button class="rb" data-act="${a}" aria-label="${a}">${SVG(i)}</button>`).join("")}
document.addEventListener("click",e=>{const b=e.target.closest("[data-act]");if(b&&ACTF[b.dataset.act]){e.preventDefault();ACTF[b.dataset.act](b)}});
/* oldalon belüli aloldal (pl. Beosztás → Túlóra): PG[nézet] = az aloldal állapota; a vissza előbb ezt zárja */
const PG={},PGR={};
function subOpen(id,v){PG[id]=v;document.body.classList.add("subpg");(PGR[id]||(()=>{}))();setAct(id);window.scrollTo(0,0);navSync()}
function subBack(){const id=navCur();if(!PG[id])return false;delete PG[id];document.body.classList.remove("subpg");(PGR[id]||(()=>{}))();setAct(id);return true}
/* alulról felcsúszó lap: cím, bal (Mégse) és jobb (Mentés) gomb, tartalom; a háttérre koppintva bezárul */
let shxR=null,shxC=null;
function sheet(o){
 /* mindig friss lap-elem, hogy az előző lap eseménykezelői ne maradjanak rajta */
 const X=$("shx"),old=X.querySelector(".sheet"),B=old.cloneNode(false);old.replaceWith(B);
 B.innerHTML=`<div class="grab"></div><div class="sht"><span data-sx>${o.left===undefined?"Mégse":o.left}</span><b>${o.title||""}</b><em data-sr>${o.right||""}</em></div>${o.body||""}`;
 shxR=o.onRight||null;shxC=o.onClose||null;
 void B.offsetHeight;X.classList.add("on");X.setAttribute("aria-hidden","false");document.body.classList.add("noscroll");
 if(o.onOpen)o.onOpen(B);navSync();return B;
}
function sheetClose(){const X=$("shx");if(!X.classList.contains("on"))return;X.classList.remove("on");X.setAttribute("aria-hidden","true");document.body.classList.remove("noscroll");const c=shxC;shxC=shxR=null;if(c)c()}
$("shx").addEventListener("click",async e=>{
 if(e.target.classList.contains("dim")||e.target.closest("[data-sx]"))sheetClose();
 else if(e.target.closest("[data-sr]")){if(!shxR||await shxR($("shx").querySelector(".sheet"))!==false)sheetClose()}
});
document.body.classList.add("wg");

/* ---- navigáció ---- */
const TT={"v-ma":"Ma","v-console":"Web Remote","v-dmx":"DMX","v-musor":"Műsor","v-shows":"Előadások","v-misc":"Egyebek","v-notes":"Jegyzetek","v-patch":"Patch","v-calc":"Patch számoló","v-free":"Szabad DMX","v-rig":"Színpad","v-gep":"Gépállás","v-set":"Beállítások","v-beo":"Beosztás","v-hours":"Bér","v-map":"Térkép","v-sys":"Rendszer"};
/* az alsó menü négy gombja szabadon választható (az Egyebek mindig megmarad); ami nincs lent, az az Egyebek alatt érhető el */
const SLOT_NEV={"v-ma":"Ma","v-console":"Konzol","v-dmx":"DMX","v-musor":"Műsor","v-shows":"Táj","v-notes":"Jegyzet","v-patch":"Patch","v-calc":"Számoló","v-free":"Szabad","v-rig":"Színpad","v-gep":"Gépállás","v-beo":"Beosztás","v-hours":"Bér","v-map":"Térkép","v-sys":"Rendszer"};
/* a Tirisztor a Rendszer fül része lett: aki azt tette az alsó menübe, annak a Rendszer kerül oda */
if(S.set.slot==="v-tiri")S.set.slot="v-sys";
/* az új felület (2026-11-29): az alsó sávban három választható gomb és a ••• (Több); egyszer mindenkinél
   Ma · Műsor · Beosztás lesz belőle, utána a Beállításokban szabadon átállítható */
if(!S.set.nav2){S.set.bar=["v-ma","v-musor","v-beo"];S.set.nav2=1;save()}
function barIds(){
 const src=Array.isArray(S.set.bar)?S.set.bar:["v-ma","v-musor","v-beo"];
 const b=src.filter((x,i,a)=>SLOT_NEV[x]&&a.indexOf(x)===i).slice(0,3);
 for(const x of Object.keys(SLOT_NEV))if(b.length<3&&!b.includes(x))b.push(x);
 return b;
}
/* az első gomb a kezdőoldal: ide nyílik az app, és innen lép ki a telefonos vissza */
const home=()=>barIds()[0];
const isSub=id=>!!TT[id]&&id!=="v-misc"&&!barIds().includes(id);
function renderSlot(){
 const ids=barIds();
 document.querySelectorAll(".side .bb").forEach((b,i)=>{const id=ids[i];b.dataset.t=id;b.innerHTML=document.querySelector(`.mi[data-go="${id}"] svg`).outerHTML+`<span>${SLOT_NEV[id]}</span>`});
 document.querySelectorAll("#v-misc .mi").forEach(m=>{m.hidden=ids.includes(m.dataset.go)});
 LG.innerHTML="";
 const nev=k=>esc(document.querySelector(`.mi[data-go="${k}"] b`).textContent);
 $("bar").innerHTML=ids.map((id,i)=>`<div><label>${i+1}. gomb</label><select data-i="${i}">${Object.keys(SLOT_NEV).map(k=>`<option value="${k}"${k===id?" selected":""}>${nev(k)}</option>`).join("")}</select></div>`).join("");
 const v=navCur();document.querySelectorAll(".side button").forEach(x=>x.classList.toggle("on",x.dataset.t===(isSub(v)?"v-misc":v)));
 $("back").style.display=isSub(v)?"":"none";
}
$("bar").addEventListener("change",e=>{
 const s=e.target.closest("select");if(!s)return;
 const ids=barIds(),i=+s.dataset.i,v=s.value,k=ids.indexOf(v);
 if(k>=0&&k!==i)ids[k]=ids[i];
 ids[i]=v;S.set.bar=ids;save();renderSlot();
});
/* telefonon az Egyebek nem külön oldal, hanem a középső gombból kirepülő menü */
const LN=$("lnch"),LG=$("lgrid"),phone=matchMedia("(max-width:700px)");
let lnBack=false;
function lnBuild(){
 if(LG.childElementCount)return;
 const it=[...document.querySelectorAll("#v-misc .mi:not([hidden])")].map(m=>[m.dataset.go,m.querySelector("svg").outerHTML,m.querySelector("b").textContent]);
 /* három oszlop, ha úgy kijön kereken (pl. 9 oldal = 3×3), különben négy; a Beállítások mindig külön, alul középen */
 LG.classList.toggle("c4",it.length%3!==0);
 it.push(["v-set",'<svg class="i" viewBox="0 0 24 24"><use href="#i-gear"/></svg>',"Beállítások"]);
 LG.innerHTML=it.map(([g,s,n])=>`<button class="lt" data-go="${g}"><span class="ic">${s}</span>${esc(n)}</button>`).join("");
}
/* minden menüpont a gomb közepéből indul; a gombhoz közelebbiek indulnak előbb */
function lnPos(){
 const b=$("mnu").querySelector(".mc").getBoundingClientRect(),cx=b.left+b.width/2,cy=b.top+b.height/2,g=LG.getBoundingClientRect();
 const d=[...LG.children].map(t=>({t,dx:cx-(g.left+t.offsetLeft+t.offsetWidth/2),dy:cy-(g.top+t.offsetTop+28)}));
 d.sort((a,b)=>Math.hypot(a.dx,a.dy)-Math.hypot(b.dx,b.dy)).forEach((o,i,a)=>{
  const st=o.t.style;st.setProperty("--dx",o.dx+"px");st.setProperty("--dy",o.dy+"px");st.setProperty("--do",i*10+"ms");st.setProperty("--dc",(a.length-1-i)*12+"ms");
 });
}
function lnOpen(back){
 lnBuild();lnPos();void LG.offsetWidth;
 lnBack=!!back;LN.classList.add("on");LN.setAttribute("aria-hidden","false");document.body.classList.add("lopen","noscroll");
}
function lnClose(pick){
 if(!LN.classList.contains("on"))return;
 LN.classList.remove("on");LN.setAttribute("aria-hidden","true");document.body.classList.remove("lopen","noscroll");
 if(pick){pick.classList.add("go");setTimeout(()=>pick.classList.remove("go"),450)}
}
LN.addEventListener("click",e=>lnClose(e.target.closest(".lt")));
phone.addEventListener("change",()=>{if(!phone.matches)lnClose()});
function go(id,back){
 /* telefonon az Egyebek a kirepülő menüt nyitja-zárja, az aktuális oldal marad alatta */
 if(id==="v-misc"&&phone.matches){LN.classList.contains("on")?lnClose():lnOpen(back);return}
 lnClose();
 const prev=(document.querySelector(".view.on")||{}).id;
 if(PG[id]){delete PG[id];safe(PGR[id]||(()=>{}))}document.body.classList.remove("subpg");
 document.querySelectorAll(".view").forEach(v=>v.classList.toggle("on",v.id===id));
 const root=isSub(id)?"v-misc":id;
 document.querySelectorAll(".side button").forEach(b=>b.classList.toggle("on",b.dataset.t===root));
 $("ttl").textContent=TT[id];
 $("back").style.display=isSub(id)?"":"none";
 setAct(id);
 /* a Beállítások az Egyebek fejlécében, fogaskerékként érhető el; a kettő közötti váltás animált */
 $("gear").style.display=id==="v-misc"?"":"none";
 $("scan").style.display=id==="v-rig"?"":"none";
 const anim=(el,c)=>{el.classList.remove(c);void el.offsetWidth;el.classList.add(c)};
 if(prev==="v-misc"&&id==="v-set")anim($("back"),"pop");
 if(prev==="v-set"&&id==="v-misc")anim($("gear"),"in");
 if(id==="v-hours")renderHours();
 if(id==="v-set")driveLoad().catch(()=>{});
 if(id==="v-sys")renderSys();
 if(id==="v-map")renderMap();
 if(id==="v-musor")renderMusor();
 if(id==="v-rig")renderRig();
 if(id==="v-free")renderFree();
 if(id==="v-beo")renderBeo();
 if(id==="v-patch")safe(renderPatch2);
 if(id==="v-set")safe(renderSet2);
 if(id==="v-calc")safe(renderCalc2);
 document.body.classList.toggle("home",id==="v-ma"||id==="v-musor");
 document.body.classList.toggle("onkon",id==="v-console");
 if(typeof wnavSync==="function")wnavSync();
 renderMa();
 window.scrollTo(0,0);
 /* a Műsor a mai (vagy a következő) előadásnál nyíljon */
 if(id==="v-musor"){const e=document.querySelector("#msb .ev:not(.past)");if(e)window.scrollTo(0,Math.max(0,e.getBoundingClientRect().top+scrollY-150))}
 navSync();
}
/* telefonos vissza (Android gesztus és gomb): az appon belül lép vissza, és csak a Konzolról lép ki.
   Ehhez egy őrző előzmény-bejegyzés kell, amíg nem a sima Konzolon vagyunk. */
const navCur=()=>{const v=document.querySelector(".view.on");return v?v.id:home()};
const navOverlay=()=>!$("gfoc").hidden||document.body.classList.contains("rmon")||LN.classList.contains("on")||$("shx").classList.contains("on")||!!PG[navCur()]||$("dlg").classList.contains("on")||$("shr").classList.contains("on")||$("scn").classList.contains("on")||$("lb").classList.contains("on")||$("rm").classList.contains("full")||$("mp").classList.contains("full");
function navSync(){
 const need=navCur()!==home()||navOverlay(),has=!!(history.state&&history.state.pt);
 if(need&&!has)history.pushState({pt:1},"");
 else if(!need&&has){navSync.skip=true;history.back()}
}
window.addEventListener("popstate",()=>{
 if(navSync.skip){navSync.skip=false;return}
 if($("dlg").classList.contains("on"))$("dno").click();
 else if($("shx").classList.contains("on"))sheetClose();
 else if(!$("gfoc").hidden)gfocClose();
 else if(subBack())0;
 else if($("scn").classList.contains("on"))scanClose();
 else if($("shr").classList.contains("on"))shrClose();
 else if($("lb").classList.contains("on"))closeLb();
 else if($("rm").classList.contains("full"))setFull(false);
 else if(document.body.classList.contains("rmon"))rmMin();
 else if($("mp").classList.contains("full"))setMapFull(false);
 /* ha a vissza gesztus nyitotta a menüt, a következő vissza a Konzolra visz (mint régen az Egyebek oldalról); egyébként csak bezárja */
 else if(LN.classList.contains("on")){const b=lnBack;lnClose();if(b&&isSub(navCur()))go(home())}
 else go(isSub(navCur())?"v-misc":home(),true);
 navSync();
});
/* ablakok nyitása és zárása után igazítjuk az őrzőt (rögzítő fázis, mert egyes gombok megállítják a kattintást) */
document.addEventListener("click",()=>setTimeout(navSync,0),true);
renderSlot();
document.addEventListener("click",e=>{const t=e.target.closest("[data-t],[data-go]");if(t)go(t.dataset.t||t.dataset.go)});
/* teljes képernyős térképnél a csípés ne az oldalt nagyítsa (a térkép saját nagyítása a saját kezelőjén át továbbra is működik) */
/* a nem passzív érintésfigyelő lassítja a görgetést, ezért az oldalon csak teljes képernyős térkép alatt van bekapcsolva */
const zoomStop=e=>{if($("mp").classList.contains("full")&&(e.type==="gesturestart"||e.touches.length>1))e.preventDefault()};
function noPageZoom(d,on){
 const m=on===false?"removeEventListener":"addEventListener";
 d[m]("gesturestart",zoomStop);
 d[m]("touchmove",zoomStop,{passive:false});
}
/* a térkép kibontva, ugyanezen az oldalon belül töltődik be, ezért betöltés után kitöltjük vele a keretet (a térkép a saját méretfigyelőjével igazodik) */
$("mf").addEventListener("load",()=>{
 try{
  const d=$("mf").contentDocument;if(!d||!d.getElementById("ns")||d.getElementById("pt-fit"))return;
  const s=d.createElement("style");s.id="pt-fit";
  s.textContent="html,body{margin:0!important;height:100%!important;overflow:hidden!important;background:#14141b!important}#vis-container{height:100%!important}#ns{height:100%!important;border-radius:0!important}";
  d.head.appendChild(s);
  noPageZoom(d);
 }catch(e){}
});
$("mre").onclick=()=>{if(MAP)$("mf").srcdoc=MAP.html};
const VP=document.querySelector('meta[name="viewport"]'),VP0=VP.content;
const setMapFull=v=>{$("mp").classList.toggle("full",v);noPageZoom(document,v);document.body.classList.toggle("noscroll",v);VP.content=v?VP0+", maximum-scale=1, user-scalable=no":VP0};
$("mff").onclick=()=>setMapFull(true);
$("mfc").onclick=()=>setMapFull(false);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("mp").classList.contains("full"))setMapFull(false)});

/* ---- konzol + remote ---- */
const url=v=>{v=v.trim();if(!v)return"";return /^https?:\/\//i.test(v)?v:"http://"+v};
const DEMO='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;font:16px system-ui;background:#111;color:#eee;display:flex;flex-direction:column;height:100vh"><div style="padding:14px;background:#222;font-weight:700">grandMA2 Web Remote (DEMÓ)</div><div style="flex:1;padding:14px;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;align-content:start">'+[1,2,3,4,5,6,7,8].map(n=>'<div style="background:#2d3748;border-radius:8px;padding:18px 0;text-align:center">Exec '+n+'</div>').join("")+'</div><input id="cmdline-input" placeholder="Command line" style="margin:14px;padding:14px;font-size:16px;border-radius:8px;border:0"></body>';
let cur="";
const setFull=v=>{$("rm").classList.toggle("full",v);document.body.classList.toggle("noscroll",v)};
function conn(ip){
 const raw=ip.trim();if(!raw){toast("Add meg az IP címet");return}
 const demo=raw.toLowerCase()==="demo",u=url(raw);
 cur=raw;renderVenues();
 const f=$("fr");
 if(demo){f.removeAttribute("src");f.srcdoc=DEMO}else{f.removeAttribute("srcdoc");f.src=u}
 $("rm").style.display="";$("rmt").textContent=demo?"Demó remote":u;setFull(false);$("rm").classList.add("min");void $("rm").offsetHeight;$("rm").classList.remove("min");document.body.classList.add("rmon");document.body.classList.remove("rmmin");wakeOn();
 S.set.lastRem=raw;save();
 const vn=S.venues.find(v=>v.ip===raw);$("rmn").textContent=demo?"Demó":vn?vn.n:"Egyszeri";$("rmi").textContent=demo?"demo":raw;
 /* a böngészők az https oldalba ágyazott http tartalmat letilthatják, ilyenkor az Új lapon gomb marad */
 $("cnote").textContent="Betöltés: "+(demo?"demó":u)+". Ha üres marad, használd az Új lapon gombot, és ellenőrizd a Wi-Fit."+(!demo&&location.protocol==="https:"&&u.indexOf("http:")===0?" A böngésző biztonsági okból letilthatja a http-s remote beágyazását ezen a https oldalon.":"");
}
function renderVenues(){
 safe(renderKon);
 $("venues").innerHTML=S.venues.map((v,i)=>`<span class="chip${v.ip===cur?" act":""}"><button data-v="${i}">${esc(v.n)} <i>${esc(v.ip)}</i></button><button class="cx" data-dv="${i}" title="Törlés" aria-label="Törlés">✕</button></span>`).join("");
}
$("venues").addEventListener("click",async e=>{
 const d=e.target.closest("[data-dv]");
 if(d){const v=S.venues[+d.dataset.dv];if(!await ask("Biztosan törlöd a(z) „"+v.n+"” mentett remote-ot?","Törlés"))return;S.venues=S.venues.filter(x=>x!==v);save();renderVenues();return}
 const b=e.target.closest("[data-v]");
 if(b){const i=b.dataset.v,v=S.venues[+i];$("ip").value=v.ip;conn(v.ip);const nb=document.querySelector(`[data-v="${i}"]`);if(nb){const c=nb.parentNode;c.classList.add("go");setTimeout(()=>c.classList.remove("go"),700)}}
});
$("vs").onclick=()=>{const n=$("vn").value.trim(),ip=$("vi").value.trim();if(!n||!ip){toast("Név és IP kell");return}S.venues.push({n,ip});save();renderVenues();$("vn").value=$("vi").value=""};
$("cn").onclick=()=>conn($("ip").value);
$("nt").onclick=()=>{const u=url($("ip").value);u?window.open(u,"_blank"):toast("Add meg az IP címet")};
$("rmc").onclick=()=>setFull(false);
$("rmf").onclick=()=>setFull(true);
/* amíg a remote nyitva van, a képernyő ne aludjon el (Screen Wake Lock; ahol nincs, ott csendben kimarad) */
let wakeL=null;
async function wakeOn(){try{if("wakeLock" in navigator&&!wakeL&&document.visibilityState==="visible"){wakeL=await navigator.wakeLock.request("screen");wakeL.addEventListener("release",()=>{wakeL=null})}}catch(e){wakeL=null}}
function wakeOff(){const w=wakeL;wakeL=null;if(w)w.release().catch(()=>{})}
/* appváltás után a rendszer elengedi, visszatéréskor újra kérjük */
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&(document.body.classList.contains("rmon")||document.body.classList.contains("rmmin")))wakeOn()});
/* lekicsinyítés: a kapcsolat (és az ébren tartás) megmarad, közben más oldal használható; vissza a Web Remote oldal kártyájával */
function rmMin(){$("rm").classList.add("min");document.body.classList.remove("rmon");document.body.classList.add("rmmin");rmPill();safe(renderKon);navSync()}
function rmPill(){if(typeof wnavSync==="function")wnavSync();let p=$("rmpill");if(!p){p=document.createElement("button");p.id="rmpill";p.onclick=()=>{if(navCur()!=="v-console")go("v-console");rmOpen()};document.body.appendChild(p)}p.innerHTML=`<i></i>Remote · ${esc($("rmn").textContent||"")}`}
function rmOpen(){$("rm").classList.remove("min");document.body.classList.add("rmon");document.body.classList.remove("rmmin");safe(renderKon);navSync()}
function resetRemote(){
 const f=$("fr");f.removeAttribute("srcdoc");f.src="about:blank";
 $("rm").style.display="none";setFull(false);$("rm").classList.remove("min");document.body.classList.remove("rmon","rmmin");wakeOff();cur="";$("ip").value="";$("rmt").textContent="";$("cnote").textContent="";
 renderVenues();toast("Remote bezárva");
}
$("rmx").onclick=async()=>{
 if(!await ask("Biztosan bezárod a remote-ot?\n\nA kapcsolat megszakad, és a konzol oldal újra az elejéről indul.","Bezárás"))return;
 resetRemote();
};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("rm").classList.contains("full"))setFull(false)});
safe(renderVenues);

/* ---- DMX (0-ról indul, ON irány alapból lefelé, legfeljebb 3 számjegy) ---- */
let ad=0;
function renderDip(){
 const dir=S.dd==="up"?"up":"down";
 $("dip").className="dip "+dir;
 if(!$("dip").children.length){let h="";for(let i=0;i<9;i++)h+=`<div class="sw" data-b="${i}"><b>${i+1}</b><div class="trk"><u>ON</u><div class="kn"></div></div><em>${1<<i}</em></div>`;$("dip").innerHTML=h}
 [...$("dip").children].forEach((s,i)=>s.classList.toggle("on",!!((ad>>i)&1)));
 document.querySelectorAll("#dir button").forEach(b=>b.classList.toggle("on",b.dataset.d===dir));
 const on=[];for(let i=0;i<9;i++)if((ad>>i)&1)on.push(i+1);
 $("dss").textContent="ON kapcsolók: "+(on.join(", ")||"nincs")+" · ON = "+(dir==="up"?"fent ▲":"lent ▼");
 ["da","dsv"].forEach(i=>{if(document.activeElement!==$(i))$(i).value=ad});
 safe(renderDmx2);
}
$("dip").addEventListener("click",e=>{const s=e.target.closest(".sw");if(s){ad^=1<<+s.dataset.b;renderDip()}});
/* a cím a mezőben és a nagy számra koppintva is beírható */
["da","dsv"].forEach(i=>{const el=$(i);
 el.oninput=()=>{
  const s=el.value.replace(/\D/g,"").slice(0,3);
  ad=Math.min(511,s===""?0:parseInt(s,10));
  el.value=s===""?"":(parseInt(s,10)>511?"511":s);
  renderDip();
 };
 el.onfocus=()=>{if(i==="dsv"||el.value==="0")el.select()};
 el.onblur=()=>{el.value=ad};
});
$("dir").onclick=e=>{const b=e.target.closest("button");if(b){S.dd=b.dataset.d;save();renderDip()}};
safe(renderDip);

/* ---- patch számoló ---- */
let ptxt="";
$("pc").onclick=()=>{
 const g=(i,a,b)=>Math.min(b,Math.max(a,parseInt($(i).value,10)||a));
 const u=g("pu",1,9999),a=g("pa",1,512),f=g("pf",1,512),n=g("pn",1,500);let c=(u-1)*512+a-1,L=[];
 for(let i=0;i<n;i++){if(c%512+f>512)c=(Math.floor(c/512)+1)*512;L.push(`#${i+1}   ${Math.floor(c/512)+1}.${String(c%512+1).padStart(3,"0")}`);c+=f}
 ptxt=L.join("\n");$("po").textContent=ptxt};
$("pcp").onclick=()=>{if(ptxt){copy(ptxt);toast("Másolva")}else toast("Előbb számolj")};

/* ---- táj: előadások ---- */
const showF=v=>{$("sf").style.display=v?"block":"none";if(v)$("sn").focus()};
$("newShow").onclick=()=>showF($("sf").style.display==="none");ACTF.showNew=()=>showSheet();
$("sc").onclick=()=>showF(false);
$("ss").onclick=()=>{const n=$("sn").value.trim();if(!n){toast("Adj nevet");return}
 S.shows.push({id:uid(),n,v:$("sv").value.trim(),d:$("sd").value,t:$("st").value,it:[],f1:false,f2:false});save();
 if(window.Notification&&Notification.permission==="default")Notification.requestPermission();
 ["sn","sv","sd","st"].forEach(i=>$(i).value="");showF(false);renderShows()};
const prog=s=>{const dn=s.it.filter(x=>x.d).length;return {dn,p:s.it.length?Math.round(dn/s.it.length*100):0}};
const SO=new Set();
function renderShows(){
 setTimeout(()=>safe(renderShows2),0);
 if(!S.shows.length){$("shows").innerHTML='<div class="card"><p class="meta" style="text-align:center">Még nincs előadás. Kattints a „＋ Új előadás” gombra.</p></div>';return}
 /* elöl a legutóbb létrehozott (az id időbélyeg alapú), a dátum szerint elmúltak összecsukva a lista végén, a legfrissebb elöl */
 const td=today(),isPast=s=>s.d&&s.d<td;
 const L=S.shows.filter(s=>!isPast(s)).sort((a,b)=>b.id-a.id),P=S.shows.filter(isPast).sort((a,b)=>a.d<b.d?1:-1);
 const meta=s=>esc([s.v,s.d,s.t?"indulás "+s.t:""].filter(Boolean).join(" · "));
 const body=s=>{const pr=prog(s);return `<div class="bar"><div data-bar="${s.id}" style="width:${pr.p}%"></div></div><div class="meta" data-bt="${s.id}">${pr.dn} / ${s.it.length} kész</div>
  ${s.it.map((x,i)=>`<label class="it${x.d?" d":""}"><input type="checkbox" data-s="${s.id}" data-i="${i}" ${x.d?"checked":""}><span><span class="tx">${esc(x.t)}</span></span><button class="x2" data-r="${s.id}" data-i="${i}" type="button">✕</button></label>`).join("")}
  <div class="row" style="margin-top:10px"><input data-in="${s.id}" placeholder="Új checklist pont..."><button class="btn sm a" data-ab="${s.id}">Hozzáad</button></div>`};
 $("shows").innerHTML=L.map(s=>`<div class="card t"><div style="display:flex;justify-content:space-between;gap:8px"><div><h2>${esc(s.n)}</h2><div class="meta">${meta(s)}</div></div><div style="display:flex;gap:6px;align-self:flex-start">${s.d?`<button class="btn sm" data-sk="${s.id}">Naptárba</button>`:""}<button class="btn dg sm" data-sd="${s.id}">Törlés</button></div></div>
  ${body(s)}</div>`).join("")+P.map(s=>`<details class="fg past" data-ps="${s.id}" ${SO.has(String(s.id))?"open":""}><summary>${CHEV}<b>${esc(s.n)}</b><span class="tp">${meta(s)}</span><span class="gr"></span></summary><div class="fgb"><button class="btn dg sm" data-sd="${s.id}" style="margin-bottom:10px">Törlés</button>${body(s)}</div></details>`).join("");
}
$("shows").addEventListener("toggle",e=>{const id=e.target.dataset&&e.target.dataset.ps;if(id){if(e.target.open)SO.add(id);else SO.delete(id)}},true);
const fs=id=>S.shows.find(s=>String(s.id)===String(id));
$("shows").addEventListener("change",e=>{
 const c=e.target;if(!c.dataset.s)return;
 const s=fs(c.dataset.s);s.it[+c.dataset.i].d=c.checked;save();
 const lb=c.closest(".it");lb.classList.toggle("d",c.checked);lb.classList.remove("pop");void lb.offsetWidth;lb.classList.add("pop");
 const pr=prog(s);document.querySelector(`[data-bar="${s.id}"]`).style.width=pr.p+"%";
 document.querySelector(`[data-bt="${s.id}"]`).textContent=pr.dn+" / "+s.it.length+" kész";
});
$("shows").addEventListener("click",async e=>{
 const t=e.target;
 if(t.dataset.sk){
  /* emlékeztető előző nap 18:00-kor és aznap 07:00-kor, ahogy az app saját értesítései; a kezdés utániakat elhagyjuk */
  const s=fs(t.dataset.sk),st=new Date(s.d+"T"+(s.t||"00:00")+":00"),at=(dd,h)=>Math.round((new Date(st.getFullYear(),st.getMonth(),st.getDate()+dd,h)-st)/6e4);
  const android=/Android/i.test(navigator.userAgent);
  if(!await ask(`Hozzáadod a naptárhoz?\n\n${s.n}\n${s.d}${s.t?" · indulás "+s.t:""}${s.v?" · "+s.v:""}\n\n${android?"A Google Naptár saját emlékeztetője lesz rajta.":"Emlékeztető előző nap 18:00-kor és aznap 07:00-kor."}${s.t?" A befejezést 3 órával későbbre tesszük, ezt a naptárban átírhatod.":" Indulási idő nélkül egész napos esemény lesz."}`,"Hozzáadás",false))return;
  calAdd({cim:s.n,datum:s.d,kezd:s.t||"",hely:s.v,leiras:"Tájelőadás",alarms:[at(-1,18),at(0,7)].filter(m=>m<=0)});
 }
 else if(t.dataset.sd){if(await ask("Törlöd az előadást?")){S.shows=S.shows.filter(s=>String(s.id)!==t.dataset.sd);save();renderShows()}}
 else if(t.dataset.r){e.preventDefault();fs(t.dataset.r).it.splice(+t.dataset.i,1);save();renderShows()}
 else if(t.dataset.ab){const i=document.querySelector(`[data-in="${t.dataset.ab}"]`),v=i.value.trim();if(v){fs(t.dataset.ab).it.push({t:v,d:false});save();renderShows();document.querySelector(`[data-in="${t.dataset.ab}"]`).focus()}}
});
$("shows").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.dataset.in)document.querySelector(`[data-ab="${e.target.dataset.in}"]`).click()});
safe(renderShows);

/* ---- műsor: a színház havi PDF-jeiből naponta készülő lista (a repó musor mappája, napi GitHub Action); offline az utoljára letöltött marad ---- */
const MUSOR_URL="https://raw.githubusercontent.com/disabledbread/pocket.theatre.io/main/musorlista.json",MUK="lt-musor";
let MU=null;try{MU=JSON.parse(localStorage.getItem(MUK))}catch(e){}
const MS_SOR=["Nagyszínház","Kisfaludy terem","Padlásszínház","Székhelyen kívül"],MS_ROV={"Nagyszínház":"Nagyszínház","Kisfaludy terem":"Kisfaludy","Padlásszínház":"Padlás","Székhelyen kívül":"Táj"};
const MS_HO=["január","február","március","április","május","június","július","augusztus","szeptember","október","november","december"],MS_NAP=["V","H","K","Sze","Cs","P","Szo"];
let msH=null,msSz=null,msOff=false,msAt=0;
function musorLoad(){
 msAt=Date.now();
 fetch(MUSOR_URL,{cache:"no-cache"}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(d=>{
  if(!d||!d.honapok||!d.szinpadok)throw new Error("adat");
  MU=d;msOff=false;try{localStorage.setItem(MUK,JSON.stringify(d))}catch(e){}
 }).then(()=>{
  if($("v-musor").classList.contains("on"))renderMusor();
  if($("v-ma").classList.contains("on"))safe(renderHome);
  /* a Színpad listáját (a mai előadás kiemelése miatt) csak akkor rajzoljuk újra, ha nincs benne félbehagyott beírás */
  if(![...document.querySelectorAll("#rigl input")].some(i=>i.value))renderRig();
 },()=>{msOff=true;renderMusor()});
}
const msSzinpadok=()=>MS_SOR.filter(s=>MU.szinpadok[s]).concat(Object.keys(MU.szinpadok).filter(s=>!MS_SOR.includes(s)));
/* színpadonként: a mai nap, ha van ma előadás, különben a következő előadásnap */
function msKiemelt(sz){const td=today(),nap=(MU.szinpadok[sz]||[]).map(t=>t.datum).filter(d=>d>=td).sort()[0];return {nap,ma:nap===td}}
/* naptár-feliratkozás: a napi futás a három székhelyi színpad minden kombinációjára készít egy .ics fájlt a naptar/ mappába
   (pl. nagyszinhaz-padlas.ics); a telefon naptára magától újraolvassa, így a módosítások és az új hónapok is megjelennek,
   amíg le nem iratkozol. Androidon a Google Naptár veszi fel. A táj nem kerül bele. */
const MS_FEED={"Nagyszínház":"nagyszinhaz","Kisfaludy terem":"kisfaludy","Padlásszínház":"padlas"};
let msFeedOpen=false,msFeedSel=new Set(Object.keys(MS_FEED));
function msFeedUrl(f){
 const u=new URL("naptar/"+f+".ics",location.href),wc="webcal://"+u.host+u.pathname;
 return /Android/i.test(navigator.userAgent)?"https://calendar.google.com/calendar/render?cid="+encodeURIComponent(wc):wc;
}
function msFeed(){
 if(!msFeedOpen)return "";
 const iOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),and=/Android/i.test(navigator.userAgent);
 const ki=iOS?"Leiratkozás: Naptár app → Naptárak → ⓘ → Leiratkozás.":and?"Leiratkozás: Google Naptár → Beállítások → a naptár → Leiratkozás.":"Leiratkozás a naptárprogram beállításaiban.";
 const f=Object.keys(MS_FEED).filter(s=>msFeedSel.has(s)).map(s=>MS_FEED[s]).join("-");
 return `<div class="msdd"><p class="sub" style="margin:0 0 8px">Jelöld be, melyik színpadok kellenek. Egyszer kell felvenni, utána a változások és az új hónapok maguktól megjelennek. Csak a végleges műsor kerül bele, az előzetes nem.</p>
  <div class="msfd">${Object.keys(MS_FEED).map(s=>`<button class="msck${msFeedSel.has(s)?" on":""}" data-mfs="${esc(s)}">${msFeedSel.has(s)?"✓ ":""}${esc(MS_ROV[s]||s)}</button>`).join("")}</div>
  ${f?`<a class="btn pr wide" style="margin-top:10px" href="${msFeedUrl(f)}" target="_blank" rel="noopener">Feliratkozás</a>`:'<p class="sub" style="margin:10px 0 0">Legalább egy színpadot jelölj be.</p>'}
  <p class="sub" style="margin:8px 0 0">${ki} Ha később másik színpadokat szeretnél, a régire iratkozz le, és vedd fel az újat.</p></div>`;
}
const msHely=(t,sz)=>sz==="Székhelyen kívül"?(t.megjegyzes||"Tájelőadás"):"Győri Nemzeti Színház, "+sz;
const msDatum=d=>{const x=new Date(d+"T12:00:00");return `${MS_HO[x.getMonth()]} ${x.getDate()}., ${MS_NAP[x.getDay()]}`};
const MS_RN=["Vas","Hétfő","Kedd","Sze","Csüt","Pén","Szo"];
function renderMusor(){
 const B=$("msb");if(!B)return;
 if(!MU){B.innerHTML=`<div class="mh"><b>Műsor</b></div><p class="hint">${msOff?"Nem sikerült letölteni a műsort. Az első betöltéshez internet kell.":"Műsor betöltése…"}</p>`;return}
 const td=today(),hs=Object.keys(MU.honapok).sort(),szs=msSzinpadok();
 if(!hs.includes(msH))msH=hs.includes(td.slice(0,7))?td.slice(0,7):hs[0];
 if(!szs.includes(msSz))msSz=szs[0];
 const L=MU.szinpadok[msSz]||[],a=MU.honapok[msH]||{},hi=hs.indexOf(msH),ho=MS_HO[+msH.slice(5)-1];
 const fr=new Date(MU.frissitve);
 const evs=L.map((t,i)=>[t,i]).filter(([t])=>t.datum.startsWith(msH)).map(([t,i])=>{const x=new Date(t.datum+"T12:00:00");
  const sub=[t.alcim,t.megjegyzes].filter(Boolean).join(" · ")+(t.modositott?" · módosítva":"");
  return `<button class="ev${t.datum===td?" today":""}${t.datum<td?" past":""}${/premier|bemutat/i.test(t.megjegyzes||"")?" prem":""}" data-ms="${i}"><div class="dt"><i>${MS_RN[x.getDay()]}</i><b>${x.getDate()}</b></div><div class="tx"><b>${esc(t.cim||"(cím nélkül)")}</b>${sub?`<span>${esc(sub)}</span>`:""}</div><div class="tm">${esc(t.kezdes||"–")}</div></button>`}).join("");
 B.innerHTML=`<div class="mh"><b>${ho[0].toUpperCase()+ho.slice(1)}</b><span>${a.allapot==="elozetes"?"előzetes":"végleges"} műsor</span><span class="mnav"><button class="rb" data-mh="${hs[hi-1]||""}" ${hi>0?"":"disabled"} aria-label="Előző hónap">${SVG("i-back")}</button><button class="rb" data-mh="${hs[hi+1]||""}" ${hi<hs.length-1?"":"disabled"} aria-label="Következő hónap">${SVG("i-chev")}</button></span></div>
  <div class="seg2">${szs.map(s=>`<button class="${s===msSz?"on":""}" data-msz="${esc(s)}">${esc(MS_ROV[s]||s)}</button>`).join("")}</div>
  ${evs||`<p class="hint">Ebben a hónapban itt nincs előadás.</p>`}
  <p class="msft">Frissítve: ${esc(isNaN(fr)?"":fr.toLocaleString("hu-HU",{dateStyle:"medium",timeStyle:"short"}))}${a.pdf?` · <a href="${esc(a.pdf)}" target="_blank" rel="noopener">PDF</a>`:""} · <button data-msf>Naptár-feliratkozás</button><br>${msSz==="Székhelyen kívül"?"Koppints egy tájra, és felkerül a Tájak közé.":"Koppints egy előadásra, és a naptáradba kerül."}</p>`;
}
function msFeedSheet(){sheet({title:"Naptár-feliratkozás",left:"",right:"Kész",body:`<div class="msfs">${(msFeedOpen=true,msFeed())}</div>`,onClose:()=>{msFeedOpen=false}})}
$("shx").addEventListener("click",e=>{const b=e.target.closest("[data-mfs]");if(!b)return;const s=b.dataset.mfs;msFeedSel.has(s)?msFeedSel.delete(s):msFeedSel.add(s);const f=$("shx").querySelector(".msfs");if(f)f.innerHTML=msFeed()});
$("msb").addEventListener("click",e=>{
 const b=e.target.closest("[data-mh],[data-msz],[data-ms],[data-msf],[data-mfs]");if(!b)return;
 if(b.dataset.msf!==undefined){msFeedSheet();return}
 if(b.dataset.mfs){const s=b.dataset.mfs;msFeedSel.has(s)?msFeedSel.delete(s):msFeedSel.add(s);renderMusor();return}
 if(b.dataset.mh!==undefined){if(b.dataset.mh){msH=b.dataset.mh;renderMusor()}}
 else if(b.dataset.msz){msSz=b.dataset.msz;renderMusor()}
 else{const t=(MU.szinpadok[msSz]||[])[+b.dataset.ms];if(!t)return;
  if(msSz==="Székhelyen kívül"){const ex=S.shows.find(o=>o.d===t.datum&&o.n===t.cim);if(ex){toast("Ez már a tájaid között van");return}
   showSheet(null,{n:t.cim||"",v:t.megjegyzes||"",d:t.datum,cal:()=>msNaptar(t,msSz)})}
  else msNaptar(t,msSz)}
});
async function msNaptar(t,sz){
 const hely=msHely(t,sz),kezd=t.kezdes||"19:00";
 if(!await ask(`Hozzáadod a naptárhoz?\n\n${t.cim||"Előadás"}\n${msDatum(t.datum)} ${kezd} · ${hely}\n\nA befejezést 3 órával későbbre tesszük, ezt a naptárban átírhatod.`,"Hozzáadás",false))return;
 calAdd({cim:t.cim||"Előadás",datum:t.datum,kezd,hely,leiras:[t.alcim,t.megjegyzes].filter(Boolean).join(" · ")});
}
/* naptárba: Androidon a Google Naptár (ott a saját alapértelmezett emlékeztető marad), máshol .ics fájl emlékeztetőkkel;
   helyi idő, kezdés nélkül egész napos, alapból 3 órás hossz; e.alarms: percek a kezdéshez képest (negatív = előtte) */
function calAdd(e){
 const p=n=>String(n).padStart(2,"0"),dt=d=>d.getFullYear()+p(d.getMonth()+1)+p(d.getDate()),f=d=>dt(d)+"T"+p(d.getHours())+p(d.getMinutes())+"00";
 const st=new Date(e.datum+"T"+(e.kezd||"00:00")+":00"),en=e.kezd?new Date(st.getTime()+3*36e5):new Date(st.getFullYear(),st.getMonth(),st.getDate()+1);
 if(/Android/i.test(navigator.userAgent)){
  window.open("https://calendar.google.com/calendar/render?"+new URLSearchParams({action:"TEMPLATE",text:e.cim,dates:e.kezd?f(st)+"/"+f(en):dt(st)+"/"+dt(en),ctz:"Europe/Budapest",location:e.hely||"",details:e.leiras||""}),"_blank");return;
 }
 const x=s=>String(s||"").replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/([,;])/g,"\\$1");
 const al=(e.alarms||[]).map(m=>["BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+x(e.cim),"TRIGGER:"+(m<0?"-":"")+"PT"+Math.abs(m)+"M","END:VALARM"].join("\r\n"));
 const ics=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Pocket Theatre//HU","BEGIN:VEVENT","UID:"+uid()+"@pocket-theatre","DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z",
  e.kezd?"DTSTART:"+f(st):"DTSTART;VALUE=DATE:"+dt(st),e.kezd?"DTEND:"+f(en):"DTEND;VALUE=DATE:"+dt(en),"SUMMARY:"+x(e.cim),"LOCATION:"+x(e.hely),"DESCRIPTION:"+x(e.leiras),...al,"END:VEVENT","END:VCALENDAR"].join("\r\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([ics],{type:"text/calendar"}));a.download=(e.cim.replace(/[^\p{L}\p{N} ]+/gu,"").trim()||"eloadas")+".ics";
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
/* a Színpad menühöz: mai előadások és a mentett nevek összevetése (kis-nagybetű, ékezet, írásjel nélkül; a mentett név tartalmazhatja a címet) */
const msNorm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const msEgyezik=(nev,cim)=>{const c=msNorm(cim);return !!c&&(" "+msNorm(nev)+" ").includes(" "+c+" ")};
function msMai(){if(!MU)return [];const td=today(),o=[];Object.keys(MU.szinpadok).forEach(sz=>MU.szinpadok[sz].forEach(t=>{if(t.datum===td&&t.cim)o.push(Object.assign({sz},t))}));return o}

/* ---- színpad: előadásonként mi mire van dugva ---- */
const RO=new Set();
const SH_ICON='<svg class="i" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"/></svg>';
function renderRig(){
 setTimeout(()=>safe(renderRig2),0);
 /* a mai előadással egyező mentett előadás kerül legfelülre, kiemelve */
 const mai=msMai(),L=S.rigs.map(r=>({r,h:mai.find(t=>msEgyezik(r.n,t.cim))}));
 $("rigl").innerHTML=L.filter(x=>x.h).concat(L.filter(x=>!x.h)).map(({r,h})=>`<details class="fg${h?" msrig":""}" data-rg="${r.id}" ${RO.has(String(r.id))?"open":""}><summary>${CHEV}<b>${esc(r.n)}</b>${h?`<span class="tp msma">MA ${esc(h.kezdes?h.kezdes+" · ":"")}${esc(h.sz)}</span>`:""}<span class="tp">${r.items.length} tétel</span><span class="gr"></span><button class="btn sm" data-rsh="${r.id}" aria-label="Megosztás" title="Megosztás">${SH_ICON}</button><button class="btn sm" data-rr="${r.id}">✎</button><button class="btn sm dg" data-rx="${r.id}">✕</button></summary>
  <div class="fgb">${r.items.map((it,i)=>`<div class="rg"><span class="n">${i+1}</span><div class="tt" data-re="${it.id}" data-of="${r.id}"><b>${esc(it.n)}</b> <span class="meta" style="margin:0">–</span> ${esc(it.w)}</div><button class="x2" data-rd="${it.id}" data-of="${r.id}">✕</button></div>`).join("")||'<p class="meta">Még nincs tétel ebben az előadásban.</p>'}
  <div class="row" style="margin-top:10px"><input data-rn="${r.id}" placeholder="Eszköz, pl. Fresnel 650 [Szín]"><input data-rw="${r.id}" placeholder="Hova van dugva, pl. Channel 88"><button class="btn pr a" data-ra="${r.id}">Hozzáad</button></div></div></details>`).join("")||'<div class="card"><p class="meta" style="text-align:center">Még nincs mentett előadás.</p></div>';
}
const fr=id=>S.rigs.find(r=>String(r.id)===String(id));
$("ga").onclick=()=>{const n=$("gn2").value.trim();if(!n){toast("Adj nevet");return}const r={id:uid(),n,items:[]};S.rigs.push(r);RO.add(String(r.id));save();$("gn2").value="";renderRig()};
$("rigl").addEventListener("toggle",e=>{const d=e.target;if(d.dataset&&d.dataset.rg){d.open?RO.add(d.dataset.rg):RO.delete(d.dataset.rg)}},true);
$("rigl").addEventListener("click",async e=>{
 const t=e.target.closest("[data-rr],[data-rx],[data-ra],[data-re],[data-rd],[data-rsh]");if(!t)return;
 const d=t.dataset;
 if(d.rsh){e.preventDefault();rigShare(fr(d.rsh));return}
 if(d.rr){e.preventDefault();const r=fr(d.rr),n=await askText("Előadás új neve:",r.n);if(n&&n.trim()){r.n=n.trim();save();renderRig()}}
 else if(d.rx){e.preventDefault();if(await ask("Törlöd ezt az előadást a tételeivel?")){S.rigs=S.rigs.filter(r=>String(r.id)!==d.rx);save();renderRig()}}
 else if(d.ra){const a=document.querySelector(`[data-rn="${d.ra}"]`),b=document.querySelector(`[data-rw="${d.ra}"]`),n=a.value.trim();if(!n){toast("Add meg az eszközt");return}
  fr(d.ra).items.push({id:uid(),n,w:b.value.trim()});save();renderRig();document.querySelector(`[data-rn="${d.ra}"]`).focus()}
 else if(d.rd){const r=fr(d.of);r.items=r.items.filter(i=>String(i.id)!==d.rd);save();renderRig()}
 else if(d.re){const r=fr(d.of),it=r.items.find(i=>String(i.id)===d.re),n=await askText("Eszköz:",it.n);if(n===null)return;const w=await askText("Hova van dugva:",it.w);if(w===null)return;it.n=n.trim()||it.n;it.w=w.trim();save();renderRig()}
});
$("rigl").addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.target.dataset.rn||e.target.dataset.rw)){const id=e.target.dataset.rn||e.target.dataset.rw;document.querySelector(`[data-ra="${id}"]`).click()}});
safe(renderRig);

/* ---- színpad-megosztás: szerver nélkül, az előadás tömörítve egy linkben vagy QR-kódban utazik; a fogadó a Színpad fejlécében olvassa be ---- */
const QR_LIB="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js",SCAN_LIB="https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js";
function libLoad(src){
 libLoad.c=libLoad.c||{};
 return libLoad.c[src]=libLoad.c[src]||new Promise((res,rej)=>{const s=document.createElement("script");s.src=src;s.onload=res;s.onerror=()=>{delete libLoad.c[src];rej(new Error("offline"))};document.head.appendChild(s)});
}
const b64u=b=>{let s="";for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
const unb64u=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
async function rigPack(r){
 const j=JSON.stringify({v:1,n:r.n,i:r.items.map(x=>[x.n,x.w||""])});
 return b64u(new Uint8Array(await new Response(new Blob([j]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()));
}
async function rigUnpack(code){
 const d=JSON.parse(await new Response(new Blob([unb64u(code)]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text());
 const ok=d&&d.v===1&&typeof d.n==="string"&&d.n.length<=120&&Array.isArray(d.i)&&d.i.length<=1000&&d.i.every(x=>Array.isArray(x)&&x.length===2&&x.every(s=>typeof s==="string"&&s.length<=300));
 if(!ok)throw new Error("rossz adat");
 return {n:d.n.trim()||"Megosztott előadás",items:d.i};
}
const rigLink=code=>location.href.split("#")[0]+"#rig="+code;
const rigCode=t=>{const m=String(t||"").match(/#rig=([A-Za-z0-9_-]+)/);return m?m[1]:null};
/* Gépállás-megosztás: ugyanaz a formátum, #gep= előtaggal, fotók nélkül */
const gepLink=code=>location.href.split("#")[0]+"#gep="+code;
const gepCode=t=>{const m=String(t||"").match(/#gep=([A-Za-z0-9_-]+)/);return m?m[1]:null};
function gepUniqueName(n){if(!S.gep.some(g=>g.n===n))return n;let i=2;while(S.gep.some(g=>g.n===`${n} (${i})`))i++;return `${n} (${i})`}
async function gepReceive(code){
 let d;try{d=await rigUnpack(code)}catch(e){toast("Ez nem érvényes Pocket Theatre megosztás");return}
 if(!await ask(`Hozzáadod a Gépálláshoz?\n\n${d.n} (${d.items.length} lámpa, fotók nélkül)`,"Hozzáadás",false))return;
 const n=gepUniqueName(d.n),g={id:uid(),n,items:d.items.map(([a,b])=>({id:uid(),n:a,w:b,imgs:[]}))};
 S.gep.push(g);save();renderGep();go("v-gep");
 toast(n===d.n?"Hozzáadva":`Hozzáadva „${n}” néven`);
}
/* ha már van ilyen nevű előadás, a megosztott egy (2), (3)… végződést kap, így semmi nem íródik felül */
function rigUniqueName(n){if(!S.rigs.some(r=>r.n===n))return n;let i=2;while(S.rigs.some(r=>r.n===`${n} (${i})`))i++;return `${n} (${i})`}
async function rigReceive(code){
 let d;try{d=await rigUnpack(code)}catch(e){toast("Ez nem érvényes Pocket Theatre megosztás");return}
 if(!await ask(`Hozzáadod a Színpadhoz?\n\n${d.n} (${d.items.length} tétel)`,"Hozzáadás",false))return;
 const n=rigUniqueName(d.n),r={id:uid(),n,items:d.items.map(([a,b])=>({id:uid(),n:a,w:b}))};
 S.rigs.push(r);RO.add(String(r.id));save();go("v-rig");
 toast(n===d.n?"Hozzáadva":`Hozzáadva „${n}” néven`);
}
let shrLink="",shrName="",shrKind="rig";
async function gepShare(g){return rigShare(g,"gep")}
async function rigShare(r,kind){
 shrKind=kind||"rig";shrName=r.n;const code=await rigPack(r);shrLink=shrKind==="gep"?gepLink(code):rigLink(code);
 $("shrnote").hidden=shrKind!=="gep";
 $("shrt").textContent=r.n;$("shrq").innerHTML='<p class="meta" style="margin:20px 0">QR-kód betöltése…</p>';$("shr").classList.add("on");
 /* egy QR-kódba kb. 2,3 ezer karakter fér kényelmesen beolvasható sűrűséggel; a nagyobbat linkként kell küldeni */
 if(shrLink.length>2300){$("shrq").innerHTML='<p class="meta" style="margin:20px 0;color:#6b7280">Ez az előadás túl nagy a QR-kódhoz, küldd linkként.</p>';return}
 try{await libLoad(QR_LIB);const q=qrcode(0,"L");q.addData(shrLink);q.make();$("shrq").innerHTML=q.createSvgTag({cellSize:4,margin:4,scalable:true})}
 catch(e){$("shrq").innerHTML='<p class="meta" style="margin:20px 0;color:#6b7280">A QR-kódhoz egyszer internet kell, linkként viszont most is elküldheted.</p>'}
}
const shrClose=()=>$("shr").classList.remove("on");
$("shrx").onclick=shrClose;
$("shr").onclick=e=>{if(e.target===$("shr"))shrClose()};
/* a link a szövegben megy (külön url nélkül), így az iOS „Másolás” is a linket teszi a vágólapra */
$("shrs").onclick=async()=>{
 if(navigator.share){try{await navigator.share({title:"Pocket Theatre – "+shrName,text:shrName+(shrKind==="gep"?" (Gépállás-mentés a Pocket Theatre-ből)":" (Színpad-mentés a Pocket Theatre-ből)")+"\n"+shrLink})}catch(e){if(e.name!=="AbortError"){copy(shrLink);toast("Link másolva")}}}
 else{copy(shrLink);toast("Link másolva, illeszd be az üzenetbe")}
};
/* beolvasás a kamerával (az iPhone böngészője magától nem ismeri fel a QR-kódot, ezért kell hozzá a jsQR) */
let scStream=null,scRun=false,scKind="rig";
/* a beolvasott kód a megfelelő oldalra kerül; ha rossz helyen olvassák be, szól */
function shareGot(t){const rc=rigCode(t),gc=gepCode(t);
 if(scKind==="gep"){if(gc){gepReceive(gc);return true}if(rc){toast("Ez Színpad-megosztás: a Színpad oldalon olvasd be.");return true}}
 else{if(rc){rigReceive(rc);return true}if(gc){toast("Ez Gépállás-megosztás: a Gépállás oldalon olvasd be.");return true}}
 return false}
async function scanOpen(kind){scKind=kind==="gep"?"gep":"rig";
 $("scn").classList.add("on");$("scnm").textContent="Kamera indítása…";
 try{
  await libLoad(SCAN_LIB);
  scStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"},audio:false});
  const v=$("scnv");v.srcObject=scStream;await v.play();
  $("scnm").textContent="Irányítsd a kamerát a másik telefon QR-kódjára.";scRun=true;scanLoop();
 }catch(e){$("scnm").textContent=e.message==="offline"?"Az első beolvasáshoz internet kell.":"Nem sikerült elindítani a kamerát. Engedélyezd a kamerát az appnak, vagy illeszd be a kapott linket."}
}
function scanClose(){scRun=false;if(scStream)scStream.getTracks().forEach(t=>t.stop());scStream=null;$("scnv").srcObject=null;$("scn").classList.remove("on")}
function scanLoop(){
 if(!scRun)return;
 const v=$("scnv");
 if(v.readyState>=2&&v.videoWidth){
  const c=scanLoop.c||(scanLoop.c=document.createElement("canvas")),w=c.width=Math.min(640,v.videoWidth),h=c.height=Math.round(v.videoHeight*w/v.videoWidth),x=c.getContext("2d",{willReadFrequently:true});
  x.drawImage(v,0,0,w,h);
  const q=jsQR(x.getImageData(0,0,w,h).data,w,h,{inversionAttempts:"dontInvert"});
  if(q){if(rigCode(q.data)||gepCode(q.data)){scanClose();shareGot(q.data);return}$("scnm").textContent="Ez nem Pocket Theatre QR-kód."}
 }
 setTimeout(()=>requestAnimationFrame(scanLoop),120);
}
$("scan").onclick=()=>scanOpen("rig");ACTF.scan=()=>scanOpen("rig");ACTF.gepScan=()=>scanOpen("gep");
$("scnx").onclick=scanClose;
$("scnp").onclick=async()=>{scanClose();const t=await askText("Illeszd be a kapott linket:","");if(t===null)return;if(!shareGot(t))toast("Ebben nincs Pocket Theatre megosztás")};
/* megosztott link megnyitása: iPhone-on a link a böngészőben nyílik, nem a kezdőképernyős appban, és a kettő külön tárol */
/* betöltéskor és akkor is, ha a link a már nyitott appban nyílik meg (ilyenkor csak a link vége változik) */
function rigFromHash(){
 const gc=gepCode(location.hash);if(gc){history.replaceState(history.state,"",location.pathname+location.search);gepReceive(gc);return}
 const code=rigCode(location.hash);if(!code)return;
 history.replaceState(history.state,"",location.pathname+location.search);
 const iOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),app=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
 if(iOS&&!app){
  ask("Ez a megosztott előadás a böngészőben nyílt meg, nem az appban, és iPhone-on a kettő külön tárolja az adatokat.\n\nHa az appba szeretnéd, másold ki a linket, és az appban a Színpad fejlécében a beolvasás ikon → „Link beillesztése”.","Link másolása",false)
   .then(ok=>{if(ok){copy(rigLink(code));toast("Link másolva")}else rigReceive(code)});
  return;
 }
 rigReceive(code);
}
safe(rigFromHash);
window.addEventListener("hashchange",rigFromHash);
musorLoad();
/* az app csak induláskor töltötte le a műsort, így a háttérben nyitva hagyva napokig a régi lista maradhatott:
   visszaváltáskor újra letölti, ha az utolsó próbálkozás óta több mint egy óra telt el */
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&Date.now()-msAt>36e5)musorLoad()});

/* ---- gépállás: előadás > lámpák (hova néz, képek) ---- */
const GO=new Set();let gTarget=null;
const gp=id=>S.gep.find(g=>String(g.id)===String(id));
function renderGep(){
 setTimeout(()=>safe(renderGep2),0);
 $("gepl").innerHTML=S.gep.map(g=>`<details class="fg" data-gp="${g.id}" ${GO.has(String(g.id))?"open":""}><summary>${CHEV}<b>${esc(g.n)}</b><span class="tp">${g.items.length} lámpa</span><span class="gr"></span><button class="btn sm" data-gr="${g.id}">✎</button><button class="btn sm dg" data-gx="${g.id}">✕</button></summary>
 <div class="fgb">${g.items.map((it,i)=>`<div class="rg" style="align-items:flex-start"><span class="n">${i+1}</span><div class="tt" data-ge="${it.id}" data-of="${g.id}"><b>${esc(it.n)}</b>${it.w?`<div class="meta" style="margin:2px 0 0">Hova néz: ${esc(it.w)}</div>`:""}${(it.imgs||[]).length?`<div class="ims">${it.imgs.map((k,j)=>`<img class="ni" data-gk="${esc(k)}" data-it="${it.id}" data-of="${g.id}" data-j="${j}" alt="Kép">`).join("")}</div>`:""}</div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><button class="btn sm" data-gi="${it.id}" data-of="${g.id}">＋ Kép</button><button class="x2" data-gd="${it.id}" data-of="${g.id}">✕</button></div></div>`).join("")||'<p class="meta">Még nincs lámpa ebben az előadásban.</p>'}
 <div class="row" style="margin-top:10px"><input data-gn="${g.id}" placeholder="Lámpa, pl. Fresnel 650 [Szín]"><input data-gw="${g.id}" placeholder="Hova néz, pl. DSL, 3 m mélyen"><button class="btn pr a" data-ga="${g.id}">Hozzáad</button></div></div></details>`).join("")||'<div class="card"><p class="meta" style="text-align:center">Még nincs mentett előadás.</p></div>';
 imgLazy("#gepl img[data-gk]");
}
$("gpa").onclick=()=>{const n=$("gp2").value.trim();if(!n){toast("Adj nevet");return}const g={id:uid(),n,items:[]};S.gep.push(g);GO.add(String(g.id));save();$("gp2").value="";renderGep()};
$("gepl").addEventListener("toggle",e=>{const d=e.target;if(d.dataset&&d.dataset.gp){d.open?GO.add(d.dataset.gp):GO.delete(d.dataset.gp)}},true);
$("gepl").addEventListener("click",async e=>{
 const im=e.target.closest(".ni");
 if(im){const g=gp(im.dataset.of),it=g.items.find(x=>String(x.id)===im.dataset.it);openLb(it.imgs,+im.dataset.j);return}
 const t=e.target.closest("[data-gr],[data-gx],[data-ga],[data-ge],[data-gd],[data-gi]");if(!t)return;
 const d=t.dataset;
 if(d.gr){e.preventDefault();const g=gp(d.gr),n=await askText("Előadás új neve:",g.n);if(n&&n.trim()){g.n=n.trim();save();renderGep()}}
 else if(d.gx){e.preventDefault();if(await ask("Biztosan törlöd ezt az előadást a lámpáival és képeivel együtt?","Törlés")){const g=gp(d.gx);g.items.forEach(it=>(it.imgs||[]).forEach(k=>imgDel(k).catch(()=>{})));S.gep=S.gep.filter(x=>x!==g);save();renderGep()}}
 else if(d.ga){const a=document.querySelector(`[data-gn="${d.ga}"]`),b=document.querySelector(`[data-gw="${d.ga}"]`),n=a.value.trim();if(!n){toast("Add meg a lámpát");return}gp(d.ga).items.push({id:uid(),n,w:b.value.trim(),imgs:[]});save();renderGep();document.querySelector(`[data-gn="${d.ga}"]`).focus()}
 else if(d.gd){const g=gp(d.of),it=g.items.find(x=>String(x.id)===d.gd);if(!await ask("Biztosan törlöd ezt a lámpát?","Törlés"))return;(it.imgs||[]).forEach(k=>imgDel(k).catch(()=>{}));g.items=g.items.filter(x=>x!==it);save();renderGep()}
 else if(d.gi){gTarget={g:d.of,it:d.gi};$("gf").click()}
 else if(d.ge){const g=gp(d.of),it=g.items.find(x=>String(x.id)===d.ge),n=await askText("Lámpa:",it.n);if(n===null)return;const w=await askText("Hova néz:",it.w||"");if(w===null)return;it.n=n.trim()||it.n;it.w=w.trim();save();renderGep()}
});
$("gepl").addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.target.dataset.gn||e.target.dataset.gw)){const id=e.target.dataset.gn||e.target.dataset.gw;document.querySelector(`[data-ga="${id}"]`).click()}});
$("gf").onchange=async()=>{
 const fl=[...$("gf").files];$("gf").value="";if(!gTarget||!fl.length)return;
 const g=gp(gTarget.g),it=g&&g.items.find(x=>String(x.id)===gTarget.it);if(!it)return;
 let bad=0;it.imgs=it.imgs||[];
 for(const f of fl){try{const k=it.id+"-"+uid();await imgPut(k,await shrink(f));it.imgs.push(k)}catch(e){bad++}}
 save();GO.add(String(g.id));renderGep();if(bad)toast(bad+" képet nem sikerült menteni");
};
safe(renderGep);

/* ---- jegyzetek (több képpel, lapozható nézegetővel) ---- */
const COL=["#00a597","#3b82f6","#8b5cf6","#f59e0b","#ef4444","#6b7280"];let nc=COL[0],pend=[];
$("sws").innerHTML=COL.map(c=>`<i data-c="${c}" style="background:${c}"></i>`).join("");
const markC=()=>document.querySelectorAll("#sws i").forEach(i=>i.classList.toggle("on",i.dataset.c===nc));
$("sws").onclick=e=>{const i=e.target.closest("i");if(i){nc=i.dataset.c;markC()}};markC();
$("ni").onchange=()=>$("rw2").style.display=$("ni").checked?"":"none";
function renderPend(){const P=document.querySelector("#shx .npv");if(P)P.innerHTML=pend.map((p,i)=>`<div class="p"><img src="${p}" alt=""><button data-pp2="${i}" type="button" aria-label="Kép eltávolítása">${SVG("i-x")}</button></div>`).join("");$("npw").innerHTML=pend.map((p,i)=>`<div class="p"><img src="${p}" alt=""><button data-pp="${i}" type="button">✕</button></div>`).join("")}
$("npw").addEventListener("click",e=>{const b=e.target.closest("[data-pp]");if(b){pend.splice(+b.dataset.pp,1);renderPend()}});
$("nsc").onclick=()=>$("nf").click();
$("nf").onchange=async()=>{
 const fl=[...$("nf").files];$("nf").value="";
 let bad=0;
 for(const f of fl){try{pend.push(await shrink(f))}catch(e){bad++}}
 renderPend();
 if(bad)toast(bad+" képet nem sikerült megnyitni");
};
$("nsv").onclick=async()=>{
 const t=$("nx").value.trim();
 if(!t&&!pend.length){toast("Írj jegyzetet, vagy tölts fel képet");return}
 const imp=$("ni").checked,id=uid(),keys=pend.map((_,i)=>id+"-"+i);
 try{await Promise.all(pend.map((p,i)=>imgPut(keys[i],p)))}catch(e){toast("Nincs elég hely a képek mentéséhez");return}
 S.notes.unshift({id,t:t||"Kép",c:nc,i:imp,r:imp?$("nr").value:"",d:false,f:false,imgs:keys});save();
 if(imp&&$("nr").value&&window.Notification&&Notification.permission==="default")Notification.requestPermission();
 $("nx").value="";$("nr").value="";$("ni").checked=false;$("rw2").style.display="none";pend=[];renderPend();renderNotes();
};
function renderNotes(){
 safe(renderNotes2);
 $("notes").innerHTML=S.notes.map(n=>{const im=n.imgs||[];
  return `<div class="nt${n.d?" d":""}" style="border-color:${n.c};background:${n.c}1a"><div class="h"><input type="checkbox" data-nd="${n.id}" ${n.d?"checked":""}><div class="nb">${n.i?BELL+" ":""}<span class="tx">${esc(n.t)}</span>${n.r?`<div class="meta" style="margin:2px 0 0">${esc(n.r.replace("T"," "))}</div>`:""}${im.length?`<div class="ims">${im.map((k,i)=>`<img class="ni" data-k="${esc(k)}" data-n="${n.id}" data-i="${i}" alt="Csatolt kép">`).join("")}</div>`:""}</div><button class="x2" data-nx="${n.id}">✕</button></div></div>`}).join("")||'<p class="meta" style="text-align:center">Még nincs jegyzet.</p>';
 imgLazy("#notes img[data-k]");
}
$("notes").addEventListener("change",e=>{const c=e.target;if(!c.dataset.nd)return;
 S.notes.find(n=>String(n.id)===c.dataset.nd).d=c.checked;save();
 const b=c.closest(".nt");b.classList.toggle("d",c.checked);b.classList.remove("pop");void b.offsetWidth;b.classList.add("pop")});
$("notes").addEventListener("click",e=>{
 const x=e.target.closest("[data-nx]"),b=e.target.closest(".ni");
 if(x){const n=S.notes.find(o=>String(o.id)===x.dataset.nx);(n.imgs||[]).forEach(k=>imgDel(k).catch(()=>{}));S.notes=S.notes.filter(o=>o!==n);save();renderNotes()}
 else if(b){const n=S.notes.find(o=>String(o.id)===b.dataset.n);openLb(n.imgs,+b.dataset.i)}
});
/* nézegető */
let lbL=[],lbI=0;
async function openLb(keys,i){
 let all=[];try{all=await Promise.all(keys.map(imgGet))}catch(e){}
 lbL=all.filter(Boolean);
 if(!lbL.length){toast("A kép nem található");return}
 /* ha egy kép hiányzik a tárból, a megnyitott kép sorszáma ettől ne csússzon el */
 lbI=Math.min(all.slice(0,i).filter(Boolean).length,lbL.length-1);showLb();$("lb").classList.add("on");
}
function showLb(){
 $("lbi").src=lbL[lbI];$("lbc").textContent=(lbI+1)+" / "+lbL.length;
 $("lbp").style.display=$("lbn").style.display=lbL.length>1?"":"none";
}
const stepLb=d=>{if(lbL.length<2)return;lbI=(lbI+d+lbL.length)%lbL.length;showLb()};
const closeLb=()=>{$("lb").classList.remove("on");$("lbi").removeAttribute("src")};
$("lbp").onclick=e=>{e.stopPropagation();stepLb(-1)};
$("lbn").onclick=e=>{e.stopPropagation();stepLb(1)};
$("lbx").onclick=e=>{e.stopPropagation();closeLb()};
$("lb").onclick=e=>{if(e.target===$("lb"))closeLb()};
let tx0=null;
$("lb").addEventListener("touchstart",e=>{tx0=e.touches[0].clientX},{passive:true});
$("lb").addEventListener("touchend",e=>{if(tx0===null)return;const dx=e.changedTouches[0].clientX-tx0;tx0=null;if(Math.abs(dx)>40)stepLb(dx<0?1:-1)});
document.addEventListener("keydown",e=>{if(!$("lb").classList.contains("on"))return;if(e.key==="Escape")closeLb();if(e.key==="ArrowLeft")stepLb(-1);if(e.key==="ArrowRight")stepLb(1)});
safe(renderNotes);

/* ---- értesítések (jegyzet + táj), amíg az oldal nyitva van ---- */
/* telefonon a new Notification hibát dob, ott csak a service workeren át lehet értesíteni */
/* ha az adott fajtára be van kapcsolva a push, a rendszerértesítést a push szerver küldi, itt csak a felirat marad */
function notify(msg,k){
 toast(msg);
 if(!window.Notification||Notification.permission!=="granted"||(PU[k]&&PU.sub))return;
 const opt={body:msg,icon:"icon.png"},direct=()=>{try{new Notification("Pocket Theatre",opt)}catch(e){}};
 if(!navigator.serviceWorker){direct();return}
 navigator.serviceWorker.getRegistration().then(r=>r?r.showNotification("Pocket Theatre",opt):direct()).catch(direct);
}
function checkReminders(){
 let ch=false;const now=Date.now();
 S.notes.forEach(n=>{if(n.i&&!n.d&&!n.f&&n.r&&Date.parse(n.r)<=now){n.f=true;ch=true;notify(noteMsg(n),"n")}});
 S.shows.forEach(s=>{
  if(!s.d)return;
  const [e1,e2,d0,end]=tajIdo(s);
  if(!s.f1&&now>=e1&&now<d0){s.f1=true;ch=true;notify(tajMsg(s,false),"t")}
  if(!s.f2&&now>=e2&&now<end){s.f2=true;ch=true;notify(tajMsg(s,true),"t")}
 });
 if(ch)save();
}
/* az értesítések szövege és ideje: a helyi figyelő és a push ugyanezt használja */
const noteMsg=n=>"Emlékeztető: "+n.t.slice(0,60);
const tajMsg=(s,ma)=>(ma?"Ma":"Holnap")+" táj: "+s.n+(s.v?" ("+s.v+")":"")+"."+(s.t?" Indulás: "+s.t+".":"");
/* [előző nap 18:00, aznap 7:00, a nap eleje, a nap vége] */
function tajIdo(s){
 const d0=new Date(s.d+"T00:00"),e1=new Date(d0),e2=new Date(d0);
 e1.setDate(e1.getDate()-1);e1.setHours(18,0,0,0);e2.setHours(7,0,0,0);
 return [e1.getTime(),e2.getTime(),d0.getTime(),d0.getTime()+864e5];
}
setInterval(checkReminders,30000);setTimeout(checkReminders,1500);

/* ---- patch sheet: színpadok > fájlok ---- */
function parseXml(txt){
 const doc=new DOMParser().parseFromString(txt,"text/xml");
 if(doc.querySelector("parsererror"))throw new Error("Hibás XML");
 const out=[],low=n=>n.localName.toLowerCase();
 doc.querySelectorAll("*").forEach(n=>{
  if(low(n)!=="fixture")return;
  const a=k=>n.getAttribute(k)||"";
  let ly="",p=n.parentNode;while(p&&p.nodeType===1){if(low(p)==="layer"){ly=p.getAttribute("name")||"";break}p=p.parentNode}
  let ty="",pt="";
  n.querySelectorAll("*").forEach(c=>{const l=low(c);if(!ty&&l==="fixturetype")ty=c.getAttribute("name")||"";if(!pt&&l==="patch")pt=(c.textContent||"").trim()});
  out.push({l:ly,id:a("fixture_id")||a("id")||(a("channel_id")||a("channel")?"":a("index")),ch:a("channel_id")||a("channel"),n:a("name"),t:ty,p:pt});
 });
 return out;
}
const absA=p=>{p=String(p||"");if(/^\d+$/.test(p)&&+p>0)return +p;const m=/^(\d+)\.(\d+)$/.exec(p);return m?(+m[1]-1)*512+ +m[2]:null};
const fmtA=a=>`${Math.floor((a-1)/512)+1}.${String((a-1)%512+1).padStart(3,"0")}`;
const fmtP=p=>{const a=absA(p);return a?fmtA(a):(p||"–")};
/* típusonként EGY csatornaszám: az azonos universe-ben lévő, azonos típusú szomszédos gépek leggyakoribb címkülönbsége, ennek híján a típus nevéből;
   a kézzel beállított érték (S.chOv) mindig erősebb */
function typeCh(fx){
 const g={},R={},uv=a=>Math.floor((a-1)/512);
 fx.forEach(x=>{const a=absA(x.p);if(a!=null)(g[x.t||"?"]=g[x.t||"?"]||[]).push(a)});
 Object.keys(g).forEach(k=>{
  const V=g[k].sort((p,q)=>p-q),cnt={};
  for(let i=0;i<V.length-1;i++){const d=V[i+1]-V[i];if(d>0&&d<=512&&uv(V[i])===uv(V[i+1]))cnt[d]=(cnt[d]||0)+1}
  let mode=0,best=0;Object.keys(cnt).forEach(d=>{if(cnt[d]>best||(cnt[d]===best&&+d<mode)){best=cnt[d];mode=+d}});
  if(mode)R[k]=mode;
 });
 /* ha nincs szomszéd, amiből kiszámolható (pl. egyetlen ilyen gép van), a típus nevében lévő csatornaszám számít: „… 4 channel”, „10 ch”, „2ch” */
 new Set(fx.map(x=>x.t||"?")).forEach(k=>{if(R[k])return;const m=/(\d+)\s*(?:channels?|chan|ch|csat\w*)\b/i.exec(k);if(m&&+m[1]>=1&&+m[1]<=512)R[k]=+m[1]});
 return R;
}
const chOf=(R,t)=>S.chOv[t]||R[t]||0;
const PO=new Set();
const curT=()=>S.theatres.find(t=>String(t.id)===$("xt").value);
function renderStageSel(){
 const v=$("xt").value,w=$("xs").value;
 $("xt").innerHTML=S.theatres.map(t=>`<option value="${t.id}">${esc(t.n)}</option>`).join("")||'<option value="">(automatikus: Saját)</option>';
 if(v&&S.theatres.some(t=>String(t.id)===v))$("xt").value=v;
 const t=curT(),L=t?t.stages:[];
 $("xs").innerHTML=L.map(s=>`<option value="${s.id}">${esc(s.n)}</option>`).join("")||'<option value="">(automatikus: Általános)</option>';
 if(w&&L.some(s=>String(s.id)===w))$("xs").value=w;
}
function renderPatch(){
 renderStageSel();
 safe(renderPatch2);
 const q=$("pq").value.trim().toLowerCase();
 /* újrarajzolás után a táblázat maradjon ott, ahol szerkesztettél */
 const tws=[...document.querySelectorAll("#px .tw")].map(w=>[w.closest("details").dataset.f,w.scrollTop,w.scrollLeft]);
 if(!S.theatres.length){$("px").innerHTML='<p class="meta" style="text-align:center;padding:20px">Hozz létre egy színházat, vagy tölts fel XML fájlokat.</p>';return}
 let html="";
 S.theatres.forEach(th=>{
 let sh="";
 th.stages.forEach(st=>{
  let inner="";
  st.files.forEach(f=>{
   const R=typeCh(f.fx);
   /* ha a keresésben van pont, DMX címre keres: a táblázatban látható cím elejére illeszt (10. = 10-es univerzum, 10.1 = 10.1xx, 10.116 = pontosan ez) */
   const L=f.fx.map((x,i)=>Object.assign({},x,{_i:i})).filter(x=>!q||(q.includes(".")?fmtP(x.p).startsWith(q):[x.n,x.t,x.l,x.id,x.ch,x.p].join(" ").toLowerCase().includes(q)));
   if(q&&!L.length)return;
   const cnt={};L.forEach(x=>{const k=x.t||"?";cnt[k]=(cnt[k]||0)+1});
   const chips=Object.keys(cnt).map(k=>{const c=chOf(R,k);return `<span class="tp">${esc(k==="?"?"Ismeretlen":k)} ×${cnt[k]}${c?" · "+c+" csat.":""}</span>`}).join(" ");
   const lc={};L.forEach(x=>{lc[x.l]=(lc[x.l]||0)+1});
   let rows="",last=null,lo=false;
   L.forEach(x=>{if(x.l!==last){last=x.l;lo=!!q||PO.has("l"+f.id+"|"+x.l);rows+=`<tr class="g${lo?" op":""}" data-lg="${esc(x.l)}" data-of="${f.id}"><td colspan="6">${CHEV}${esc(x.l||"Layer nélkül")} <span class="tp">${lc[x.l]}</span></td></tr>`}
    if(!lo)return;
    const kt=x.t||"?",c=chOf(R,kt),a=absA(x.p);
    rows+=`<tr><td>${esc(x.id)}</td><td>${esc(x.ch)}</td><td>${esc(x.n)}</td><td><span class="tp">${esc(x.t||"–")}</span></td><td class="ce" data-ct="${esc(kt)}">${c?`<b>${c}</b>${a?` <span class="meta" style="margin:0">(${fmtA(a)}–${fmtA(a+c-1)})</span>`:""}`:"–"}${S.chOv[kt]?" ✎":""}</td><td class="ce" data-pt="${x._i}" data-of="${f.id}" title="${esc(x.p)}"><b>${esc(fmtP(x.p))}</b>${x.po!==undefined?" ✎":""}</td></tr>`});
   const body=`<div class="tw"><table><thead><tr><th>ID</th><th>Chan</th><th>Név</th><th>Típus</th><th>Csatorna</th><th>Patch</th></tr></thead><tbody>${rows}</tbody></table></div><details class="tcd" data-f="t${f.id}" ${(PO.has("ft"+f.id)||q)?"open":""}><summary>${CHEV}Géptípusok (${Object.keys(cnt).length})</summary><div class="tc">${chips}</div></details>`;
   /* ha a színpadban egyetlen, vele azonos nevű fájl van, nem kell külön lenyíló */
   inner+=st.files.length===1&&f.n===st.n?body:`<details class="fg" data-f="${f.id}" ${(PO.has("f"+f.id)||q)?"open":""}><summary>${CHEV}<b>${esc(f.n)}</b><span class="tp">${f.fx.length} lámpa</span><span class="gr"></span>
    <button class="btn sm" data-rf="${f.id}">✎</button>${f.b?"":`<button class="btn sm dg" data-fx="${f.id}">✕</button>`}</summary>
    <div class="fgb">${body}</div></details>`;
  });
  if(q&&!inner)return;
  sh+=`<details class="fg" data-f="s${st.id}" ${(PO.has("fs"+st.id)||q)?"open":""}><summary>${CHEV}<b>${esc(st.n)}</b><span class="tp">${st.files.length===1&&st.files[0].n===st.n?st.files[0].fx.length+" lámpa":st.files.length+" fájl"}</span><span class="gr"></span>
   <button class="btn sm" data-rs="${st.id}">✎</button>${st.b?"":`<button class="btn sm dg" data-ds="${st.id}">✕</button>`}</summary>
   <div class="fgb">${inner||'<p class="meta">Ebben a színpadban még nincs fájl.</p>'}</div></details>`;
 });
 if(q&&!sh)return;
 html+=`<details class="fg stg" data-f="h${th.id}" ${(PO.has("fh"+th.id)||q)?"open":""}><summary>${CHEV}<b>${esc(th.n)}</b><span class="tp">${th.stages.length} színpad</span><span class="gr"></span>
  <button class="btn sm" data-rh="${th.id}">✎</button>${th.b?"":`<button class="btn sm dg" data-dh="${th.id}">✕</button>`}</summary>
  <div class="fgb">${sh||'<p class="meta">Ebben a színházban még nincs színpad.</p>'}</div></details>`;
 });
 $("px").innerHTML=html||'<p class="meta" style="text-align:center;padding:20px">Nincs találat.</p>';
 tws.forEach(([k,t,l])=>{const w=document.querySelector(`#px details[data-f="${k}"] .tw`);if(w){w.scrollTop=t;w.scrollLeft=l}});
}
$("px").addEventListener("toggle",e=>{const d=e.target;if(d.dataset&&d.dataset.f&&!$("pq").value.trim()){const k="f"+d.dataset.f;d.open?PO.add(k):PO.delete(k)}},true);
const findF=id=>{for(const t of S.theatres)for(const s of t.stages){const f=s.files.find(x=>String(x.id)===String(id));if(f)return {s,f}}return null};
const findS=id=>{for(const t of S.theatres){const s=t.stages.find(x=>String(x.id)===String(id));if(s)return {t,s}}return null};
$("px").addEventListener("click",async e=>{
 const lg=e.target.closest("[data-lg]");
 if(lg){if(!$("pq").value.trim()){const k="l"+lg.dataset.of+"|"+lg.dataset.lg;PO.has(k)?PO.delete(k):PO.add(k);renderPatch()}return}
 const pc=e.target.closest("[data-pt]");
 if(pc){
  const x=findF(pc.dataset.of).f.fx[+pc.dataset.pt],v=await askText("Patch cím (pl. 1.001). Üresen hagyva: az eredeti, a fájlból jövő cím.",fmtP(x.p)==="–"?"":fmtP(x.p));
  if(v===null)return;
  const s=v.trim();
  if(s===""){if(x.po!==undefined){x.p=x.po;delete x.po}}
  else{
   const m=/^(\d+)\.(\d+)$/.exec(s);
   if(!m||+m[1]<1||+m[2]<1||+m[2]>512){toast("Formátum: univerzum.cím, pl. 1.001 (a cím 1 és 512 között)");return}
   if(x.po===undefined)x.po=x.p;
   x.p=`${+m[1]}.${String(+m[2]).padStart(3,"0")}`;
  }
  save();renderPatch();return;
 }
 const ce=e.target.closest("[data-ct]");
 if(ce){
  const k=ce.dataset.ct,b=ce.querySelector("b"),v=await askText(`Csatornaszám a(z) „${k==="?"?"Ismeretlen":k}” típushoz (minden ilyen lámpára érvényes). Üresen hagyva: automatikus.`,S.chOv[k]||(b?b.textContent:""));
  if(v===null)return;
  const s=v.trim();
  if(s==="")delete S.chOv[k];
  else{const n=parseInt(s,10);if(!(n>=1&&n<=512)){toast("1 és 512 közötti szám kell");return}S.chOv[k]=n}
  save();renderPatch();return;
 }
 const t=e.target.closest("[data-rf],[data-fx],[data-rs],[data-ds],[data-rh],[data-dh]");if(!t)return;
 e.preventDefault();
 const d=t.dataset;
 if(d.rf){const r=findF(d.rf),n=await askText("Fájl új neve:",r.f.n);if(n&&n.trim()){r.f.n=n.trim();save();renderPatch()}}
 else if(d.fx){if(await ask("Törlöd ezt a fájlt?")){const r=findF(d.fx);r.s.files=r.s.files.filter(x=>String(x.id)!==d.fx);save();renderPatch()}}
 else if(d.rs){const s=findS(d.rs).s,n=await askText("Színpad új neve:",s.n);if(n&&n.trim()){s.n=n.trim();save();renderPatch()}}
 else if(d.ds){if(await ask("Törlöd a színpadot a benne lévő fájlokkal?")){const t=findS(d.ds).t;t.stages=t.stages.filter(k=>String(k.id)!==d.ds);save();renderPatch()}}
 else if(d.rh){const t=S.theatres.find(k=>String(k.id)===d.rh),n=await askText("Színház új neve:",t.n);if(n&&n.trim()){t.n=n.trim();save();renderPatch()}}
 else if(d.dh){if(await ask("Törlöd a színházat az összes színpadjával és fájljával?")){S.theatres=S.theatres.filter(k=>String(k.id)!==d.dh);save();renderPatch()}}
});
$("pq").oninput=()=>{clearTimeout(renderPatch.t);renderPatch.t=setTimeout(renderPatch,200)};
const pickStage=(t,s)=>{$("xt").value=t.id;renderStageSel();if(s)$("xs").value=s.id};
$("xt").onchange=renderStageSel;
$("xh").onclick=async()=>{const n=await askText("Az új színház neve:");if(n&&n.trim()){const t={id:uid(),n:n.trim(),stages:[]};S.theatres.push(t);PO.add("fh"+t.id);save();renderPatch();pickStage(t)}};
$("xn").onclick=async()=>{const t=curT();if(!t){toast("Előbb adj hozzá színházat");return}const n=await askText("Az új színpad neve (ide: "+t.n+"):");if(n&&n.trim()){const s={id:uid(),n:n.trim(),files:[]};t.stages.push(s);PO.add("fh"+t.id);PO.add("fs"+s.id);save();renderPatch();pickStage(t,s)}};
$("xf").onchange=()=>{
 const files=[...$("xf").files];if(!files.length)return;
 Promise.all(files.map(f=>f.text().then(t=>{try{const r=parseXml(t);return r.length?{id:uid(),n:f.name.replace(/\.xml$/i,""),fx:r}:null}catch(e){return null}}))).then(res=>{
  const ok=res.filter(Boolean);
  if(!ok.length){toast("Nem találtam lámpát a fájlokban");return}
  let th=curT();
  if(!th){th={id:uid(),n:"Saját",stages:[]};S.theatres.push(th)}
  let st=th.stages.find(s=>String(s.id)===$("xs").value);
  if(!st){st={id:uid(),n:"Általános",files:[]};th.stages.push(st)}
  ok.forEach(g=>{st.files.push(g);PO.add("f"+g.id)});PO.add("fs"+st.id);PO.add("fh"+th.id);
  save();renderPatch();pickStage(th,st);toast(ok.length+" fájl betöltve"+(ok.length<files.length?" ("+(files.length-ok.length)+" kihagyva)":""));
 });
 $("xf").value="";
};
safe(renderPatch);

/* ---- szabad DMX címek: a Patch sheet egy színpadának foglaltsága vonalanként (a csatornaszámok ugyanazok, mint a Patch sheetben) ---- */
let frSel="",frUni="",frData={U:{},n:0};
const frOpen=new Set();
/* választható forrás: egy színpad összes fájlja együtt; ha több fájl van benne, azok külön is */
function freeSrc(){
 const o=[];
 S.theatres.forEach(t=>t.stages.forEach(s=>{
  if(!s.files.length)return;
  const nm=(S.theatres.length>1?t.n+" › ":"")+s.n;
  o.push({k:"s"+s.id,b:!!s.b,n:nm+(s.files.length>1?" (minden fájl együtt)":""),files:s.files});
  if(s.files.length>1)s.files.forEach(f=>o.push({k:"f"+f.id,b:!!s.b,n:"— "+nm+" › "+f.n,files:[f]}));
 }));
 return o;
}
/* U[vonal][cím] = az ott ülő lámpák listája; az ismeretlen csatornaszámú lámpa 1 csatornát foglal */
function freeMap(files){
 const U={};let unk=0;
 files.forEach(f=>{const R=typeCh(f.fx);f.fx.forEach(x=>{
  const a=absA(x.p);if(a==null)return;
  const c=chOf(R,x.t||"?");if(!c)unk++;
  const u=Math.floor((a-1)/512)+1,s=(a-1)%512+1,it={x,s,e:Math.min(512,s+(c||1)-1),c};
  const m=U[u]=U[u]||new Array(513).fill(null);
  for(let i=s;i<=it.e;i++)(m[i]=m[i]||[]).push(it);
 })});
 return {U,unk};
}
/* egybefüggő üres részek egy vonalon: [első cím, utolsó cím] párok */
const freeRuns=m=>{const r=[];let s=0;for(let i=1;i<=513;i++){const fr=i<=512&&!(m&&m[i]);if(fr&&!s)s=i;else if(!fr&&s){r.push([s,i-1]);s=0}}return r};
const frA=(u,a)=>fmtA((u-1)*512+a);
function freeBody(u){
 const m=frData.U[u],n=frData.n,runs=freeRuns(m),fit=n?runs.filter(r=>r[1]-r[0]+1>=n):runs,ok=new Uint8Array(513);
 if(n)fit.forEach(([s,e])=>{for(let i=s;i<=e;i++)ok[i]=1});
 let g="<b></b>";for(let i=1;i<=20;i++)g+=`<span>${i}</span>`;
 for(let a=1;a<=512;a++){
  if(a%20===1)g+=`<b>${a}</b>`;
  const c=m&&m[a];
  g+=`<i data-a="${a}"${c?` class="o${c.some(t=>t.s===a)?" s":""}${c.some(t=>t.e===a)?" e":""}"`:ok[a]?' class="f"':""}></i>`;
 }
 const chips=fit.slice(0,12).map(([s,e])=>`<span class="tp fok">${frA(u,s)}${e>s?"–"+frA(u,e):""} · ${e-s+1}</span>`).join(" ")+(fit.length>12?` <span class="meta">+${fit.length-12} további</span>`:"");
 return `<p class="sub fhl">${n?`Ide befér ${n} csatorna:`:"Szabad helyek:"} ${chips||"nincs ilyen hely"}</p><div class="fgr">${g}</div><p class="sub finfo">Koppints egy címre a részletekért.</p>`;
}
/* a beépített színpadnál a vonalak listája és neve a jelszóval védett világítási adatból jön (a kereső saját neve, ha van);
   más színpadnál azok a vonalak látszanak, amelyeken van lámpa */
const frLines=()=>VIL&&VIL.d&&Array.isArray(VIL.d.vonalak)?VIL.d.vonalak:[];
const frName=(cur,u)=>{if(!cur.b)return "";const l=frLines().find(v=>+v.univerzum===u);return l?l.kereso||l.nev||"":""};
function renderFree(){
 setTimeout(()=>safe(renderFree2),0);
 /* a fül jelszóval védett: zárva csak a jelszómező látszik */
 const lk=LOCK.vil();
 $("fbody").style.display=lk?"none":"";
 if(lk){$("fin").style.display="";$("fre").innerHTML="";return}
 const src=freeSrc();
 $("fin").style.display=src.length?"":"none";
 if(!src.length){$("fre").innerHTML='<div class="card"><p class="sub">Ehhez kell egy patch sheet: tölts be egy MA2 XML fájlt a Patch sheet fülön, és itt látszik, hol van szabad DMX cím.</p><button class="btn" data-go="v-patch">Patch sheet megnyitása</button></div>';return}
 $("fst").innerHTML=src.map(o=>`<option value="${o.k}">${esc(o.n)}</option>`).join("");
 if(src.some(o=>o.k===frSel))$("fst").value=frSel;else frSel=$("fst").value;
 const cur=src.find(o=>o.k===frSel);
 const {U,unk}=freeMap(cur.files);
 const vl=cur.b?frLines().map(v=>+v.univerzum).filter(u=>u>=1):[];
 const us=(vl.length?vl:Object.keys(U).map(Number)).filter((u,i,a)=>a.indexOf(u)===i).sort((a,b)=>a-b);
 const lab=u=>{const nm=frName(cur,u);return `${u}. vonal${nm?" · "+esc(nm):""}`};
 $("fun").innerHTML='<option value="">Mindegyik</option>'+us.map(u=>`<option value="${u}">${lab(u)}</option>`).join("");
 if(us.includes(+frUni))$("fun").value=frUni;else frUni="";
 const v=parseInt($("fch").value,10),n=v>=1&&v<=512?v:0;
 frData={U,n};
 $("fnote").style.display=unk?"":"none";
 $("fnote").textContent=unk?unk+" lámpának nem ismert a csatornaszáma, ezek 1 csatornával számolnak. A Patch sheetben a Csatorna cellára koppintva megadhatod.":"";
 let h="";
 for(const u of us){
  if(frUni&&+frUni!==u)continue;
  const runs=freeRuns(U[u]),len=r=>r[1]-r[0]+1,free=runs.reduce((s,r)=>s+len(r),0),big=runs.reduce((s,r)=>Math.max(s,len(r)),0),ok=n&&big>=n,op=!!frUni||frOpen.has(u);
  /* vékony áttekintő csík: a foglalt részek szürkék, ahova befér, az zöld */
  let seg="",p=1;const bar=(c,s,e)=>{seg+=`<i class="${c}" style="left:${(s-1)/5.12}%;width:${(e-s+1)/5.12}%"></i>`};
  runs.forEach(r=>{if(r[0]>p)bar("o",p,r[0]-1);if(n&&len(r)>=n)bar("f",r[0],r[1]);p=r[1]+1});
  if(p<=512)bar("o",p,512);
  h+=`<details class="fg fu${n&&!ok?" no":""}" data-u="${u}"${op?" open":""}><summary>${CHEV}<b>${lab(u)}</b><span class="tp fno">${free} szabad</span>${n?`<span class="tp ${ok?"fok":"fno"}">${ok?"befér":"nem fér be"}</span>`:`<span class="meta" style="margin:0">legnagyobb hely: ${big}</span>`}<div class="fbar">${seg}</div></summary><div class="fgb">${op?freeBody(u):""}</div></details>`;
 }
 $("fre").innerHTML=h+(vl.length?"":'<p class="sub" style="text-align:center">Csak azok a vonalak látszanak, amelyeken van lámpa.</p>');
}
$("fst").onchange=()=>{frSel=$("fst").value;renderFree()};
$("fun").onchange=()=>{frUni=$("fun").value;renderFree()};
$("fch").oninput=()=>{clearTimeout(renderFree.t);renderFree.t=setTimeout(renderFree,200)};
/* a rács csak a kinyitott vonalnál készül el */
$("fre").addEventListener("toggle",e=>{const d=e.target;if(!d.dataset||!d.dataset.u)return;
 const u=+d.dataset.u,b=d.querySelector(".fgb");
 d.open?frOpen.add(u):frOpen.delete(u);
 if(d.open&&!b.firstChild)b.innerHTML=freeBody(u)},true);
$("fre").addEventListener("click",e=>{
 const c=e.target.closest(".fgr i");if(!c)return;
 const d=c.closest("[data-u]"),u=+d.dataset.u,a=+c.dataset.a,m=frData.U[u];
 d.querySelectorAll(".fgr i.sel").forEach(x=>x.classList.remove("sel"));c.classList.add("sel");
 let h;
 if(m&&m[a])h=`<b>${frA(u,a)}</b> foglalt: `+m[a].map(t=>`${esc(t.x.n||"Névtelen")}${t.x.id?" (ID "+esc(t.x.id)+")":t.x.ch?" (Ch "+esc(t.x.ch)+")":""}${t.x.t?" · "+esc(t.x.t):""} · ${frA(u,t.s)}${t.e>t.s?"–"+frA(u,t.e):""}${t.c?"":" · a csatornaszám ismeretlen"}`).join("; ");
 else{const r=freeRuns(m).find(r=>a>=r[0]&&a<=r[1]);h=`<b>${frA(u,a)}</b> szabad. Innen ${r[1]-a+1} csatorna fér el egyben (${frA(u,a)}–${frA(u,r[1])}).`}
 d.querySelector(".finfo").innerHTML=h;
});

/* ---- védett adatok (tirisztor, térkép, beépített patch): jelszóval titkosítva vannak a nyilvános repóban; megnyitás után csak ezen az eszközön maradnak ---- */
const TK="lt-tiri",MK="lt-map";
let TI=null;try{TI=JSON.parse(localStorage.getItem(TK))}catch(e){}
let MAP=null;try{MAP=JSON.parse(localStorage.getItem(MK))}catch(e){}
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const encHead=f=>fetch(f,{cache:"no-cache"}).then(r=>{if(!r.ok)throw new Error("nincs");return r.json()});
async function encOpen(f,pw){
 const h=await encHead(f);
 const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:unb64(h.salt),iterations:h.iter,hash:"SHA-256"},await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]),{name:"AES-GCM",length:256},false,["decrypt"]);
 return {v:h.v,txt:new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(h.iv)},key,unb64(h.ct)))};
}
/* beépített alap patch: csak egyszer töltődik be, így a törlése és a kézi javítások megmaradnak */
function seedPatch(fx){
 S.nszSeed=true;S.theatres.push({id:uid(),n:"Győri Nemzeti Színház",b:true,stages:[{id:uid(),n:"Nagyszínpad",b:true,files:[{id:uid(),n:"Nagyszínpad",b:true,fx}]}]});save();renderPatch();
}
function renderMap(){
 $("mlk").style.display=MAP?"none":"";$("mp").style.display=MAP?"":"none";
 if(!MAP)$("mf").removeAttribute("srcdoc");
 else if($("v-map").classList.contains("on")&&!$("mf").hasAttribute("srcdoc"))$("mf").srcdoc=MAP.html;
}
const LOCK={"":()=>!TI,map:()=>!MAP,patch:()=>!S.nszSeed,vil:()=>!VIL};
/* ---- rendszer: a világításvezérlés (a színház rajza alapján) és a tirisztorok egy fülön ---- */
/* a vezérlés adata is jelszóval titkosítva van a repóban (vilagitas.enc.json); megnyitás után csak ezen az eszközön marad */
const VK="lt-vil";
let VIL=null;try{VIL=JSON.parse(localStorage.getItem(VK))}catch(e){}
let sysTab="vez",vTab="kep",vLine="01",vDev=null;
/* vonalas ikonok (az app többi ikonjával azonos stílusban) a készüléktípusokhoz */
const V_PATH={konzol:'<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
 halozat:'<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
 node:'<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
 splitter:'<circle cx="4" cy="12" r="2"/><path d="M6 12h4M10 12l5-6h6M10 12h11M10 12l5 6h6"/>',
 dimmer:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 direkt:'<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
 panel:'<rect x="1" y="5" width="22" height="14" rx="7"/><circle cx="16" cy="12" r="3"/>',
 patch:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
 atvezeto:'<path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.3 7 12 12 20.7 7"/><line x1="12" y1="22" x2="12" y2="12"/>',
 ado:'<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.5M7.8 16.2a6 6 0 0 1 0-8.5M19.1 4.9a10 10 0 0 1 0 14.1M4.9 19.1a10 10 0 0 1 0-14.1"/>',
 lampa:'<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
 vegpont:'<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0z"/><line x1="12" y1="18" x2="12" y2="22"/>',
 figy:'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'};
const vIco=(t,c)=>V_PATH[t]?`<svg class="i ${c||"vi"}" viewBox="0 0 24 24">${V_PATH[t]}</svg>`:"";
const V_TABS=[["kep","Nagy kép"],["helyek","Mi hol van?"],["vonalak","Vonalak"],["kabel","Kábelkereső"],["cimke","Címke"],["szotar","Szótár"]];
/* gyorsítótárazott keresőtáblák, amíg ugyanaz az adatváltozat van megnyitva */
function vx(){
 if(vx.c&&vx.c.v===VIL.v)return vx.c;
 const D=VIL.d,PASS={};D.atkotesek.forEach(a=>{(PASS[a.keszulek]=PASS[a.keszulek]||{})[a.be]=a.ki});
 return vx.c={v:VIL.v,D,PASS,DEV:Object.fromEntries(D.keszulekek.map(k=>[k.id,k])),HELY:Object.fromEntries(D.helyek.map(h=>[h.id,h])),LINE:Object.fromEntries(D.vonalak.map(v=>[v.id,v]))};
}
const vColor=id=>id?`hsl(${(parseInt(id,10)*47)%360} 70% var(--L))`:"var(--mu)";
const vSplit=e=>{const i=e.indexOf(":");return i<0?[e,""]:[e.slice(0,i),e.slice(i+1)]};
/* magyar toldalék számokhoz: 1-es, 3-as, 5-ös, 6-os, 20-as, 40-es … */
const vSfx=n=>{n=parseInt(n,10);if(n===0)return"-s";const l=n%10;if(l)return"-"+["","es","es","as","es","ös","os","es","as","es"][l];const t=n%100/10|0;if(t)return"-"+["","es","as","as","es","es","as","es","as","es"][t];return"-as"};
const vPortTxt=p=>!p?"":p==="DMXin"?"DMX bemenet":p==="DMXout"?"DMX kimenet (továbbvezetés)":/^E\d+$/.test(p)?p+" hálózati port":/^LAN/.test(p)?p+" port":/^[A-H]$/.test(p)?p+" kimenet":/^\d+$/.test(p)?p+vSfx(p)+" aljzat":"„"+p+"” aljzat";
const vDevName=id=>{const k=vx().DEV[id];return k?k.nev:id};
const vDevPort=(d,p)=>{const k=vx().DEV[d],o=k&&k.kijelzo&&k.kijelzo.portok&&k.kijelzo.portok[p]||"";return /^IN/.test(o)?p+" bemenet":vPortTxt(p)};
const vDevLine=e=>{const[d,p]=vSplit(e),k=vx().DEV[d];return `${vIco(k&&k.tipus)} <b>${esc(vDevName(d))}</b>${d.startsWith("=")?` <span class="meta" style="margin:0">${esc(d)}</span>`:""}${p?" – "+esc(vDevPort(d,p)):""}`};
const vHely=e=>{const X=vx(),k=X.DEV[vSplit(e)[0]];return k&&X.HELY[k.hely]?X.HELY[k.hely].nev:""};
function vCable(c){
 const X=vx();
 return `<div class="route" style="--c:${vColor(c.vonal)}"><div class="rh"><span class="vcab">${c.szam}</span>${c.fajta==="halozat"?"Hálózati kábel (CAT6)":c.vonal?`.${c.vonal} vonal · ${esc(X.LINE[c.vonal].nev)}`:"DMX kábel – tartalék, nincs vonalszáma"}</div>
 <div class="end"><span class="k2">INNEN</span><div><b>${vDevLine(c.honnan)}</b><span>${esc(vHely(c.honnan))}</span></div></div>
 <div class="end"><span class="k2">IDE</span><div><b>${vDevLine(c.hova)}</b><span>${esc(vHely(c.hova))}</span></div></div>
 ${c.megjegyzes?`<p class="rn">${esc(c.megjegyzes)}</p>`:""}${c.kerdes?`<p class="rn">${vIco("figy","vi vw")} ${esc(c.kerdes)}</p>`:""}</div>`;
}
/* egy vonal fája: a kábel végén lévő készülékből ugyanazon a vonalon továbbmenő kábelek (az átvezető dobozoknál a párosított aljzaton) */
function vKids(cab){const X=vx(),[d,p]=vSplit(cab.hova);return X.D.kabelek.filter(k=>k.vonal===cab.vonal&&k!==cab&&vSplit(k.honnan)[0]===d&&(!X.PASS[d]||!X.PASS[d][p]||vSplit(k.honnan)[1]===X.PASS[d][p]))}
function vLi(cab,depth){
 const X=vx(),[d,p]=vSplit(cab.hova),k=X.DEV[d]||{},ch=depth<8?vKids(cab):[];
 const pass=X.PASS[d]&&X.PASS[d][p]?` · ${p}${vSfx(p)} aljzaton be, ${X.PASS[d][p]}${vSfx(X.PASS[d][p])} aljzaton ki`:"";
 return `<li><span class="vcab">${cab.szam}</span><span class="vnode">${vIco(k.tipus)} <b>${esc(vDevName(d))}</b><small>${esc(X.HELY[k.hely]?X.HELY[k.hely].nev:"")}${d.startsWith("=")?" · "+esc(d):""}${p&&!pass?" · "+esc(vPortTxt(p)):""}${pass}${k.db?` · ${k.db} db ${esc(k.lampak)}`:""}</small></span>${ch.length?`<ul>${ch.map(c=>vLi(c,depth+1)).join("")}</ul>`:""}</li>`;
}
/* kábelcímke-olvasó; a kettőspont az elején elmaradhat (a PDF-ből másolva gyakran lemarad) */
const V_RE=/^(?::?([^\-:=]+?))?\s*-->\s*(=?[^:\[]+?)(?:\[(\d+)\])?(?::([^.]+?))?(?:\.(\d+))?\s*-\s*(\d{3})$/;
/* a példacímkék és a magyarázó szövegek a jelszóval védett adatból jönnek (VIL.d.szovegek), hogy a nyilvános kódban ne legyen színházi adat */
const vTxt=()=>(VIL&&VIL.d&&VIL.d.szovegek)||{};
function vLabel(s){
 const X=vx();s=s.replace(/\s*\n\s*/g,"").trim();const m=s.match(V_RE);
 if(!m){const no=(s.match(/-(\d{3})\s*$/)||[])[1],c=no&&X.D.kabelek.find(k=>k.szam===no);
  return c?`<p class="sub" style="margin:12px 0 6px">A címke többi részét nem tudom szétszedni, de a végén lévő szám alapján ez a ${no}${vSfx(no)} kábel:</p>${vCable(c)}`:s?'<p class="sub" style="margin:12px 0 0">Ezt nem tudom értelmezni. A formátum: <code>:honnan-->=hova:aljzat.vonal-kábel</code></p>':""}
 let[,fp,dv,db,tp,ln,no]=m;dv=dv.trim();
 const lnId=ln?String(parseInt(ln,10)).padStart(2,"0"):null;
 const devId=dv.startsWith("=")?dv.replace(/^=(\d\d)$/,"=0$1"):(X.D.keszulekek.find(k=>k.nev.toLowerCase()===dv.toLowerCase())||{}).id||dv;
 const show=[],parts=[];
 if(fp){show.push(`<span class="vk1">:${esc(fp)}</span>`);parts.push(["vk1",":"+fp,`Ebből az aljzatból indul (${vPortTxt(fp)} ennél a készüléknél, ahol a címke van).`])}
 show.push('<span class="vk0">--></span>');
 show.push(`<span class="vk2">${esc(dv)}${db?"["+db+"]":""}</span>`);parts.push(["vk2",dv,`Ide megy: <b>${esc(vDevName(devId))}</b>${db?`, rajta ${db} lámpa`:""}.`]);
 if(tp){show.push(`<span class="vk3">:${esc(tp)}</span>`);parts.push(["vk3",":"+tp,`Annak a készüléknek ebbe az aljzatába: ${vPortTxt(tp)}.`])}
 if(ln){show.push(`<span class="vk4">.${esc(ln)}</span>`);parts.push(["vk4","."+ln,`A ${parseInt(ln,10)}. DMX vonalon utazik: ${esc(X.LINE[lnId]?X.LINE[lnId].nev:"?")}.`])}
 show.push(`<span class="vk5">-${esc(no)}</span>`);parts.push(["vk5","-"+no,`Ez a ${no}${vSfx(no)} kábel. A másik végén ugyanez a szám áll.`]);
 let sum="";const c=X.D.kabelek.find(k=>k.szam===no);
 if(c){const hd=vSplit(c.honnan)[0],td=vSplit(c.hova)[0],near=td===devId?c.honnan:hd===devId?c.hova:null;
  sum=(near?`<b>Vagyis:</b> ez a címke itt van: ${vDevLine(near)}. A kábel másik vége: ${vDevLine(near===c.hova?c.honnan:c.hova)}.`
   :`<b>Vagyis:</b> a ${no}${vSfx(no)} kábel ezt a kettőt köti össze: ${vDevLine(c.honnan)} és ${vDevLine(c.hova)}.`)+(c.kerdes?`<br><span class="meta" style="margin:0">${vIco("figy","vi vw")} ${esc(c.kerdes)}</span>`:"")}
 return `<div class="vlab">${show.join("")}</div><ul class="vparts">${parts.map(([k,a,b])=>`<li><span class="${k}">${esc(a)}</span><span>${b}</span></li>`).join("")}</ul>${sum?`<p style="margin:12px 0 0">${sum}</p>`:""}`;
}
function vKabelRes(v){
 const X=vx(),n=String(v||"").replace(/\D/g,"");if(!n)return "";
 const c=X.D.kabelek.find(k=>k.szam===n.padStart(3,"0"));
 const sz=X.D.kabelek.map(k=>k.szam).sort();
 return c?vCable(c):`<p class="sub" style="margin:0">Nincs ${esc(n)}${vSfx(n)} kábel a rajzon (${esc(sz[0])}–${esc(sz[sz.length-1])} vannak).</p>`;
}
function vDetail(id){
 const X=vx(),k=X.DEV[id];if(!k)return "";
 const cs=X.D.kabelek.filter(c=>vSplit(c.honnan)[0]===k.id||vSplit(c.hova)[0]===k.id);
 const kij=k.kijelzo?`<p style="margin:6px 0">A kijelzője szerint: <b>${esc(k.kijelzo.nev)}</b>, ${esc(k.kijelzo.halozat)}, IP ${esc(k.kijelzo.ip)}.<br>${Object.entries(k.kijelzo.portok).map(([p,v])=>`${p}: ${esc(v)}`).join(" · ")}</p>`:"";
 return `<div class="card vdet"><button class="vx" data-vclose aria-label="Bezárás">×</button><h2>${vIco(k.tipus)} ${esc(k.nev)} <span class="meta" style="margin:0">${k.id.startsWith("=")?esc(k.id):""}</span></h2>
 <p class="sub" style="margin:0">${esc(X.HELY[k.hely]?X.HELY[k.hely].nev:"")}${k.modell?" · "+esc(k.modell):""}${k.db?` · ${k.db} db ${esc(k.lampak)}`:""}</p>${kij}${k.megjegyzes?`<p style="margin:6px 0">${esc(k.megjegyzes)}</p>`:""}
 <p style="margin:10px 0 6px"><b>${cs.length} kábel csatlakozik hozzá:</b></p>${cs.map(vCable).join("")}</div>`;
}
function renderVil(){
 renderLocks();
 $("vbody").style.display=VIL?"":"none";
 if(!VIL){$("vpan").innerHTML="";return}
 const X=vx(),D=X.D;
 $("vnav").innerHTML=V_TABS.map(([k,n])=>`<button class="${k===vTab?"on":""}" data-vt="${k}">${n}</button>`).join("");
 let h="";
 if(vTab==="kep"){
  const lampak=D.keszulekek.reduce((s,k)=>s+(k.db||0),0);
  const T=vTxt(),facts=(T.tenyek||[]).concat([[D.vonalak.length,"DMX vonal"],[D.kabelek.length,"számozott kábel"],[D.keszulekek.filter(k=>k.tipus==="splitter").length,"splitter"],[lampak+"+","lámpa a tartókon"]]);
  h=`<div class="flow">${(T.folyamat||[]).map(f=>`<div class="st"><span class="ico">${vIco(f.ikon,"ic")}</span><div><b>${esc(f.cim)}</b><span>${esc(f.alcim)}</span>${f.szoveg?`<p>${esc(f.szoveg)}</p>`:""}</div></div>`).join("")}</div>
  <div class="facts">${facts.map(([n,t])=>`<div><b>${esc(n)}</b><span>${esc(t)}</span></div>`).join("")}</div>
  <div class="vwarn">${esc(D.meta.megjegyzes_a_rajzrol)} Forrás: ${esc(D.meta.keszitette)} rajza (${esc(D.meta.rajz_datuma)}).</div>`;
 }
 else if(vTab==="helyek"){
  h=`<p class="sub">Helyiségenként az összes készülék. Koppints egyre, és megmutatja, mi jön bele és mi megy ki belőle.</p><div id="vdet">${vDev?vDetail(vDev):""}</div>
  <div class="vplaces">${D.helyek.map(p=>`<div class="card"><h2>${esc(p.nev)}</h2><p class="sub" style="margin:0 0 6px">${esc(p.leiras)}</p>${D.keszulekek.filter(k=>k.hely===p.id).map(k=>`<button class="vchip${k.id===vDev?" on":""}" data-vd="${esc(k.id)}">${vIco(k.tipus)} ${esc(k.nev)}</button>`).join("")}</div>`).join("")}</div>`;
 }
 else if(vTab==="vonalak"){
  const v=X.LINE[vLine],[sd,sp]=vSplit(v.forras),node=X.DEV[sd],start=D.kabelek.filter(k=>k.honnan===v.forras),ins=D.kabelek.filter(k=>k.vonal===vLine&&vSplit(k.hova)[0]===sd);
  h=`<p class="sub">Válassz egy vonalat, és megmutatja, honnan indul és hova jut el. A kis szám a kábel száma. A vonal száma megegyezik a pultban lévő univerzum számával.</p>
  <div class="lines">${D.vonalak.map(l=>`<button class="${l.id===vLine?"on":""}" data-vl="${l.id}" style="--c:${vColor(l.id)}" title="${esc(l.nev)}"><i></i>.${l.id}</button>`).join("")}</div>
  <div class="card" style="--c:${vColor(vLine)}"><h2><span class="vdot"></span>.${vLine} – ${esc(v.nev)}</h2>
  <p class="sub">A pultban: ${v.univerzum}. univerzum. Indul: ${esc(node.nev)} (${esc(sd)}), ${esc(sp)} kimenet.</p>
  <ul class="vtree"><li><span class="vnode">${vIco("node")} <b>${esc(node.nev)}</b><small>${esc(X.HELY[node.hely].nev)} · ${esc(sd)} · ${esc(sp)} kimenet</small></span><ul>${start.map(c=>vLi(c,0)).join("")}</ul></li></ul>
  ${ins.map(c=>`<p class="sub" style="margin:10px 0 0">↩ Erre a vonalra be is jön jel: <span class="vcab">${c.szam}</span> ${vDevLine(c.honnan)} → ${vDevLine(c.hova)}. ${esc(c.megjegyzes||"")}</p>`).join("")}</div>`;
 }
 else if(vTab==="kabel"){
  h=`<div class="cin"><span class="k">Kábel száma</span><input id="vkin" class="num" inputmode="numeric" placeholder="47" autocomplete="off" aria-label="Kábelszám"><div class="kin-s">Írd be a számot, és megmondja, mit hova köt.</div></div><div id="vkres" style="margin-top:12px"></div></div>`;
 }
 else if(vTab==="cimke"){
  const EX=vTxt().peldak||[];
  h=`<div class="card t"><h2>Így olvasd a kábelcímkét</h2><p class="sub">Minden kábel mindkét végén van egy címke, és mindig azt mondja meg, <b>hova megy</b> a kábel másik vége. Írj be egy címkét a rajzról, vagy válassz egy példát.</p>
  <input id="vlin" value="${esc(EX[0]||"")}" autocomplete="off" spellcheck="false" aria-label="Kábelcímke"><div class="msfd" style="display:flex;flex-wrap:wrap;margin-top:8px">${EX.map(e=>`<button class="vchip" data-vex="${esc(e)}">${esc(e)}</button>`).join("")}</div><div id="vlres">${vLabel(EX[0]||"")}</div></div>`;
 }
 else{
  h=`<div class="vdict">${(vTxt().szotar||[]).map(x=>`<div class="card"><h2>${esc(x.cim)}</h2><p>${esc(x.szoveg)}</p></div>`).join("")}</div>`;
 }
 $("vpan").innerHTML=h;
}
/* színpadválasztó: egyelőre csak a Nagyszínpad rendszere van meg, a Kisfaludy és a Pódium később kerül be */
let sysStage="nagy";
$("vstage").onchange=()=>{sysStage=$("vstage").value;renderSys()};
function renderSys(){
 const van=sysStage==="nagy";
 $("sysempty").style.display=van?"none":"";$("sysseg").style.display=van?"":"none";
 if(!van){$("sys-vez").style.display=$("sys-tiri").style.display="none";return}
 document.querySelectorAll("#sysseg button").forEach(b=>b.classList.toggle("on",b.dataset.sys===sysTab));
 $("sys-vez").style.display=sysTab==="vez"?"":"none";$("sys-tiri").style.display=sysTab==="tiri"?"":"none";
 if(sysTab==="tiri"){$("tq").value="";renderTiri()}else renderVil();
}
$("sysseg").addEventListener("click",e=>{const b=e.target.closest("[data-sys]");if(b){sysTab=b.dataset.sys;renderSys()}});
$("sys-vez").addEventListener("click",e=>{
 const b=e.target.closest("[data-vt],[data-vl],[data-vd],[data-vclose],[data-vex]");if(!b)return;
 if(b.dataset.vt){vTab=b.dataset.vt;renderVil()}
 else if(b.dataset.vl){vLine=b.dataset.vl;renderVil()}
 else if(b.dataset.vd){vDev=vDev===b.dataset.vd?null:b.dataset.vd;renderVil();if(vDev)$("vdet").scrollIntoView({block:"start",behavior:"smooth"})}
 else if(b.dataset.vclose!==undefined){vDev=null;renderVil()}
 else{$("vlin").value=b.dataset.vex;$("vlres").innerHTML=vLabel(b.dataset.vex)}
});
/* gépelés közben csak az eredmény frissül, hogy a mező ne veszítse el a fókuszt */
$("sys-vez").addEventListener("input",e=>{
 if(e.target.id==="vkin")$("vkres").innerHTML=vKabelRes(e.target.value);
 else if(e.target.id==="vlin")$("vlres").innerHTML=vLabel(e.target.value);
});

const rowCells=r=>r.c.flat();
function tiriFind(n){for(const t of TI.tiris)for(const r of t.rows)if(rowCells(r).includes(n))return {t,r,kw:r.c.some(c=>Array.isArray(c)&&c.includes(n))?2:5};return null}
/* a jelszót a Beállításokban kell megadni; a lezárt részeken csak egy felirat jelzi, hol oldható fel */
function renderLocks(){
 document.querySelectorAll("[data-tlock]").forEach(el=>{el.innerHTML=!LOCK[el.dataset.tlock]()?"":`<p class="sub" style="margin:0">${el.dataset.tlock==="patch"?"A beépített patch":"Ez a rész"} jelszóval védett. A Beállításokban oldható fel.</p>`});
 const all=!LOCK[""]()&&!LOCK.map()&&!LOCK.patch()&&!LOCK.vil();
 $("tst").textContent=all?"Minden védett rész fel van oldva ezen az eszközön.":"A Hibakereső, a Tirisztor, a Térkép, a beépített patch, a Rendszer és a Szabad DMX címek jelszóval védettek. Eszközönként egyszer kell megadni.";
}
function renderTiri(){
 renderLocks();
 document.querySelectorAll("[data-tbody]").forEach(el=>{el.style.display=TI?"":"none"});
 if(!TI){$("tig").innerHTML="";return}
 const n=parseInt($("tq").value,10),m=n?tiriFind(n):null;
 $("tqr").innerHTML=!n?"":m?`<div class="hitc"><span class="k">${n}-${vSfx(n).slice(1)} áramkör</span><div class="big4">${esc(m.t.n)}</div><div class="kv2"><span>DMX ${m.r.d}-től induló ág</span><span>${esc(m.r.k)}</span><span>${m.kw} kW</span></div></div>`:`<p class="sub">Erről az áramkörről még nincs adat.</p>`;
 const cell=(x,k5)=>`<span class="tc${k5?" k5":""}${x===n?" hit":""}">${x}</span>`;
 $("tig").innerHTML=TI.tiris.map(t=>`<div class="tcab"><h6>${esc(t.n)}<span>${t.rows.reduce((a,r)=>a+r.c.length,0)} ág</span></h6>${t.rows.map(r=>`<div class="trw"><div class="lb2"><b>${r.d}–</b>${esc(r.k)}</div><div class="tcols">${r.c.map(c=>`<div class="tcol2">${Array.isArray(c)?c.map(x=>cell(x,false)).join(""):cell(c,true)}</div>`).join("")}</div></div>`).join("")}</div>`).join("");
 const h=$("tig").querySelector(".hit");if(h)h.scrollIntoView({block:"center",behavior:"smooth"});
}
function renderHk(){
 const v=$("hk").value.toUpperCase().replace(/\s/g,""),R=$("hkr");
 if(!v){R.innerHTML="";return}
 if(/^F/.test(v)){R.innerHTML='<p class="sub" style="margin:0">Az F gépek a direkt ágon vannak, erről még nincs adat.</p>';return}
 const q=/^(?:CH?)?(\d+)$/.exec(v),n=q&&+q[1],m=n&&tiriFind(n);
 if(!m){R.innerHTML='<p class="sub" style="margin:0">Ilyen áramkör nincs a tirisztorokon (1–256 között keress).</p>';return}
 if(m.r.e){R.innerHTML=`<p class="sub" style="margin:0">A(z) ${n} előcsarnoki áramkör, a hibakereső ezeket nem kezeli.</p>`;return}
 const O=rowCells(m.r).filter(x=>x!==n);
 R.innerHTML=`<b>${n}</b> · ${esc(m.t.n)} · DMX ${m.r.d}-től induló ág · ${m.kw} kW<p class="sub" style="margin:8px 0 0">Ezeket teszteld még:</p><div class="hcs">${O.map(x=>`<span class="tz">${x}</span>`).join("")}</div><p class="sub" style="margin:0">Ha egyik sem jön, az egész ág leesett: vigyél cserepanelt is.</p>`;
}
$("hk").oninput=renderHk;
$("tq").oninput=renderTiri;
/* az alap remote-ok (név és IP) is a jelszóval védett adatból jönnek, eszközönként egyszer; ami már megvan, nem kerül be újra */
function seedVenues(){
 const r=VIL&&VIL.d&&VIL.d.remote;if(S.venSeed||!Array.isArray(r))return;
 S.venSeed=true;r.forEach(v=>{if(v&&v.ip&&!S.venues.some(x=>x.ip===v.ip))S.venues.push({n:String(v.n||v.ip),ip:String(v.ip)})});
 save();renderVenues();
}
/* meglepetés: a titkos jelszóra a feloldás helyett kb. 3 mp-re feljön a főnök feje (előbb állóképként, aztán rázkódó animációként).
   A kódban csak a jelszó lenyomata van, a képek pedig ugyanezzel a jelszóval titkosítva (meglepetes.enc.json), így nem nyilvánosak. */
const EGG="9dd3f4967ddf8411b7ccd4b3c2f60ecd8b3fce30d942150cd2e7e61ad17aa224";
const sha256=async t=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,"0")).join("");
let eggT=[];
function eggStop(){eggT.forEach(clearTimeout);eggT=[];$("egg").className="";$("eggi").removeAttribute("src")}
async function eggTry(pw,btn){
 let h="";try{h=await sha256(pw)}catch(e){return false}
 if(h!==EGG)return false;
 btn.disabled=true;
 try{
  const d=JSON.parse((await encOpen("meglepetes.enc.json",pw)).txt);
  const pre=new Image();pre.src=d.a;
  eggStop();$("eggi").src=d.s;$("egg").className="on s1";
  eggT.push(setTimeout(()=>{$("eggi").src=d.a;$("egg").className="on s2"},1000));
  eggT.push(setTimeout(eggStop,3000));
 }catch(e){toast(e instanceof TypeError||e.message==="nincs"?"Ehhez internet kell":"Nem sikerült megnyitni")}
 btn.disabled=false;
 return true;
}
$("egg").onclick=eggStop;
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("egg").classList.contains("on"))eggStop()});
/* jelszó megjegyzése: szigorúan csak ezen az eszközön (localStorage), a beállításban kapcsolható */
const PWK="lt-pw";
const pwNames=()=>{try{return JSON.parse(localStorage.getItem("lt-pwn"))||{}}catch(e){return {}}};
async function unlockCore(pw){
  /* a világítási rendszer fájlja később került be, ezért ha még nincs fent, a többi akkor is megnyílik */
  const [t,m,p,v]=await Promise.all(["tiri.enc.json","terkep.enc.json","nagyszinpad.enc.json"].map(f=>encOpen(f,pw)).concat(encOpen("vilagitas.enc.json",pw).catch(e=>{if(e.message==="nincs")return null;throw e})));
  if(v){VIL={v:v.v,d:JSON.parse(v.txt)};localStorage.setItem(VK,JSON.stringify(VIL));seedVenues()}
  TI=JSON.parse(t.txt);localStorage.setItem(TK,t.txt);
  MAP={v:m.v,html:m.txt};localStorage.setItem(MK,JSON.stringify(MAP));
  if(!S.nszSeed)seedPatch(JSON.parse(p.txt));
  renderTiri();renderHk();renderMap();renderVil();renderFree();
  try{localStorage.setItem(PWK,pw)}catch(x){}
  if(typeof renderSet2==="function"&&$("sx")&&$("sx").dataset.init)safe(renderSet2);
}
async function tiriUnlock(btn){
 const inp=btn.closest("[data-tbox]").querySelector("[data-tpw]"),pw=inp.value;if(!pw)return;
 if(await eggTry(pw,btn)){try{localStorage.setItem(PWK+"2",pw)}catch(x){}inp.value="";if($("sx").dataset.init)safe(renderSet2);return}
 btn.disabled=true;
 try{
  await unlockCore(pw);
  inp.value="";btn.disabled=false;toast("Feloldva");
 }
 catch(e){
  toast(e.name==="OperationError"?"Hibás jelszó":location.protocol==="file:"?"Fájlból megnyitva nem működik, a localhost címen próbáld":!(window.crypto&&crypto.subtle)?"Ezen a címen nem nyitható meg, csak https vagy localhost alatt":e instanceof TypeError&&!navigator.onLine?"Nincs internet, ellenőrizd a kapcsolatot":"Nem sikerült megnyitni: "+e.message);
  btn.disabled=false;
 }
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-tun]");if(b)tiriUnlock(b)});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.dataset&&e.target.dataset.tpw!==undefined)tiriUnlock(e.target.closest("[data-tbox]").querySelector("[data-tun]"))});
safe(renderTiri);
/* ha új kiosztás vagy térkép jelent meg, a jelszót újra kérjük */
Promise.allSettled([
 TI&&encHead("tiri.enc.json").then(h=>{if(h.v!==TI.v){TI=null;localStorage.removeItem(TK);renderTiri();renderHk()}}),
 MAP&&encHead("terkep.enc.json").then(h=>{if(h.v!==MAP.v){MAP=null;localStorage.removeItem(MK);renderTiri();renderMap()}}),
 VIL&&encHead("vilagitas.enc.json").then(h=>{if(h.v!==VIL.v){VIL=null;localStorage.removeItem(VK);renderVil();renderTiri();renderFree()}})
])

/* ---- bérkalkulátor ---- */
const fm=n=>Math.round(n).toLocaleString("hu-HU")+" Ft";
function net(g){return S.tax.e?g*0.85:S.tax.u?g*(1-0.185):g*(1-0.15-0.185)}
/* a túlórát a Beosztás fül számolja, itt csak az eredménye látszik; a régebben kézzel rögzített túlórák (S.ot) a tárban maradnak, csak nem látszanak */
const tGross=x=>(x.g||0)+(x.h||0)*(x.w||S.set.wage);
function renderHours(){
 $("hw").value=S.set.wage||"";$("te").checked=S.tax.e;$("tu").checked=S.tax.u;
 $("tw").placeholder=S.set.wage?String(S.set.wage):"alap";
 const T=S.tours.slice().sort((a,b)=>a.d<b.d?1:-1),tg=T.reduce((a,x)=>a+tGross(x),0);
 /* a túlóra a Beosztás fülön beírt hetekből jön; mínusznál nincs plusz bevétel */
 const om=bzCalc().m,og=om>0?om/60*S.set.wage:0;
 $("hst").innerHTML=[[bzH(om)+" h","Túlóra (a Beosztásból)"],[fm(og),"Túlóra pluszjövedelem (bruttó)"],[fm(net(og)),"Túlóra pluszjövedelem (nettó)"],[T.length+" db","Táj összesen"],[fm(tg),"Táj bruttó"],[fm(net(tg)),"Táj nettó"]].map(x=>`<div class="st"><b>${x[0]}</b><span>${x[1]}</span></div>`).join("");
 $("tl").innerHTML=T.map(x=>{const w=x.w||S.set.wage;return `<div class="it" style="cursor:pointer"><span data-te="${x.id}"${x.p?' style="text-decoration:line-through;opacity:.5" title="Kifizetve"':""}><b>${esc(x.d)}</b> · ${esc(x.n)}<br><span class="meta" style="margin:0">napidíj ${fm(x.g||0)}${x.h?" + "+x.h+" h × "+fm(w)+"/h":""} = ${fm(tGross(x))} bruttó</span> → <b>${fm(net(tGross(x)))}</b> nettó</span><button class="x2" data-tm="${x.id}" aria-label="Szerkesztés">✎</button><button class="x2" data-tx="${x.id}" aria-label="Törlés">✕</button></div>`}).join("")||'<p class="meta">Még nincs táj rögzítve.</p>';
 setTimeout(()=>safe(renderHours2),0);
 $("gn").textContent=S.tax.e?"EKHO: 15% levonás (egyszerűsített számítás).":S.tax.u?"25 év alatt: SZJA-mentes, 18,5% járulék (a mentesség havi átlagkereset-határig jár).":"Általános: 15% SZJA + 18,5% járulék. A számítás tájékoztató jellegű.";
}
$("hw").onchange=()=>{S.set.wage=+$("hw").value||0;save();renderHours()};
$("te").onchange=()=>{S.tax.e=$("te").checked;save();renderHours()};
$("tu").onchange=()=>{S.tax.u=$("tu").checked;save();renderHours()};
$("td").value=today();
$("ta").onclick=()=>{if(!$("td").value){toast("Dátum kell");return}
 const g=parseFloat($("tg").value),h=parseFloat($("th").value),w=parseFloat($("tw").value);
 S.tours.push({id:uid(),d:$("td").value,n:$("tn").value.trim()||"Táj",g:isNaN(g)?0:g,h:isNaN(h)?0:h,w:isNaN(w)?0:w});save();
 ["tn","tg","th","tw"].forEach(i=>$(i).value="");renderHours()};
$("tl").addEventListener("click",async e=>{
 const x=e.target.closest("[data-tx]"),k=e.target.closest("[data-te]"),t=e.target.closest("[data-tm]");
 if(x){S.tours=S.tours.filter(o=>String(o.id)!==x.dataset.tx);save();renderHours();return}
 /* a tájra koppintva kihúzható, ha már kifizették (újabb koppintásra visszaáll); szerkeszteni a ceruzával lehet */
 if(k){const r=S.tours.find(o=>String(o.id)===k.dataset.te);r.p=!r.p;save();renderHours();return}
 if(t){const r=S.tours.find(o=>String(o.id)===t.dataset.tm);
  const g=await askText("Napidíj, bruttó (Ft):",r.g||0);if(g===null)return;
  const h=await askText("Dolgozott órák:",r.h||0);if(h===null)return;
  const w=await askText("Órabér (Ft/h, üres = alap):",r.w||"");if(w===null)return;
  r.g=parseFloat(g)||0;r.h=parseFloat(h)||0;r.w=parseFloat(w)||0;save();renderHours()}
});
/* teljes nullázás: az órabér és az adózási beállítások megmaradnak */
$("rz").onclick=async()=>{
 if(!await ask("Biztosan nullázod a bérkalkulátort?\n\nA tájak törlődnek, az órabér megmarad."))return;
 S.tours=[];save();
 ["tn","tg","th","tw"].forEach(i=>$(i).value="");$("td").value=today();
 renderHours();toast("Bérkalkulátor nullázva");
};

/* ---- beosztás: heti munkaidő kézzel beírva (naponta két műszak), ebből napi óraszám és túlóra-egyenleg ----
   S.beo.w[a hét hétfője] = 7 nap, naponként [1. kezdés, 1. vég, 2. kezdés, 2. vég, maszek]; a maszek: "m" az egész nap, "m1" csak az 1., "m2" csak a 2. műszak; S.beo.from = a nullázás hete */
const BZ_NAP=["Hétfő","Kedd","Szerda","Csütörtök","Péntek","Szombat","Vasárnap"],BZ_R=["Hét","Kedd","Sze","Csüt","Pén","Szo","Vas"],BZ_ALAP=40*60;
const bzIso=d=>d.toLocaleDateString("sv-SE");
const bzMon=d=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x};
const bzAdd=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
/* ISO hétszám: a hét csütörtökje dönti el, melyik évhez tartozik */
const bzNo=m=>{const t=bzAdd(m,3),j=new Date(t.getFullYear(),0,4);return 1+Math.round((t-bzMon(j))/6048e5)};
/* "9", "9.30", "9:30", "930" -> percek; hibás vagy üres -> null */
const bzMin=v=>{v=String(v||"").trim();if(!v)return null;const m=/^(\d{1,2})(?:[.:,]?(\d{2}))?$/.exec(v);if(!m)return null;const h=+m[1],p=+(m[2]||0);return h>24||p>59?null:h*60+p};
let bzWk=bzMon(new Date());
const bzWeek=()=>S.beo.w[bzIso(bzWk)]||Array.from({length:7},()=>["","","",""]);
/* műszakok egy napra: [kezdet, vég] percben; ha a vég korábbi, mint a kezdet, éjfél utánra nyúlik */
/* a beírt műszakok [sorszám (0 vagy 1), kezdés perc, vég perc] alakban; az éjfélen átnyúló vég a következő napra kerül */
const bzShK=r=>[0,1].map(k=>[k,bzMin(r[2*k]),bzMin(r[2*k+1])]).filter(([,a,b])=>a!==null&&b!==null).map(([k,a,b])=>[k,a,b<=a?b+1440:b]);
const bzSh=r=>bzShK(r).map(([,a,b])=>[a,b]);
/* maszek-e a k. műszak (az egész napos jelölés mindkettőre vonatkozik) */
const bzMk=(r,k)=>r[4]==="m"||r[4]==="m"+(k+1);
/* a műszakok szövegesen, pl. „8–12 (maszek) · 14–22”; az idő nélkül maszeknak jelölt műszak csak „maszek”
   (pl. „maszek · 14–22”), az egész napos maszek jelzését a hívó teszi elé */
const bzTxt=r=>[0,1].map(k=>{const a=bzMin(r[2*k]),b=bzMin(r[2*k+1]),m=r[4]==="m"+(k+1);
 return a!==null&&b!==null?r[2*k]+"–"+r[2*k+1]+(m?" (maszek)":""):m?"maszek":""}).filter(Boolean).join(" · ");
/* hiba, ha a két műszak fedi egymást (pl. kétszer 8–16); ha csak összeérnek (8–12 és 12–16), az rendben van */
const bzFed=r=>{const s=bzSh(r);return s.length===2&&s[0][0]<s[1][1]&&s[1][0]<s[0][1]};
/* az aznapi percek; fedésnél az átfedő időt csak egyszer számoljuk */
const bzDay=r=>{const s=bzSh(r);return bzFed(r)?Math.max(s[0][1],s[1][1])-Math.min(s[0][0],s[1][0]):s.reduce((x,[a,b])=>x+b-a,0)};
const bzH=m=>String(Math.round(m/6)/10).replace(".",",");
/* a maszeknak jelölt műszakok órái nem számítanak bele a hétbe */
const bzWork=r=>{const s=bzShK(r),m=s.filter(([k])=>bzMk(r,k));return !m.length?bzDay(r):m.length===s.length?0:s.filter(([k])=>!bzMk(r,k)).reduce((x,[,a,b])=>x+b-a,0)};
const bzWMin=W=>W.reduce((s,r)=>s+bzWork(r),0);
const bzStore=W=>{if(W.some(r=>r.some(Boolean)))S.beo.w[bzIso(bzWk)]=W;else delete S.beo.w[bzIso(bzWk)];save();renderMa()};
/* a mai munkaidő a kezdőoldal címsorában, halványan (pl. „ma 8–14 · 16–22”); csak a kezdőoldalon látszik */
function renderMa(){
 if(navCur()==="v-ma")safe(renderHome);
 const d=new Date(),W=S.beo.w[bzIso(bzMon(d))],r=W&&W[(d.getDay()+6)%7];
 const t=r&&navCur()===home()?bzTxt(r):"",all=r&&r[4]==="m";
 $("tma").textContent=all&&navCur()===home()?("ma maszek "+t).trim():t?"ma "+t:"";
}
/* túlóra-egyenleg percben: minden hét beleszámít, amiben van beírt (nem maszek) műszak, az előre beírt jövő hetek is;
   a kitöltetlen hetek nem, a nullázás hetétől kezdve (a Bérkalkulátor is ezt mutatja) */
function bzCalc(){
 const het=Object.keys(S.beo.w).filter(k=>(!S.beo.from||k>=S.beo.from)&&bzWMin(S.beo.w[k])>0);
 return {het,m:het.reduce((s,k)=>s+bzWMin(S.beo.w[k])-BZ_ALAP,0)};
}
function bzTul(){
 const w=S.set.wage,{het,m}=bzCalc();
 $("bzt").textContent=bzH(m)+" óra";$("bzt").classList.toggle("neg",m<0);
 $("bzf").textContent=m<=0?"":w?`Ez kb. ${fm(m/60*w)} bruttó, ${fm(net(m/60*w))} nettó plusz bevétel a nullázás óta (${fm(w)}/óra, a Bérkalkulátor szerint).`:"Az összeghez add meg az órabért a Bérkalkulátorban.";
 $("bzg").textContent=`${het.length} kitöltött hét alapján (az előre beírtakkal együtt), heti 40 óra felett. A maszek műszakok nem számítanak bele.`+(S.beo.from?` A nullázás óta a ${S.beo.from.replace(/-/g,". ")}.-i héttől számol.`:"");
}
function renderBeo(){
 const W=bzWeek(),end=bzAdd(bzWk,6),t=today();
 $("bzw").textContent=`${bzWk.getFullYear()}. ${MS_HO[bzWk.getMonth()]} ${bzWk.getDate()}. – ${bzWk.getMonth()===end.getMonth()?"":MS_HO[end.getMonth()]+" "}${end.getDate()}.`;
 $("bzs").textContent=bzNo(bzWk)+". hét";
 $("bzd").innerHTML=BZ_NAP.map((n,i)=>{const d=bzAdd(bzWk,i),r=W[i],msz=r[4]==="m",mz=r[4]==="m1"?1:r[4]==="m2"?2:0,ml=msz?"maszek":mz?mz+". maszek":"";
  const inp=k=>`<input inputmode="decimal" autocomplete="off" data-d="${i}" data-k="${k}" value="${esc(r[k])}"${msz||mz===(k>>1)+1?' placeholder="maszek"':""} aria-label="${n}, ${["1. kezdés","1. vége","2. kezdés","2. vége"][k]}">`;
  return `<div class="day${bzIso(d)===t?" ma":""}${msz?" msz":""}${mz?" mz"+mz:""}${bzFed(r)?" hib":""}" data-day="${i}"><button class="dn" data-m="${i}" aria-pressed="${!!ml}" aria-label="${n}${ml?", "+ml:""}: koppints a maszek jelöléshez"><b>${BZ_R[i]}</b><span>${d.getMonth()+1}.${String(d.getDate()).padStart(2,"0")}.</span>${ml?`<em>${ml}</em>`:""}</button><div class="rub">${inp(0)}<i>–</i>${inp(1)}<i></i>${inp(2)}<i>–</i>${inp(3)}<b class="ora" data-o="${i}" aria-label="${n}, ledolgozott óra">${bzDay(r)?bzH(bzDay(r)):""}</b></div><p class="hm" role="alert">A két műszak fedi egymást. Nézd át, az átfedő időt csak egyszer számolom.</p></div>`}).join("");
 bzTul();
 safe(renderBeo2);
}
$("bzd").addEventListener("input",e=>{const i=e.target;if(!i.dataset.k)return;
 const W=bzWeek(),r=W[+i.dataset.d];r[+i.dataset.k]=i.value.trim();bzStore(W);
 $("bzd").querySelector(`.ora[data-o="${i.dataset.d}"]`).textContent=bzDay(r)?bzH(bzDay(r)):"";
 $("bzd").querySelector(`.day[data-day="${i.dataset.d}"]`).classList.toggle("hib",bzFed(r));
 bzTul();
});
/* a nap nevére koppintva körbe lehet léptetni a maszek jelölést: egész nap → csak az 1. műszak → csak a 2. → nincs;
   időt nem kell hozzá beírni (pl. délelőtt maszek, ismeretlen időben); a maszek órák a túlórába nem számítanak */
$("bzd").addEventListener("click",e=>{const b=e.target.closest("[data-m]");if(!b)return;
 const W=bzWeek(),r=W[+b.dataset.m],L=["","m","m1","m2"];
 const nx=L[(L.indexOf(r[4]||"")+1)%L.length];
 if(nx)r[4]=nx;else r.length=4;
 bzStore(W);renderBeo();
});
$("bzp").onclick=()=>{bzWk=bzAdd(bzWk,-7);renderBeo()};
$("bzn").onclick=()=>{bzWk=bzAdd(bzWk,7);renderBeo()};
$("bzm").onclick=()=>{bzWk=bzMon(new Date());renderBeo()};
/* nullázás (pl. negyedéves kifizetés után): a korábbi hetek kikerülnek a számolásból, a beírt adatok megmaradnak.
   Mivel a mostani hét folyamatosan beleszámít, külön megkérdezzük, hogy azt is kifizették-e: ha igen, a jövő héttel indul újra */
$("bzr").onclick=async()=>{
 if(!await ask("Biztosan nullázod a túlórát?\n\nA korábbi hetek kikerülnek a számolásból. A beírt adatok megmaradnak.","Nullázás"))return;
 const m=bzMon(new Date()),cur=S.beo.w[bzIso(m)];
 const is=!!cur&&bzWMin(cur)>0&&await dialog({msg:"A mostani hét túlórája is ki lett fizetve?\n\nHa igen, a számolás a jövő héttel indul újra. Ha nem, a mostani hét még beleszámít.",ok:"Igen, az is",no:"Nem, az még számít"})===true;
 S.beo.from=bzIso(is?bzAdd(m,7):m);save();bzTul();toast("Túlóra nullázva");
};
/* a hét műszakai egy .ics fájlba; az azonosító (UID) állandó, így az újra betöltött hét a régi bejegyzést frissíti, nem duplázza */
$("bzi").onclick=()=>{
 const p=n=>String(n).padStart(2,"0"),st=(d,m)=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate(),0,m);return `${x.getFullYear()}${p(x.getMonth()+1)}${p(x.getDate())}T${p(x.getHours())}${p(x.getMinutes())}00`};
 const now=new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z",ev=[];
 bzWeek().forEach((r,i)=>bzShK(r).forEach(([k,a,b])=>{const d=bzAdd(bzWk,i);
  ev.push(["BEGIN:VEVENT",`UID:pt-beo-${bzIso(d)}-${k+1}@pocket-theatre`,`DTSTAMP:${now}`,`DTSTART:${st(d,a)}`,`DTEND:${st(d,b)}`,bzMk(r,k)?"SUMMARY:Maszek":"SUMMARY:Munka","END:VEVENT"].join("\r\n"))}));
 if(!ev.length){toast("Ezen a héten nincs beírt műszak");return}
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Pocket Theatre//Beosztas//HU","CALSCALE:GREGORIAN"].concat(ev,"END:VCALENDAR").join("\r\n")+"\r\n"],{type:"text/calendar"}));
 a.download=`beosztas-${bzIso(bzWk)}.ics`;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),10000);
};
/* ---- push értesítések: a jövőbeli értesítések (időpont + szöveg) a push szerverre mennek,
   és az akkor is szól, ha az app zárva van. Alapból ki van kapcsolva, fajtánként a Beállításokban kapcsolható. ---- */
const PUSH_URL="https://pocket-theatre-push.pocket-theatre.workers.dev",PUSH_KEY="BAT6oDpPP4pLZ7zJ0_1msEaM4iD0T637lT8NeLtiZH2OqBPczyGmBGq4T_Nf3zL-5wFR1Gb_3APFcMQzU0nP0Ls";
const puSave=()=>{try{localStorage.setItem(PK,JSON.stringify(PU))}catch(e){}};
const puAny=()=>!!(PU.n||PU.t||PU.b);
const puOk=()=>"serviceWorker" in navigator&&"PushManager" in window&&!!window.Notification;
const puRnd=()=>[...crypto.getRandomValues(new Uint8Array(24))].map(b=>b.toString(16).padStart(2,"0")).join("");
const puKey=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
/* a következő 60 nap értesítései (legfeljebb 300) */
function puItems(){
 const now=Date.now(),max=now+60*864e5,o=[];
 const add=(at,b,tag)=>{if(at>now+30e3&&at<max)o.push({at,b,tag})};
 if(PU.n)S.notes.forEach(n=>{if(n.i&&!n.d&&n.r)add(Date.parse(n.r),noteMsg(n),"n"+n.id)});
 /* tájak: előző nap 18:00, aznap 7:00, és ha van indulási idő, 1 órával indulás előtt */
 if(PU.t)S.shows.forEach(s=>{if(!s.d)return;const [e1,e2]=tajIdo(s);add(e1,tajMsg(s,false),"t"+s.id);add(e2,tajMsg(s,true),"t"+s.id);
  const im=bzMin(s.t);if(im!==null){const d=new Date(s.d+"T00:00");d.setHours(0,im-60,0,0);add(d.getTime(),"1 óra múlva indulás: "+s.n+(s.v?" ("+s.v+")":"")+".","t"+s.id+"i")}});
 /* beosztás: a műszakos nap előtti este 20:00-kor („Holnap munka: 8–14 · 16–22”), és műszakonként 1,5 órával a kezdés előtt */
 if(PU.b)Object.keys(S.beo.w).forEach(k=>(S.beo.w[k]||[]).forEach((r,i)=>{
  if(!Array.isArray(r))return;
  const p=bzTxt(r),all=r[4]==="m";if(!p&&!all)return;
  /* „Holnap munka: 8–14”, „Holnap maszek: 8–14”, vegyes napon „Holnap: 8–12 (maszek) · 14–22” vagy „Holnap: maszek · 14–22” */
  const t=all?"maszek"+(p?": "+p:""):/maszek/.test(p)?": "+p:"munka: "+p;
  const d0=bzAdd(new Date(k+"T00:00"),i),e=bzAdd(d0,-1);e.setHours(20,0,0,0);
  add(e.getTime(),"Holnap"+(t[0]===":"?"":" ")+t,"b"+k+i);
  /* műszakonként 1,5 órával a kezdés előtt */
  bzShK(r).forEach(([kk,a])=>{const d=new Date(d0);d.setHours(0,a-90,0,0);
   add(d.getTime(),"1,5 óra múlva "+(bzMk(r,kk)?"maszek":"kezdés")+": "+r[2*kk]+"–"+r[2*kk+1],"b"+k+i+"k"+kk)});
 }));
 /* negyedéves túlóra: 3 hónappal az utolsó nullázás (vagy az első beírt hét) után 9:00-kor, utána havonta, amíg nincs nullázva */
 if(PU.b){const ks=Object.keys(S.beo.w).sort(),base=S.beo.from||ks[0];
  if(base){const d=new Date(base+"T09:00");d.setMonth(d.getMonth()+3);while(d.getTime()<now)d.setMonth(d.getMonth()+1);
   const {m}=bzCalc();add(d.getTime(),`Túlóra-egyenleg: ${m>0?"+":""}${bzH(m)} óra. Ha kifizették, nullázd a Beosztásban.`,"bq")}}
 return o.sort((a,b)=>a.at-b.at).slice(0,300);
}
/* feliratkozás (ha még nincs) és a lista elküldése, ha változott */
async function puSync(force){
 if(!puAny()||!PU.id||!puOk()||Notification.permission!=="granted")return;
 const reg=await navigator.serviceWorker.ready;
 const sub=(await reg.pushManager.getSubscription())||(await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:puKey(PUSH_KEY)}));
 const items=puItems(),sj=sub.toJSON(),h=await sha256(JSON.stringify([sj,items]));
 if(!force&&h===PU.h&&PU.sub===sub.endpoint)return;
 const r=await fetch(PUSH_URL+"/sync",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:PU.id,sec:PU.sec,sub:sj,items})});
 if(!r.ok)throw new Error("szerver "+r.status);
 PU.h=h;PU.sub=sub.endpoint;puSave();
}
async function puOff(){
 const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();
 if(PU.id)await fetch(PUSH_URL+"/off",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:PU.id,sec:PU.sec})});
 if(sub)await sub.unsubscribe();
 delete PU.h;delete PU.sub;puSave();
}
let puT=0;
const puLater=()=>{clearTimeout(puT);if(puAny())puT=setTimeout(()=>puSync().catch(()=>{}),2500)};
function renderPush(){setTimeout(()=>{if($("sx")&&$("sx").dataset.init)renderSet2()},0);
 const ok=puOk(),den=ok&&Notification.permission==="denied";
 document.querySelectorAll("[data-pu]").forEach(c=>{c.checked=!!PU[c.dataset.pu];c.disabled=!ok});
 $("pst").textContent=!ok?"Ezen az eszközön nem érhető el. iPhone-on csak a főképernyőre tett appban működik (iOS 16.4 vagy újabb).":
  den?"Az értesítések le vannak tiltva ennek az appnak a telefon beállításaiban.":
  puAny()&&PU.sub?"Bekapcsolva: akkor is jön értesítés, ha az app zárva van. Ehhez a bekapcsolt fajták időpontja és szövege a push szerverre kerül.":
  "Alapból kikapcsolva. Bekapcsolás után akkor is jön értesítés, ha az app zárva van; ehhez a bekapcsolt fajták időpontja és szövege a push szerverre kerül.";
}
document.querySelectorAll("[data-pu]").forEach(c=>c.onchange=async()=>{
 const k=c.dataset.pu,was=PU[k];
 if(c.checked){
  /* az engedélykérésnek közvetlenül a koppintásra kell jönnie (iPhone) */
  const p=Notification.permission==="granted"?"granted":await Notification.requestPermission();
  if(p!=="granted"){c.checked=false;renderPush();toast("Az értesítések nincsenek engedélyezve");return}
  if(!PU.id){PU.id=puRnd();PU.sec=puRnd()}
 }
 PU[k]=c.checked;puSave();
 try{if(puAny())await puSync(true);else await puOff();toast(c.checked?"Bekapcsolva":"Kikapcsolva")}
 catch(e){PU[k]=was;puSave();toast("Nem sikerült elérni az értesítési szervert")}
 renderPush();
});
safe(renderPush);
puHook=puLater;
if(puAny())setTimeout(()=>puSync().catch(()=>{}),3000);

/* ---- Ma: kezdőlap csempékkel. Mindegyik csempe egy kérdésre felel: mikor dolgozom ma, mennyi a túlórám,
   mi megy ma este, mikor van a következő táj; alul gyors elérés. Csempére koppintva a hozzá tartozó oldal nyílik. ---- */
const HU_NAP=["vasárnap","hétfő","kedd","szerda","csütörtök","péntek","szombat"];
const miIco=id=>{const m=document.querySelector(`.mi[data-go="${id}"] svg`);return m?m.outerHTML:""};
/* a kezdőlapon alapból a Nagyszínház mai műsora látszik; "" = minden színpad */
/* a Ma oldal négy gyorsgombja; alapból Remote, DMX, Színpad, Gépállás */
const QK_NEV={"v-console":"Remote","v-calc":"Számoló","v-free":"Szabad DMX","v-shows":"Előadások","v-notes":"Jegyzetek"};
function quickIds(){const q=S.set.quick;return Array.isArray(q)&&q.length===4&&q.every(k=>SLOT_NEV[k]&&k!=="v-ma")?q.slice():["v-console","v-dmx","v-rig","v-gep"]}
/* széles képernyőn: az egész hét egy sávban és a műsor következő 3 előadása */
function homeWide(){
 const d=new Date(),mon=bzMon(d),W=S.beo.w[bzIso(mon)]||[],td=today();let sum=0;
 const days=BZ_RV.map((n,i)=>{const x=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+i),r=W[i],sh=r?bzShK(r):[];
  const lab=sh.length?sh.map(([k])=>`<span class="sp2${bzMk(r,k)?" m":""}">${esc(r[2*k])}–${esc(r[2*k+1])}</span>`).join(""):r&&r[4]==="m"?'<span class="sp2 m">maszek</span>':'<span class="sp2 fr">szabad</span>';
  return `<div class="wd${bzIso(x)===td?" today":""}">${n}<b>${x.getDate()}</b>${lab}</div>`}).join("");
 try{sum=bzWMin(W)/60}catch(e){}
 let L=[];if(MU){const sz=maSzGet();(MU.szinpadok[sz]||[]).forEach(t=>{if(t.cim&&t.datum>td)L.push(t)});L.sort((a,b)=>(a.datum+(a.kezdes||"")).localeCompare(b.datum+(b.kezdes||"")));L=L.slice(0,3)}
 const ev=L.map(t=>{const x=new Date(t.datum+"T12:00"),pr=/premier|bemutat/i.test(t.megjegyzes||"");return `<div class="wr${pr?" prem":""}"><div class="dd"><i>${MS_RN[x.getDay()]}</i><b>${x.getDate()}</b></div><div class="x"><b>${esc(t.cim)}</b><span>${esc([t.alcim,t.megjegyzes].filter(Boolean).join(" · "))}</span></div><span class="tm">${esc(t.kezdes||"")}</span></div>`}).join("");
 return `<button class="w wide wonly wweek" data-go="v-beo"><span class="k">${miIco("v-beo")}Ez a hét${sum?" · "+bzH(sum*60)+" óra":""}</span><div class="wdays">${days}</div></button>
  ${ev?`<button class="w wide wonly wlist" data-go="v-musor"><span class="k">${miIco("v-musor")}Műsor · következő napok</span>${ev}</button>`:""}`;
}
function maSzGet(){return S.set.maSz||"Nagyszínház"}
function renderHome(){
 const d=new Date(),td=today(),now=d.getHours()*60+d.getMinutes();
 const nap=HU_NAP[d.getDay()],cap=nap[0].toUpperCase()+nap.slice(1);
 const datum=MS_HO[d.getMonth()][0].toUpperCase()+MS_HO[d.getMonth()].slice(1)+" "+d.getDate()+".";
 /* mai munka a Beosztásból */
 const W=S.beo.w[bzIso(bzMon(d))],r=W&&W[(d.getDay()+6)%7];
 let mBig="–",mSub="nincs beírva";
 if(r){const sh=bzShK(r),txt=k=>r[2*k]+"–"+r[2*k+1],work=sh.filter(([k])=>!bzMk(r,k)),mz=sh.filter(([k])=>bzMk(r,k));
  if(work.length){mBig=txt(work[0][0]);const o=[...work.slice(1).map(([k])=>txt(k)),...mz.map(([k])=>txt(k)+" maszek")];mSub=o.length?(mz.length&&mz[0][1]<work[0][1]?"előtte ":"és ")+o.join(", "):"munka"}
  else if(mz.length||r[4]==="m"){mBig="maszek";mSub=mz.length?mz.map(([k])=>txt(k)).join(", "):"egész nap"}
  else if(r[4]&&r[4].startsWith("m")){mBig="maszek";mSub=""}
  else mSub="szabadnap"}
 /* ha ma nincs munka: a legközelebbi műszak, kicsiben a csempe alján */
 let mNext="";
 if(!r||mBig==="–"||mSub==="szabadnap"){for(let k=1;k<=60&&!mNext;k++){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()+k),W2=S.beo.w[bzIso(bzMon(x))],r2=W2&&W2[(x.getDay()+6)%7];if(!r2)continue;
  const sh=bzShK(r2);if(!sh.length)continue;const [k0]=sh[0];
  mNext=`${k===1?"holnap":BZ_RV[(x.getDay()+6)%7]+" "+MS_HO[x.getMonth()].slice(0,3)+". "+x.getDate()+"."} ${r2[2*k0]}–${r2[2*k0+1]}${bzMk(r2,k0)?" maszek":""}`}}
 /* túlóra-egyenleg (perc) */
 const {m}=bzCalc(),tul=(m>0?"+":"")+bzH(m),C=2*Math.PI*36,fr=Math.max(.04,Math.min(1,Math.abs(m)/(40*60)));
 /* ma este: a következő mai előadás (ha már mind elkezdődött, a legutolsó) */
 const maSz=maSzGet(),T=msMai().filter(t=>!maSz||t.sz===maSz).sort((a,b)=>(a.kezdes||"").localeCompare(b.kezdes||"")),tm=t=>bzMin(t.kezdes)??-1;
 const ev=T.find(t=>tm(t)>=now)||T[T.length-1];
 /* következő táj */
 const nx=S.shows.filter(s=>s.d&&s.d>=td).sort((a,b)=>(a.d+(a.t||"")).localeCompare(b.d+(b.t||"")))[0];
 let tajW="";
 if(nx){const nd=Math.round((new Date(nx.d+"T00:00")-new Date(td+"T00:00"))/864e5),dd=new Date(nx.d+"T00:00");
  const mikor=nd===0?"ma":nd===1?"holnap":nd+" nap múlva";
  tajW=`<button class="w wide" data-go="v-shows"><div class="wh"><span class="k">${miIco("v-shows")}Következő táj</span><span class="chip">${mikor}</span></div>
   <div class="ttl">${esc(nx.v||nx.n)}</div><div class="s">${esc(nx.v?nx.n+" · ":"")}${HU_NAP[dd.getDay()]}, ${MS_HO[dd.getMonth()]} ${dd.getDate()}.${nx.t?" · indulás "+esc(nx.t):""}</div></button>`}
 const estW=ev?`<button class="w wide dark" data-go="v-musor"><span class="k">${miIco("v-musor")}Ma${tm(ev)>=17*60?" este":""} · ${esc(MS_ROV[ev.sz]||ev.sz)}</span><div class="ttl">${esc(ev.cim)}</div>
   <div class="s">${esc(ev.kezdes||"")}${T.length>1?` · ${T.length-1} további előadás ma`:""}</div></button>`
  :`<button class="w wide dark" data-go="v-musor"><span class="k">${miIco("v-musor")}Ma${maSz?" · "+esc(MS_ROV[maSz]||maSz):""}</span><div class="ttl">Ma nincs előadás</div><div class="s">${(()=>{if(!MU)return "A műsor a Műsor fülön";let b=null;Object.keys(MU.szinpadok).forEach(sz=>{if(maSz&&sz!==maSz)return;MU.szinpadok[sz].forEach(t=>{if(t.cim&&t.datum>td&&(!b||t.datum+(t.kezdes||"")<b.datum+(b.kezdes||"")))b=Object.assign({sz},t)})});
   if(!b)return "A műsor a Műsor fülön";const x=new Date(b.datum+"T12:00");return "Következő: "+esc(b.cim)+" · "+HU_NAP[x.getDay()]+", "+MS_HO[x.getMonth()]+" "+x.getDate()+"."+(b.kezdes?" · "+esc(b.kezdes):"")+(maSz?"":" · "+esc(MS_ROV[b.sz]||b.sz))})()}</div></button>`;
 const Q=quickIds().map(g=>[g,QK_NEV[g]||SLOT_NEV[g]||TT[g]]);
 $("mab").innerHTML=`<div class="hd"><span>${cap}</span><b>${datum}</b></div>
  <div class="gridw">
   <button class="w" data-go="v-beo"><span class="k">${miIco("v-beo")}Munka ma</span><div class="num">${esc(mBig)}</div><div class="s">${esc(mSub)}</div>${mNext?`<div class="nx2">Következő: ${esc(mNext)}</div>`:""}</button>
   <button class="w" data-go="v-beo"><span class="k">${SVG("i-sliders","i")}Túlóra</span>
    <div class="ring"><svg viewBox="0 0 86 86"><circle cx="43" cy="43" r="36" class="rt"/><circle cx="43" cy="43" r="36" class="rv${m<0?" neg":""}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C*(1-fr)).toFixed(1)}" transform="rotate(-90 43 43)"/></svg><b>${tul}</b></div></button>
   ${estW}${homeWide()}${tajW}
  </div>
  <div class="quick">${Q.map(([g,n])=>`<button data-go="${g}"><i>${miIco(g)}</i>${n}</button>`).join("")}</div>`;
}

/* ---- Beosztás (új felület): hét, két csempe, napok kártyán; napra koppintva szerkesztő lap; Túlóra aloldal ---- */
const BZ_RV=["H","K","Sze","Cs","P","Szo","V"],BZ_NAPN=["Hétfő","Kedd","Szerda","Csütörtök","Péntek","Szombat","Vasárnap"];
const bzHo=d=>MS_HO[d.getMonth()];
const subHead=t=>`<div class="pt sub"><button class="rb" data-subback aria-label="Vissza">${SVG("i-back")}</button><b>${t}</b></div>`;
document.addEventListener("click",e=>{if(e.target.closest("[data-subback]"))subBack()});
/* negyedévek: a fordulópontok mindig elseje (november, február, május, augusztus); a hetek a hétfőjük szerint tartoznak egy negyedévhez */
let bzQo=false;
function bzQStart(d){const y=d.getFullYear(),m=d.getMonth(),L=[[y,10],[y,7],[y,4],[y,1],[y-1,10]].find(([yy,mm])=>new Date(yy,mm,1)<=new Date(y,m,d.getDate()));return new Date(L[0],L[1],1)}
function bzQHtml(w){
 const Q={};Object.keys(S.beo.w).forEach(k=>{const v=bzWMin(S.beo.w[k]);if(v<=0)return;const q=bzIso(bzQStart(new Date(k+"T12:00")));(Q[q]=Q[q]||{m:0,n:0});Q[q].m+=v-BZ_ALAP;Q[q].n++});
 const cur=bzIso(bzQStart(new Date())),ks=Object.keys(Q).sort().reverse();if(!ks.length)return "";
 const nm=q=>{const a=new Date(q+"T12:00"),b=new Date(a.getFullYear(),a.getMonth()+3,0);return `${a.getFullYear()}. ${MS_HO[a.getMonth()].slice(0,3)}. 1. – ${b.getFullYear()!==a.getFullYear()?b.getFullYear()+". ":""}${MS_HO[b.getMonth()].slice(0,3)}. ${b.getDate()}.`};
 const row=q=>{const {m,n}=Q[q],mt=m/60;return `<div class="qr${q===cur?" cur":""}">${q<cur?`<button class="qdel" data-bzqd="${q}" aria-label="Negyedév törlése">${SVG("i-trash")}</button>`:""}<div class="tx"><b>${q===cur?"Ez a negyedév":nm(q)}</b><span>${q===cur?nm(q)+" · ":""}${n} hét</span></div><div class="am" style="color:${m<0?"#ff9f0a":"var(--wacc)"}">${(m>0?"+":"")+bzH(m)} ó${w&&m>0?`<small>≈ ${fm(mt*w)}</small>`:""}</div></div>`};
 const past=ks.filter(q=>q<cur);
 return `<div class="qcard">${Q[cur]?row(cur):""}</div>${past.length?`<button class="pd${bzQo?" op":""}" data-bzq>${SVG("i-chev")}Lezárt negyedévek · ${past.length}</button>${bzQo?`<div class="qcard">${past.map(row).join("")}</div>`:""}`:""}`;
}
function renderBeo2(){
 const X=$("bzx");if(!X)return;
 const {het,m}=bzCalc(),w=S.set.wage;
 if(PG["v-beo"]==="tul"){
  const mt=m/60,val=(m>0?"+":"")+bzH(m);
  const ks=het.slice().sort().slice(-8),vals=ks.map(k=>(bzWMin(S.beo.w[k])-BZ_ALAP)/60),mx=Math.max(8,...vals.map(Math.abs));
  const cur=bzIso(bzMon(new Date()));
  const bars=ks.map((k,i)=>{const v=vals[i],h=Math.abs(v)/mx*50;return `<div title="${bzH(v*60)} óra">${v>=0?`<i class="${k===cur?"c":""}" style="bottom:50%;height:${Math.max(h,1.5)}%"></i>`:`<i class="n" style="top:50%;height:${h}%"></i>`}</div>`}).join("");
  const lab=ks.map((k,i)=>{const d=new Date(k+"T12:00");return `<span>${i===0||d.getDate()<8?bzHo(d).slice(0,3)+" ":""}${d.getDate()}</span>`}).join("");
  X.innerHTML=subHead("Túlóra")+`<div class="tulh"><div class="s1">Egyenleg</div><div class="big2" style="color:${m<0?"#ff9f0a":"var(--wacc)"}">${val} óra</div>
   ${w&&m>0?`<div class="s2">≈ ${fm(mt*w)} bruttó · ${fm(net(mt*w))} nettó</div>`:w?"":`<div class="s2">Az összeghez add meg az órabért a Bér oldalon.</div>`}
   <div class="s3">${het.length} kitöltött hét${S.beo.from?", "+S.beo.from.replace(/-/g,". ")+". óta":""} · heti 40 óra felett · a maszek nem számít</div></div>
   ${ks.length?`<div class="w wide" style="margin-top:16px;min-height:0"><span class="k">Hetente</span><div class="bars">${bars}</div><div class="bl">${lab}</div></div>`:""}
   ${bzQHtml(w)}
   <p class="msft">Túlóra-ciklus: negyedévente, mindig elsején fordul – november 1., február 1., május 1., augusztus 1.</p>
`;
  return;
 }
 const end=bzAdd(bzWk,6),W=bzWeek(),wm=bzWMin(W),t=today();
 const days=W.map((r,i)=>{const d=bzAdd(bzWk,i),iso=bzIso(d),sh=bzShK(r);
  let chips=sh.map(([k])=>`<span class="sp${bzMk(r,k)?" m":""}">${esc(r[2*k])}–${esc(r[2*k+1])}${bzMk(r,k)?"<small>maszek</small>":""}</span>`).join("");
  /* idő nélkül jelölt maszek */
  [0,1].forEach(k=>{if(r[4]==="m"+(k+1)&&!sh.some(([kk])=>kk===k))chips=(k===0?`<span class="sp m">maszek</span>`+chips:chips+`<span class="sp m">maszek</span>`)});
  if(!sh.length&&r[4]==="m")chips=`<span class="sp m">maszek</span>`;
  const hr=bzDay(r);
  return `<button class="dr${iso===t?" today":""}${bzFed(r)?" hib":""}" data-bzday="${i}"><div class="dn"><b>${BZ_RV[i]}</b><i>${d.getDate()}</i></div><div class="sh2">${chips||'<span class="free">szabad</span>'}</div><span class="hr">${hr?bzH(hr):""}</span></button>`}).join("");
 const fel=wm-BZ_ALAP;
 X.innerHTML=`<div class="wsw"><button class="rb" data-bzw="-7" aria-label="Előző hét">${SVG("i-back")}</button><button class="mid" data-bzw="0"><b>${bzNo(bzWk)}. hét</b><span>${bzHo(bzWk)} ${bzWk.getDate()} – ${bzWk.getMonth()===end.getMonth()?"":bzHo(end)+" "}${end.getDate()}.</span></button><button class="rb" data-bzw="7" aria-label="Következő hét">${SVG("i-chev")}</button></div>
  <div class="two"><button class="w"><span class="k">Ez a hét</span><div class="num">${bzH(wm)} ó</div><div class="s">${wm?bzH(Math.abs(fel))+" óra 40 "+(fel>=0?"felett":"alatt"):"nincs beírva"}</div></button>
   <button class="w" data-bztul><span class="k">Túlóra-egyenleg</span><div class="num" style="color:${m<0?"#ff9f0a":"var(--wacc)"}">${(m>0?"+":"")+bzH(m)} ó</div><div class="s">${w&&m>0?"≈ "+fm(m/60*w)+" bruttó":"a részletekért koppints"}</div></button></div>
  <div class="days">${days}</div>
  <p class="msft">Koppints egy napra a műszakok beírásához.</p>`;
}
PGR["v-beo"]=renderBeo2;
ACTF.beoIcs=()=>$("bzi").click();
$("bzx").addEventListener("click",e=>{
 const b=e.target.closest("[data-bzw],[data-bzday],[data-bztul],[data-bzreset],[data-bzq],[data-bzqd]");if(!b)return;
 /* lezárt negyedév törlése: a beleeső hetek (hétfő szerint) műszakai törlődnek, előtte rákérdez */
 if(b.dataset.bzqd){const q=b.dataset.bzqd,a=new Date(q+"T12:00"),e2=new Date(a.getFullYear(),a.getMonth()+3,0),ks=Object.keys(S.beo.w).filter(k=>bzIso(bzQStart(new Date(k+"T12:00")))===q);
  ask(`Biztosan törlöd ezt a negyedévet?

${a.getFullYear()}. ${MS_HO[a.getMonth()]} 1. – ${MS_HO[e2.getMonth()]} ${e2.getDate()}.
${ks.length} hét beírt műszakai törlődnek, és kikerülnek a túlórából.`,"Törlés").then(ok=>{if(!ok)return;ks.forEach(k=>delete S.beo.w[k]);save();bzTul();renderBeo2();toast("Negyedév törölve")});return}
 if(b.dataset.bzw!==undefined){const v=+b.dataset.bzw;bzWk=v?bzAdd(bzWk,v):bzMon(new Date());renderBeo();return}
 if(b.dataset.bztul!==undefined){subOpen("v-beo","tul");return}
 if(b.dataset.bzq!==undefined){bzQo=!bzQo;renderBeo2();return}
 if(b.dataset.bzreset!==undefined){$("bzr").click();return}
 bzDaySheet(+b.dataset.bzday);
});
/* egy nap szerkesztése: két műszak, mindkettőnél Munka/Maszek kapcsoló; maszekhoz idő sem kell */
function bzDaySheet(i){
 const d=bzAdd(bzWk,i),W=bzWeek(),r=W[i].slice(),mz=[r[4]==="m"||r[4]==="m1",r[4]==="m"||r[4]==="m2"];
 const blk=k=>`<div class="shf"><div class="h"><span>${k+1}. műszak</span><span class="seg3"><b class="${mz[k]?"":"on"}" data-mz="${k}:0">Munka</b><b class="${mz[k]?"on m":""}" data-mz="${k}:1">Maszek</b></span></div>
  <div class="tms"><input inputmode="decimal" autocomplete="off" data-k="${2*k}" value="${esc(r[2*k]||"")}" placeholder="kezdés"><i>–</i><input inputmode="decimal" autocomplete="off" data-k="${2*k+1}" value="${esc(r[2*k+1]||"")}" placeholder="vége"></div></div>`;
 const tot=B=>{const x=B.querySelectorAll(".tms input"),rr=[...x].map(v=>v.value.trim());rr[4]=mz[0]&&mz[1]?"m":mz[0]?"m1":mz[1]?"m2":"";
  const wk=bzWork(rr),mzm=bzDay(rr)-wk;B.querySelector(".tot").innerHTML=(bzFed(rr)?'<span style="color:#ff3b30">A két műszak fedi egymást</span>':"<span>Egész órát (9) vagy percet is írhatsz (9.30)</span>")+`<span><b>${bzH(wk)} óra</b> munka${mzm>0?" · "+bzH(mzm)+" maszek":""}</span>`;return rr};
 sheet({title:`${BZ_NAPN[i]}, ${bzHo(d).slice(0,3)}. ${d.getDate()}.`,right:"Kész",
  body:blk(0)+blk(1)+'<div class="tot"></div>',
  onOpen:B=>{tot(B);B.addEventListener("input",()=>tot(B));B.addEventListener("click",e=>{const t=e.target.closest("[data-mz]");if(!t)return;const [k,v]=t.dataset.mz.split(":").map(Number);mz[k]=!!v;
    t.parentNode.querySelectorAll("b").forEach((x,j)=>{x.className=j===v?(v?"on m":"on"):""});tot(B)})},
  onRight:B=>{const rr=tot(B);const W2=bzWeek();W2[i]=rr[4]?rr:rr.slice(0,4);bzStore(W2);renderBeo()}});
}

/* ---- Web Remote (új felület): mentett pultok kártyákon, egyszeri csatlakozás, Hibakereső; csatlakozva sötét nézet ---- */
function renderKon(){
 const X=$("kx");if(!X)return;
 const last=S.set.lastRem;
 if(!X.dataset.init){X.dataset.init=1;
  X.innerHTML=`<div id="klive"></div><div class="hint">${SVG("i-wifi")}Előbb csatlakozz a pult wifijéhez</div><div id="kcards"></div>
   <div class="sh" style="margin-top:12px"><span>Egyszeri csatlakozás</span><span style="font-weight:500">próbához: demo</span></div>
   <div class="once"><input id="ip2" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="IP cím"><button data-kgo>Megnyitás</button></div>
   <div class="sh"><span>Hibakereső</span></div>
   <div class="hk"><div class="hkt">Melyik áramkör nem jön? Megmutatja, mely gépeket érdemes tesztelni.</div><div id="hkmount"></div></div>`;
  /* a régi Hibakereső mezője és találatai átköltöznek (a figyelőik megmaradnak) */
  const old=$("hk").closest(".card");[...old.querySelectorAll("[data-tlock],[data-tbody]")].forEach(n=>$("hkmount").appendChild(n));
  $("hk").placeholder="pl. 56 vagy Ch56";
  /* a csatlakozott nézet felső sávja */
  $("rm").insertAdjacentHTML("afterbegin",`<div class="lb"><button class="rb" data-rmback aria-label="Kicsinyítés">${SVG("i-back")}</button><div class="tx"><b><i></i><span id="rmn"></span></b><span id="rmi"></span></div><button class="rb" data-rmext aria-label="Új lapon">${SVG("i-ext")}</button></div>`);
  document.body.appendChild($("rm"));
  /* a Drive mentési figyelmeztetés a Ma oldalra kerül */
  $("v-ma").append($("gdk"));$("gdk").insertAdjacentHTML("afterbegin",`<span class="gdi">${SVG("i-cloud")}</span>`);
 }
 $("klive").innerHTML=document.body.classList.contains("rmmin")?`<div class="live"><span class="k"><i class="dot"></i>Csatlakozva · a háttérben fut</span><b>${esc($("rmn").textContent||"Remote")}</b><span class="ip">${esc($("rmi").textContent||"")}</span><div class="b2"><button class="op" data-klopen>Megnyitás</button><button class="cl" data-klclose>Bezárás</button></div></div>`:"";
 $("kcards").innerHTML=S.venues.map((v,i)=>`<div class="rc${v.ip===last?" last":""}" data-kv="${i}"><div class="tx"><b>${esc(v.n)}</b><span>${esc(v.ip)}</span></div><button class="nt" data-knt="${i}" aria-label="Új lapon">${SVG("i-ext")}</button><button class="go" data-kc="${i}">Csatlakozás</button></div>`).join("")
  ||`<div class="rc"><div class="tx"><b>Még nincs mentett pult</b><span>A + gombbal veheted fel</span></div></div>`;
}
function venueSheet(i){
 const v=i>=0?S.venues[i]:{n:"",ip:""};
 sheet({title:i>=0?"Remote szerkesztése":"Új remote",right:"Mentés",
  body:`<div class="fl"><div><label>Név</label><input data-vf="n" value="${esc(v.n)}" placeholder="pl. Padlásszínház"></div><div><label>IP cím</label><input data-vf="ip" class="mono" value="${esc(v.ip)}" inputmode="url" autocapitalize="off" placeholder="192.168.1.20"></div></div>
   <div class="note">Porttal is megadható, pl. 192.168.1.20:8080. Egy kártyát hosszan nyomva szerkesztheted vagy törölheted.</div>${i>=0?'<button class="btn2 red" data-vdel>Törlés</button>':""}`,
  onOpen:B=>{setTimeout(()=>B.querySelector('[data-vf="n"]').focus(),350);const d=B.querySelector("[data-vdel]");if(d)d.onclick=async()=>{if(!await ask("Biztosan törlöd a(z) „"+v.n+"” mentett remote-ot?","Törlés"))return;S.venues.splice(i,1);save();renderVenues();sheetClose()}},
  onRight:B=>{const n=B.querySelector('[data-vf="n"]').value.trim(),ip=B.querySelector('[data-vf="ip"]').value.trim();if(!n||!ip){toast("Név és IP kell");return false}
   if(i>=0){S.venues[i]={n,ip}}else S.venues.push({n,ip});save();renderVenues()}});
}
ACTF.remAdd=()=>venueSheet(-1);
let kPress=null,kLong=false;
$("kx").addEventListener("pointerdown",e=>{const c=e.target.closest(".rc[data-kv]");if(!c)return;kLong=false;kPress=setTimeout(()=>{kLong=true;venueSheet(+c.dataset.kv)},550)});
["pointerup","pointercancel","pointerleave","pointermove"].forEach(t=>$("kx").addEventListener(t,e=>{if(t==="pointermove"&&Math.abs(e.movementY)<4)return;clearTimeout(kPress)}));
$("kx").addEventListener("click",e=>{
 if(e.target.closest("[data-klopen]")){rmOpen();return}
 if(e.target.closest("[data-klclose]")){$("rmx").click();return}
 if(kLong){kLong=false;e.preventDefault();return}
 const b=e.target.closest("[data-kc],[data-knt],[data-kgo]");if(!b)return;
 if(b.dataset.kgo!==undefined){const ip=$("ip2").value.trim();$("ip").value=ip;conn(ip);return}
 const v=S.venues[+(b.dataset.kc||b.dataset.knt)];if(!v)return;
 if(b.dataset.knt!==undefined){const u=url(v.ip);if(u)window.open(u,"_blank");return}
 $("ip").value=v.ip;conn(v.ip);
});
$("ip2").addEventListener("keydown",e=>{if(e.key==="Enter")$("kx").querySelector("[data-kgo]").click()});
document.addEventListener("click",e=>{
 if(e.target.closest("[data-rmback]"))rmMin();
 else if(e.target.closest("[data-rmext]")){const u=cur.toLowerCase()==="demo"?"":url(cur);u?window.open(u,"_blank"):toast("A demót nem lehet új lapon megnyitni")}
 else if(e.target.closest("[data-rmfull]"))setFull(!$("rm").classList.contains("full"));
});

/* ---- DMX (új felület): nagy cím, bekapcsolt kapcsolók címkékben, valódi DIP-kapcsolóra hasonlító sor ---- */
function renderDmx2(){
 const X=$("dx");if(!X)return;
 const dir=S.dd==="up"?"up":"down";
 if(!X.dataset.init){X.dataset.init=1;
  X.innerHTML=`<div class="hint">DIP kapcsoló · 9 kapcsoló, cím 0–511</div>
   <div class="addr"><span class="k"><span>DMX cím</span><span>koppints és írd be</span></span><input class="ain" id="dax" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="DMX cím"><div class="onl"></div></div>
   <div class="dipw"><div class="hd2"><span class="k2">Kapcsolók</span><span class="seg4"><b data-dd="up">ON fent</b><b data-dd="down">ON lent</b></span></div>
    <div class="nums">${[...Array(9)].map((_,i)=>`<span>${i+1}</span>`).join("")}</div>
    <div class="body2">${[...Array(9)].map((_,i)=>`<div class="sw" data-db="${i}"><i></i></div>`).join("")}</div>
    <div class="vals">${[...Array(9)].map((_,i)=>`<span>${1<<i}</span>`).join("")}</div></div>`;
  $("dax").addEventListener("input",()=>{const v=parseInt($("dax").value.replace(/\D/g,""),10);ad=isNaN(v)?0:Math.min(511,v);renderDip()});
  $("dax").addEventListener("blur",()=>{$("dax").value=ad});
  X.addEventListener("click",e=>{const w=e.target.closest("[data-db]"),d=e.target.closest("[data-dd]");
   if(w){ad^=1<<+w.dataset.db;renderDip()}else if(d){S.dd=d.dataset.dd;save();renderDip()}});
 }
 if(document.activeElement!==$("dax"))$("dax").value=ad;
 X.querySelectorAll("[data-db]").forEach((w,i)=>w.classList.toggle("on",!!((ad>>i)&1)));
 X.querySelector(".body2").classList.toggle("dirdown",dir==="down");
 X.querySelectorAll("[data-dd]").forEach(b=>b.classList.toggle("on",b.dataset.dd===dir));
 const on=[];for(let i=0;i<9;i++)if((ad>>i)&1)on.push(i+1);
 X.querySelector(".onl").innerHTML=on.length?on.map(n=>`<span>${n}</span>`).join("")+`<em>be (${dir==="up"?"fent":"lent"})</em>`:"<em>minden kapcsoló ki</em>";
}

/* ---- Patch (új felület): színház › színpad gomb, kereső, típus-csempék, lenyitható csoportok, lámpa-részletek lapon ---- */
function tNev(t){return String(t||"").replace(/^\d+\s+/,"")}
function pxId(x){return x.id?"F"+x.id:x.ch?"Ch"+x.ch:"–"}
function curSt(){const t=curT();return t?t.stages.find(s=>String(s.id)===$("xs").value)||t.stages[0]:null}
function renderPatch2(){
 const X=$("pxx");if(!X)return;
 if(!X.dataset.init){X.dataset.init=1;
  X.innerHTML=`<div id="plk"></div><div id="pseg"></div><div class="srch">${SVG("i-search")}</div><div id="pbody"></div>`;
  X.querySelector(".srch").appendChild($("pq"));$("pq").placeholder="Név, típus vagy cím (pl. 10.1)";
  const lk=document.querySelector('#v-patch [data-tlock="patch"]');if(lk)$("plk").appendChild(lk);
 }
 const t=curT(),st=curSt(),q=$("pq").value.trim().toLowerCase();
 /* fent: színházválasztó és alatta a színház színpadjai; a … gomb a kezelést (új, átnevezés, törlés) nyitja */
 $("pseg").innerHTML=`<div class="seg2">${S.theatres.map(k=>`<button class="${t&&k.id===t.id?"on":""}" data-pst="${k.id}">${esc(k.n)}</button>`).join("")}<button class="mng" data-ploc aria-label="Színházak és színpadok kezelése">${SVG("i-dots")}</button></div>`
  +(t&&t.stages.length?`<div class="seg2 sm">${t.stages.map(k=>`<button class="${st&&k.id===st.id?"on":""}" data-pss="${k.id}">${esc(k.n)}</button>`).join("")}</div>`:"");
 const B=$("pbody");
 if(!S.theatres.length){B.innerHTML='<p class="hint">Hozz létre egy színházat, vagy tölts be MA2 XML fájlt a + gombbal.</p>';return}
 const row=(x,f,i,sub,hl)=>{const a=fmtP(x.p),ad=hl&&a.startsWith(hl)?`<mark>${esc(a.slice(0,hl.length))}</mark>${esc(a.slice(hl.length))}`:esc(a);
  return `<button class="fx" data-pf="${f.id}" data-pi="${i}"><span class="id">${esc(pxId(x))}</span><div class="nm"><b>${esc(x.n||"–")}</b><span>${esc(sub)}</span></div><span class="ad">${ad}</span></button>`};
 if(q){
  const hits=[];S.theatres.forEach(th=>th.stages.forEach(s2=>s2.files.forEach(f=>{const R=typeCh(f.fx);f.fx.forEach((x,i)=>{
   if(q.includes(".")?fmtP(x.p).startsWith(q):[x.n,x.t,x.l,x.id,x.ch,x.p,pxId(x)].join(" ").toLowerCase().includes(q))hits.push([x,f,i,R])})})));
  B.innerHTML=`<div class="res">${hits.length} találat · ${q.includes(".")?"DMX cím szerint":"név, típus vagy azonosító szerint"}, minden fájlban</div>`+(hits.length?`<div class="grpc">${hits.slice(0,300).map(([x,f,i])=>row(x,f,i,(x.l||"")+(x.t?" · "+tNev(x.t):""),q.includes(".")?q:"")).join("")}</div>`:"");
  return;
 }
 if(!st){B.innerHTML='<p class="hint">Ebben a színházban még nincs színpad. A színház gombbal vehetsz fel újat.</p>';return}
 if(!$("pbody").dataset.thh){$("pbody").dataset.thh=1;$("pbody").addEventListener("click",e=>{const h=e.target.closest("[data-pth]");if(!h)return;const k="hc"+h.dataset.pth;PO.has(k)?PO.delete(k):PO.add(k);renderPatch2()})}
 if(!st.files.length){B.innerHTML='<p class="hint">Ebben a színpadban még nincs fájl. A + gombbal tölthetsz be MA2 XML-t.</p>';return}
 const cnt={};let R0={};st.files.forEach(f=>{const R=typeCh(f.fx);f.fx.forEach(x=>{const k=x.t||"?";cnt[k]=(cnt[k]||0)+1;if(!R0[k])R0[k]=chOf(R,k)})});
 const types=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).map(k=>`<span>${esc(k==="?"?"Ismeretlen":tNev(k))}<small>${cnt[k]} db${R0[k]?" · "+R0[k]+" cs":""}</small></span>`).join("");
 let groups="";
 st.files.forEach(f=>{const R=typeCh(f.fx),by=[];f.fx.forEach((x,i)=>{let g=by.find(b=>b.l===x.l);if(!g)by.push(g={l:x.l,it:[]});g.it.push([x,i])});
  if(st.files.length>1)groups+=`<div class="sh"><span>${esc(f.n)} · ${f.fx.length} lámpa</span><button class="lnk2" data-pfile="${f.id}">…</button></div>`;
  groups+=by.map(g=>{const k="l"+f.id+"|"+g.l,op=PO.has(k);
   return `<div class="grpc${op?" op":""}"><button class="gh2" data-pg="${esc(k)}" data-pgf="${f.id}" data-pgl="${esc(g.l||"")}">${SVG("i-chev")}${esc(g.l||"Csoport nélkül")}<span class="n">${g.it.length}</span></button>${op?g.it.map(([x,i])=>{const c=chOf(R,x.t||"?");return row(x,f,i,(tNev(x.t)||"Ismeretlen típus")+(c?" · "+c+" cs":""),"")}).join(""):""}</div>`}).join("");
 });
 const hc=PO.has("hc"+t.id),nfx=st.files.reduce((a,f)=>a+f.fx.length,0);
 B.innerHTML=`<button class="thh${hc?"":" op"}" data-pth="${t.id}">${SVG("i-chev")}<b>${esc(t.n)}</b><span>${nfx} lámpa</span></button>`+(hc?"":`<div class="types">${types}</div>${groups}`);
}
/* lámpa részletei: nagy cím, tartomány, szerkeszthető patch cím és csatornaszám, ugrás a DIP kapcsolóra */
function patchSheet(fid,i){
 const r=findF(fid);if(!r)return;const f=r.f,x=f.fx[i],R=typeCh(f.fx),kt=x.t||"?",c=chOf(R,kt),a=absA(x.p);
 sheet({title:esc(pxId(x)),left:"",right:"Kész",
  body:`<div style="padding:0 4px 12px"><div class="s1">DMX cím</div><div class="big3">${esc(fmtP(x.p))}</div><div class="s3">${a?"abszolút "+a+(c?` · ${c} csatorna (${fmtA(a)}–${fmtA(a+c-1)})`:""):"nincs patchelve"}</div></div>
   <div class="kv"><div><span>Név</span><b>${esc(x.n||"–")}</b></div><div><span>Típus</span><b>${esc(tNev(x.t)||"Ismeretlen")}</b></div><div><span>Csoport</span><b>${esc(x.l||"–")}</b></div>
    <button data-pe="p"><span>Patch cím</span><b class="ed">${esc(fmtP(x.p))}${x.po!==undefined?" (módosítva)":""}</b></button>
    <button data-pe="c"><span>Csatornaszám (típusonként)</span><b class="ed">${c||"–"}${S.chOv[kt]?" (kézi)":""}</b></button></div>
   ${a?`<button class="btn2" data-pdip>${SVG("i-dip")}Megnyitás a DIP kapcsolón</button>`:""}`,
  onOpen:B=>{B.addEventListener("click",async e=>{
   if(e.target.closest("[data-pdip]")){ad=(a-1)%512+1>511?511:(a-1)%512+1;sheetClose();renderDip();go("v-dmx");return}
   const b=e.target.closest("[data-pe]");if(!b)return;
   if(b.dataset.pe==="p"){const v=await askText("Patch cím (pl. 1.001). Üresen hagyva: az eredeti, a fájlból jövő cím.",fmtP(x.p)==="–"?"":fmtP(x.p));if(v===null)return;const s2=v.trim();
    if(s2===""){if(x.po!==undefined){x.p=x.po;delete x.po}}else{const m=/^(\d+)\.(\d+)$/.exec(s2);if(!m||+m[1]<1||+m[2]<1||+m[2]>512){toast("Formátum: univerzum.cím, pl. 1.001");return}if(x.po===undefined)x.po=x.p;x.p=`${+m[1]}.${String(+m[2]).padStart(3,"0")}`}
    save();renderPatch();patchSheet(fid,i)}
   else{const v=await askText(`Csatornaszám a(z) „${kt==="?"?"Ismeretlen":kt}” típushoz (minden ilyen lámpára érvényes). Üresen hagyva: automatikus.`,S.chOv[kt]||c||"");if(v===null)return;const s2=v.trim();
    if(s2==="")delete S.chOv[kt];else{const n=parseInt(s2,10);if(!(n>=1&&n<=512)){toast("1 és 512 közötti szám kell");return}S.chOv[kt]=n}save();renderPatch();patchSheet(fid,i)}
  })}});
}
/* színház és színpad választása, új felvétele, átnevezése és törlése */
function patchLocSheet(){
 const body=()=>S.theatres.map(t=>`<div class="sh"><span>${esc(t.n)}</span><span><button class="lnk2" data-plr="h${t.id}">átnevez</button>${t.b?"":` <button class="lnk2 red" data-pld="h${t.id}">töröl</button>`}</span></div>
  <div class="kv">${t.stages.map(s2=>`<button data-plp="${t.id}:${s2.id}"><span style="color:var(--wtx)">${esc(s2.n)}</span><b>${String(curSt()&&curSt().id)===String(s2.id)?"✓":s2.files.length+" fájl"}</b></button>`).join("")||'<div><span>Még nincs színpad</span></div>'}</div>
  <div class="plx">${t.stages.map(s2=>`<button class="lnk2" data-plr="s${s2.id}">${esc(s2.n)} átnevezése</button>${s2.b?"":` <button class="lnk2 red" data-pld="s${s2.id}">${esc(s2.n)} törlése</button>`}`).join(" · ")}</div>`).join("")
  +`<div style="display:flex;gap:8px;margin-top:8px"><button class="btn2" style="flex:1;margin:0" data-plnt>+ Új színház</button><button class="btn2 sec" style="flex:1;margin:0" data-plns>+ Új színpad</button></div>`;
 const B=sheet({title:"Színház és színpad",left:"",right:"Kész",body:`<div id="plb">${body()}</div>`});
 const re=()=>{$("plb").innerHTML=body()};
 B.onclick=async e=>{const b=e.target.closest("[data-plp],[data-plr],[data-pld],[data-plnt],[data-plns]");if(!b)return;const d=b.dataset;
  if(d.plp){const [ti,si]=d.plp.split(":");const t=S.theatres.find(k=>String(k.id)===ti);pickStage(t,t.stages.find(k=>String(k.id)===si));renderPatch();sheetClose();return}
  if(d.plnt!==undefined){$("xh").click();setTimeout(re,600);return}
  if(d.plns!==undefined){$("xn").click();setTimeout(re,600);return}
  const k=(d.plr||d.pld),typ=k[0],id=k.slice(1);
  if(d.plr){const o=typ==="h"?S.theatres.find(t=>String(t.id)===id):findS(id).s,n=await askText(typ==="h"?"Színház új neve:":"Színpad új neve:",o.n);if(n&&n.trim()){o.n=n.trim();save();renderPatch();re()}}
  else if(typ==="h"){if(await ask("Törlöd a színházat az összes színpadjával és fájljával?")){S.theatres=S.theatres.filter(t=>String(t.id)!==id);save();renderPatch();re()}}
  else{if(await ask("Törlöd a színpadot a benne lévő fájlokkal?")){const t=findS(id).t;t.stages=t.stages.filter(s2=>String(s2.id)!==id);save();renderPatch();re()}}};
}
ACTF.patchImport=()=>$("xf").click();
let pxPress=null,pxLong=false;
$("pxx").addEventListener("pointerdown",e=>{const g=e.target.closest("[data-pg]");if(!g)return;pxLong=false;pxPress=setTimeout(async()=>{pxLong=true;const r=findF(g.dataset.pgf),old=g.dataset.pgl,n=await askText("Csoport új neve:",old);if(n&&n.trim()&&r){r.f.fx.forEach(x=>{if((x.l||"")===old)x.l=n.trim()});save();renderPatch()}},600)});
["pointerup","pointercancel","pointerleave"].forEach(t=>$("pxx").addEventListener(t,()=>clearTimeout(pxPress)));
$("pxx").addEventListener("click",async e=>{
 if(pxLong){pxLong=false;return}
 if(e.target.closest("[data-ploc]")){patchLocSheet();return}
 const pst=e.target.closest("[data-pst],[data-pss]");if(pst){const d=pst.dataset;
  if(d.pst){const t=S.theatres.find(k=>String(k.id)===d.pst);if(t)pickStage(t,t.stages[0])}
  else{const t=curT(),s2=t&&t.stages.find(k=>String(k.id)===d.pss);if(s2)pickStage(t,s2)}
  renderPatch();return}
 const g=e.target.closest("[data-pg]");if(g){const k=g.dataset.pg;PO.has(k)?PO.delete(k):PO.add(k);renderPatch2();return}
 const fl=e.target.closest("[data-pfile]");if(fl){const r=findF(fl.dataset.pfile);const n=await askText("Fájl új neve (üresen: nem változik). A fájl törléséhez írd be: TÖRLÉS",r.f.n);if(n===null)return;
  if(n.trim().toUpperCase()==="TÖRLÉS"){if(r.f.b){toast("A beépített fájl nem törölhető");return}r.s.files=r.s.files.filter(x=>x!==r.f)}else if(n.trim())r.f.n=n.trim();save();renderPatch();return}
 const x=e.target.closest("[data-pf]");if(x)patchSheet(x.dataset.pf,+x.dataset.pi);
});

/* ---- Jegyzetek (új felület): színes cetlik két oszlopban, új jegyzet lapon gyors emlékeztető-időpontokkal ---- */
function remTxt(r){if(!r)return "";const d=new Date(r);if(isNaN(d))return "";const t=d.toLocaleTimeString("hu-HU",{hour:"numeric",minute:"2-digit"}),
 k=Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate())-new Date(new Date().toDateString()))/864e5);
 return (k===0?"Ma":k===1?"Holnap":k===-1?"Tegnap":`${MS_HO[d.getMonth()].slice(0,3)}. ${d.getDate()}.`)+" "+t}
function renderNotes2(){
 const X=$("nox");if(!X)return;
 const open=S.notes.filter(n=>!n.d).length,rem=S.notes.filter(n=>n.i&&!n.d&&n.r).length;
 const card=n=>{const im=n.imgs||[];return `<div class="nt${n.d?" dn":""}" style="--nc:${n.c}" data-nid="${n.id}"><div class="top"><button class="ck" data-nd2="${n.id}" aria-label="Kész">${SVG("i-check")}</button></div><p>${esc(n.t)}</p>${n.i&&n.r?`<span class="rem">${SVG("i-bell")}${esc(remTxt(n.r))}</span>`:""}${im.length?`<div class="thumbs">${im.slice(0,3).map((k,i)=>`<img data-k="${esc(k)}" data-nim="${n.id}" data-i="${i}" alt="">`).join("")}</div>`:""}</div>`};
 const c1=[],c2=[];S.notes.forEach((n,i)=>(i%2?c2:c1).push(card(n)));
 X.innerHTML=`<div class="hint" style="padding:0 4px 12px">${open} nyitott${rem?" · "+rem+" emlékeztető":""}${S.notes.length?" · hosszan nyomva törölhető":""}</div>`+
  (S.notes.length?`<div class="nts"><div class="col">${c1.join("")}</div><div class="col">${c2.join("")}</div></div>`:`<p class="hint">Még nincs jegyzet. A + gombbal írhatsz egyet.</p>`);
 imgLazy("#nox img[data-k]");
}
const dtl=d=>{const p=n=>String(n).padStart(2,"0");return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`};
function noteSheet(){
 pend=[];let rem=false,remV="",col=nc;
 const qt=()=>{const n=new Date(),a=new Date(n);a.setHours(18,0,0,0);const h=new Date(n);h.setDate(h.getDate()+1);h.setHours(9,0,0,0);
  const m=new Date(n);m.setDate(m.getDate()+((8-m.getDay())%7||7));m.setHours(9,0,0,0);
  return [...(a>n?[["Ma 18:00",dtl(a)]]:[]),["Holnap 9:00",dtl(h)],["Hétfő 9:00",dtl(m)]]};
 const B=sheet({title:"Új jegyzet",right:"Mentés",
  body:`<textarea class="ta" data-nt placeholder="Jegyzet…"></textarea><div class="npv"></div>
   <div class="cols">${COL.map(c=>`<i data-nc="${c}" style="--nc:${c}" class="${c===col?"on":""}"></i>`).join("")}</div>
   <div class="tools"><span data-nph>${SVG("i-photo")}Kép</span><span data-nrem>${SVG("i-bell")}Emlékeztető</span></div>
   <div class="quickt" hidden>${qt().map(([l,v])=>`<b data-nq="${v}">${l}</b>`).join("")}<b data-nq="">Egyéni…</b></div><input type="datetime-local" class="ndt" hidden>`,
  onOpen:B=>{setTimeout(()=>B.querySelector("[data-nt]").focus(),350);
   B.addEventListener("click",e=>{const c=e.target.closest("[data-nc]"),ph=e.target.closest("[data-nph]"),rm=e.target.closest("[data-nrem]"),q=e.target.closest("[data-nq]"),pp=e.target.closest("[data-pp2]");
    if(c){col=c.dataset.nc;B.querySelectorAll("[data-nc]").forEach(x=>x.classList.toggle("on",x===c))}
    else if(ph)$("nf").click();
    else if(pp){pend.splice(+pp.dataset.pp2,1);renderPend()}
    else if(rm){rem=!rem;rm.classList.toggle("on",rem);B.querySelector(".quickt").hidden=!rem;if(!rem){remV="";B.querySelector(".ndt").hidden=true}}
    else if(q){B.querySelectorAll("[data-nq]").forEach(x=>x.classList.toggle("on",x===q));const d=B.querySelector(".ndt");
     if(q.dataset.nq){remV=q.dataset.nq;d.hidden=true}else{d.hidden=false;d.value=remV||dtl(new Date(Date.now()+36e5));remV=d.value;d.focus()}}});
   B.querySelector(".ndt").addEventListener("input",e=>{remV=e.target.value})},
  onRight:B=>{const t=B.querySelector("[data-nt]").value.trim();if(!t&&!pend.length){toast("Írj jegyzetet, vagy tölts fel képet");return false}
   if(rem&&!remV){toast("Válassz időpontot az emlékeztetőhöz");return false}
   $("nx").value=t;nc=col;$("ni").checked=rem;$("nr").value=rem?remV:"";$("nsv").click()},
  onClose:()=>{pend=[]}});
}
ACTF.noteNew=noteSheet;
let nPress=null,nLong=false;
$("nox").addEventListener("pointerdown",e=>{const c=e.target.closest("[data-nid]");if(!c||e.target.closest("[data-nd2],[data-nim]"))return;nLong=false;
 nPress=setTimeout(async()=>{nLong=true;const n=S.notes.find(o=>String(o.id)===c.dataset.nid);if(!n)return;if(!await ask("Törlöd ezt a jegyzetet?\n\n„"+n.t.slice(0,60)+"”","Törlés"))return;
  (n.imgs||[]).forEach(k=>imgDel(k).catch(()=>{}));S.notes=S.notes.filter(o=>o!==n);save();renderNotes()},600)});
["pointerup","pointercancel","pointerleave"].forEach(t=>$("nox").addEventListener(t,()=>clearTimeout(nPress)));
$("nox").addEventListener("click",e=>{
 if(nLong){nLong=false;return}
 const d=e.target.closest("[data-nd2]"),im=e.target.closest("[data-nim]");
 if(d){const n=S.notes.find(o=>String(o.id)===d.dataset.nd2);n.d=!n.d;save();renderNotes()}
 else if(im){const n=S.notes.find(o=>String(o.id)===im.dataset.nim);openLb(n.imgs,+im.dataset.i)}
});

/* ---- Bér (új felület): a még ki nem fizetett összeg nagyban, tájak listája, új táj lapon, beállítások aloldalon ---- */
let berPaid=false;
const taxTxt=()=>S.tax.e?"EKHO":S.tax.u?"25 év alatti":"normál adózás";
/* naptárlap-szerű dátum: hónap felül, nap középen, a hét napja alul */
const BER_HO=["Jan","Feb","Már","Ápr","Máj","Jún","Júl","Aug","Szep","Okt","Nov","Dec"];
function berRow(x){const d=new Date(x.d+"T12:00"),w=x.w||S.set.wage,g=tGross(x);
 return `<button class="tr${x.p?" paid":""}" data-tp="${x.id}"><div class="dd"><i>${isNaN(d)?"":BER_HO[d.getMonth()]}</i><b>${isNaN(d)?"–":d.getDate()}</b><em>${isNaN(d)?"":MS_RN[d.getDay()]}</em></div><div class="tx"><b>${esc(x.n)}</b><span>${fm(x.g||0)} napidíj${x.h?" + "+String(x.h).replace(".",",")+" óra":""}${x.w?" ("+fm(w)+"/ó)":""}</span></div><div class="am">${Math.round(g).toLocaleString("hu-HU")}<small>≈ ${Math.round(net(g)).toLocaleString("hu-HU")} nettó</small></div></button>`}
function renderHours2(){
 const X=$("hx");if(!X)return;
 if(PG["v-hours"]==="set"){
  X.innerHTML=subHead("Bér beállítások")+`<div class="sh" style="padding-top:12px"><span>Alap</span></div>
   <div class="kv"><div><span style="color:var(--wtx)">Bruttó órabér</span><b><input class="hwi" inputmode="numeric" value="${S.set.wage||""}" placeholder="0"> Ft</b></div></div>
   <div class="sh"><span>Adózás</span></div>
   <div class="kv"><label class="tgr"><span style="color:var(--wtx)">EKHO szerint adózom</span><input type="checkbox" data-tax="e" ${S.tax.e?"checked":""}><i class="tg${S.tax.e?" on":""}"></i></label>
    <label class="tgr"><span style="color:var(--wtx)">25 év alatti vagyok</span><input type="checkbox" data-tax="u" ${S.tax.u?"checked":""}><i class="tg${S.tax.u?" on":""}"></i></label></div>
   <div class="hint2">${esc($("gn").textContent)} A nettó összegek becslések.</div>
   <div class="sh"><span>Adatok</span></div>
   <div class="kv"><button data-berreset><span style="color:#ff3b30">Minden táj törlése</span></button></div>
   <div class="hint2">Az órabér és az adózás megmarad. A túlórát a Beosztás nullázza.</div>`;
  return;
 }
 const U=S.tours.filter(x=>!x.p).sort((a,b)=>a.d<b.d?-1:1),P=S.tours.filter(x=>x.p).sort((a,b)=>a.d<b.d?1:-1);
 const tg=U.reduce((a,x)=>a+tGross(x),0),om=bzCalc().m,og=om>0?om/60*S.set.wage:0,all=tg+og;
 X.innerHTML=`<div class="hint" style="padding:0 4px 12px">${S.set.wage?fm(S.set.wage)+"/óra · ":"Add meg az órabért a fogaskerékkel · "}${taxTxt()}</div>
  <div class="hero2"><span class="k">Még kifizetésre vár</span><div class="v">≈ ${Math.round(net(all)).toLocaleString("hu-HU")}<small>Ft nettó</small></div><div class="s2">${fm(all)} bruttó</div>
   ${all>0?`<div class="split">${og>0?`<i style="flex:${og};background:#14a39b"></i>`:""}${tg>0?`<i style="flex:${tg};background:var(--wdtx)"></i>`:""}</div>
   <div class="lg"><span><b style="color:#14a39b">■</b> Túlóra ${(om>0?"+":"")+bzH(om)} ó · ${Math.round(og).toLocaleString("hu-HU")}</span><span><b style="color:var(--wdtx)">■</b> ${U.length} táj · ${Math.round(tg).toLocaleString("hu-HU")}</span></div>`:""}</div>
  <div class="sh" style="padding-top:6px"><span>Tájak</span><span style="font-weight:500">${S.tours.length?"koppints: kifizetve":""}</span></div>
  ${U.length?`<div class="tours">${U.map(berRow).join("")}</div>`:`<p class="hint">Nincs kifizetetlen táj. A + gombbal vehetsz fel újat.</p>`}
  ${P.length?`<button class="pd${berPaid?" op":""}" data-berpd>${SVG("i-chev")}Kifizetve · ${P.length}</button>${berPaid?`<div class="tours">${P.map(berRow).join("")}</div>`:""}`:""}
  <p class="msft">Hosszan nyomva egy tájat szerkeszthetsz vagy törölhetsz.</p>`;
}
PGR["v-hours"]=renderHours2;
function tourSheet(id){
 const x=id?S.tours.find(o=>String(o.id)===String(id)):null;
 const B=sheet({title:x?"Táj szerkesztése":"Új táj",right:"Mentés",
  body:`<div class="fl"><div><label>Dátum</label><input type="date" data-tf="d" value="${esc(x?x.d:today())}"></div><div><label>Helyszín</label><input data-tf="n" value="${esc(x?x.n:"")}" placeholder="pl. Hamlet, Pápa"></div></div>
   <div class="fl"><div><label style="width:110px">Napidíj</label><input class="mono" data-tf="g" inputmode="numeric" value="${x&&x.g?x.g:""}" placeholder="0 Ft"></div><div><label style="width:110px">Órák</label><input class="mono" data-tf="h" inputmode="decimal" value="${x&&x.h?x.h:""}" placeholder="0"></div><div><label style="width:110px">Órabér</label><input class="mono" data-tf="w" inputmode="numeric" value="${x&&x.w?x.w:""}" placeholder="alap: ${S.set.wage||0} Ft"></div></div>
   <div class="prev"><span style="text-align:left;color:#a1a1a6">Ez a táj</span><div style="text-align:right"><b data-tpv>0 Ft</b><span style="display:block" data-tpn></span></div></div>
   ${x?'<button class="btn2 red" data-tdel>Törlés</button>':""}`,
  onOpen:B=>{const up=()=>{const v=k=>parseFloat(B.querySelector(`[data-tf="${k}"]`).value.replace(",","."))||0,g=v("g")+v("h")*(v("w")||S.set.wage);B.querySelector("[data-tpv]").textContent=fm(g);B.querySelector("[data-tpn]").textContent="≈ "+fm(net(g))+" nettó"};
   up();B.addEventListener("input",up);const d=B.querySelector("[data-tdel]");if(d)d.onclick=async()=>{if(!await ask("Törlöd ezt a tájat?","Törlés"))return;S.tours=S.tours.filter(o=>o!==x);save();renderHours();sheetClose()}},
  onRight:B=>{const g=k=>B.querySelector(`[data-tf="${k}"]`).value,num=k=>parseFloat(g(k).replace(",","."))||0;if(!g("d")){toast("Dátum kell");return false}
   const o={d:g("d"),n:g("n").trim()||"Táj",g:num("g"),h:num("h"),w:num("w")};if(x)Object.assign(x,o);else S.tours.push(Object.assign({id:uid()},o));save();renderHours()}});
}
ACTF.tourNew=()=>tourSheet(null);
ACTF.berSet=()=>subOpen("v-hours","set");
let hPress=null,hLong=false;
$("hx").addEventListener("pointerdown",e=>{const r=e.target.closest("[data-tp]");if(!r)return;hLong=false;hPress=setTimeout(()=>{hLong=true;tourSheet(r.dataset.tp)},600)});
["pointerup","pointercancel","pointerleave"].forEach(t=>$("hx").addEventListener(t,()=>clearTimeout(hPress)));
$("hx").addEventListener("click",e=>{
 if(hLong){hLong=false;return}
 const r=e.target.closest("[data-tp]");if(r){const x=S.tours.find(o=>String(o.id)===r.dataset.tp);x.p=!x.p;save();renderHours();toast(x.p?"Kifizetve":"Visszaállítva");return}
 if(e.target.closest("[data-berpd]")){berPaid=!berPaid;renderHours2();return}
 if(e.target.closest("[data-berreset]")){$("rz").click();return}
});
$("hx").addEventListener("change",e=>{const t=e.target;
 if(t.dataset.tax){S.tax[t.dataset.tax]=t.checked;save();renderHours()}
 else if(t.classList.contains("hwi")){S.set.wage=+t.value.replace(/\D/g,"")||0;save();renderHours()}});

/* ---- Beállítások (új felület): fő lista állapotokkal, a részletek aloldalakon (a régi vezérlők átköltöznek, a figyelőik megmaradnak) ---- */
function setRow(ic,t,sub,val,go){return `<button class="sr" ${go?`data-sxgo="${go}"`:""}><span class="si">${SVG(ic)}</span><div class="tx"><b>${t}</b>${sub?`<span>${sub}</span>`:""}</div>${val?`<span class="vv">${val}</span>`:""}${go?SVG("i-chev","ic ch"):""}</button>`}
function renderSet2(){
 const X=$("sx");if(!X)return;
 if(!X.dataset.init){X.dataset.init=1;
  const ver=(/Verzió: (v[\d.]+)/.exec($("v-set").innerHTML)||[])[1]||"";X.dataset.ver=ver;
  X.innerHTML=`<div id="sxm"></div>
   <div id="sxs-mentes" hidden>${subHead("Mentés")}
    <div class="drv" style="margin-top:14px"><div class="dh"><span class="si">${SVG("i-cloud")}</span><div style="flex:1"><b>Google Drive</b><div class="gst"></div></div></div><div class="gl"></div><div class="row2 gb"></div><div class="gsy"></div><div class="gx"></div></div>
    <div class="sh"><span>Fájlba</span></div>
    <div class="drv"><div style="font-size:14px;color:var(--wtx2);line-height:1.4">Minden adat egy fájlban, a képekkel együtt. Visszatöltéskor a fájl tartalma kerül a mostani adatok helyére.</div><div class="row2 fb"></div></div></div>
   <div id="sxs-ertes" hidden>${subHead("Értesítések")}<div class="hint2 pstm"></div><div class="sg pug"></div></div>
   <div id="sxs-vedett" hidden>${subHead("Védett részek")}<div class="drv" style="margin-top:14px" data-tbox><div class="tstm"></div><div class="fl" style="margin:12px 0 0"><div><label>Jelszó</label><span class="pwm" style="flex:1"></span></div></div>${[["lt-pw","Mentett jelszó"],["lt-pw2","Másik mentett jelszó"]].map(([k,n])=>`<div class="pws" data-k="${k}" hidden><button class="pwu" data-pwu><span class="si">${SVG("i-lock")}</span><div class="tx"><b>${n}</b><span class="pwv">••••••••</span></div><em>Feloldás</em></button><button class="rb" data-pweye aria-label="Jelszó mutatása">${SVG("i-eye")}</button><button class="rb" data-pwdel aria-label="Mentett jelszó törlése">${SVG("i-trash")}</button></div>`).join("")}<p class="pwh" hidden>Hosszan nyomva egy mentett jelszót átnevezhetsz.</p><div class="row2 vb"></div></div></div>
   <div id="sxs-sav" hidden>${subHead("Alsó sáv")}<div class="hint2">Az első gomb a kezdőoldal. Mellettük a ••• mindig megmarad; ami nincs lent, az ott érhető el. Ha egy már lent lévőt választasz, a két gomb helyet cserél.</div><div class="sg barm"></div></div>
   <div id="sxs-gyors" hidden>${subHead("Ma gyorsgombjai")}<div class="hint2">A Ma oldal alján lévő négy gomb. Ha egy már kiválasztottat választasz, a két gomb helyet cserél.</div><div class="sg barm"><div id="qbar"></div></div></div>`;
  const mv=(sel,to)=>{const n=typeof sel==="string"?$(sel):sel;if(n)X.querySelector(to).appendChild(n)};
  /* Mentés: Drive állapot, mentések listája, gombok; fájl gombjai */
  mv("gds",".gst");mv("gdl",".gl");mv("gdc",".gb");mv("gdo",".gb");mv("gdx",".gx");
  const pl=document.querySelector('#v-set a[href="adatvedelem.html"]');if(pl)X.querySelector(".gx").appendChild(pl);
  mv("bks",".fb");mv("bkl",".fb");mv("bkf",".fb");
  /* Értesítések: a meglévő kapcsolók iPhone-os kapcsolóként */
  mv("pst",".pstm");
  document.querySelectorAll("[data-pu]").forEach(c=>{const l=c.closest("label"),t=l.textContent.trim(),m=/^(.*?)\s*\((.*)\)$/.exec(t);
   const r=document.createElement("label");r.className="tgr";r.innerHTML=`<div class="tx"><b>${esc(m?m[1]:t)}</b>${m?`<span>${esc(m[2][0].toUpperCase()+m[2].slice(1))}</span>`:""}</div><i class="tg"></i>`;r.prepend(c);X.querySelector(".pug").appendChild(r)});
  /* Védett részek */
  const tb=document.querySelector("#v-set .legacy [data-tbox]");mv("tst",".tstm");mv(tb.querySelector("[data-tpw]"),".pwm");mv(tb.querySelector("[data-tun]"),".vb");tb.removeAttribute("data-tbox");
  /* Alsó sáv */
  mv("bar",".barm");
 }
 /* a kapcsolók állapota */
 {const N=pwNames();X.querySelectorAll(".pws").forEach(w=>{if(N[w.dataset.k])w.querySelector(".tx b").textContent=N[w.dataset.k]});
  const h=X.querySelector(".pwh");if(h)h.hidden=![...X.querySelectorAll(".pws")].some(w=>{try{return !!localStorage.getItem(w.dataset.k)}catch(e){return false}})}
 X.querySelectorAll(".pws").forEach(w=>{{let pw=null;try{pw=localStorage.getItem(w.dataset.k)}catch(e){}w.hidden=!pw;if(!pw)w.classList.remove("show");w.querySelector(".pwv").textContent=pw&&w.classList.contains("show")?pw:"••••••••"}});
 X.querySelectorAll(".pug .tgr").forEach(r=>{const c=r.querySelector("input");r.querySelector(".tg").classList.toggle("on",c.checked);r.classList.toggle("dis",c.disabled)});
 const sub=PG["v-set"];["mentes","ertes","vedett","sav","gyors"].forEach(k=>{$("sxs-"+k).hidden=sub!==k});if(sub==="mentes")safe(syRender);
 if(sub==="gyors"){const nev=k=>esc(document.querySelector(`.mi[data-go="${k}"] b`).textContent);$("qbar").innerHTML=quickIds().map((id,i)=>`<div><label>${i+1}. gomb</label><select data-qi="${i}">${Object.keys(SLOT_NEV).filter(k=>k!=="v-ma").map(k=>`<option value="${k}"${k===id?" selected":""}>${nev(k)}</option>`).join("")}</select></div>`).join("")}$("sxm").hidden=!!sub;
 if(sub)return;
 const gon=$("gdo").style.display!=="none",gl=($("gds").textContent||"").trim().split("\n").pop(),gs=gon?gl:"Nincs csatlakoztatva",pon=document.querySelectorAll("[data-pu]:checked").length,lk=!LOCK[""]()&&!LOCK.map()&&!LOCK.patch()&&!LOCK.vil();
 const th=document.documentElement.dataset.theme||"",sto=$("sto").textContent;
 $("sxm").innerHTML=`<div class="sh"><span>Mentés</span></div><div class="sg">${setRow("i-cloud","Google Drive",esc(gs||"Nincs csatlakoztatva"),"","mentes")}${setRow("i-file","Mentés fájlba","Minden adat egy fájlban, képekkel","","mentes")}</div>
  <div class="sh"><span>Alkalmazás</span></div><div class="sg">${setRow("i-bell","Értesítések","",pon?pon+" bekapcsolva":"kikapcsolva","ertes")}${setRow("i-lock","Védett részek","",lk?"Feloldva":"Zárva","vedett")}${setRow("i-dock","Alsó sáv","",barIds().map(i=>SLOT_NEV[i]).join(" · "),"sav")}${setRow("i-grid","Ma gyorsgombjai",quickIds().map(k=>QK_NEV[k]||SLOT_NEV[k]).join(" · "),"","gyors")}<button class="sr" data-sxmasz><span class="si">${SVG("i-ticket")}</span><div class="tx"><b>Kezdőlap műsora</b></div><span class="vv">${maSzGet()?esc(MS_ROV[maSzGet()]||maSzGet()):"Minden színpad"}</span>${SVG("i-chev","ic ch")}</button>
   <div class="sr"><span class="si">${SVG("i-half")}</span><div class="tx"><b>Megjelenés</b></div><span class="seg4">${[["","Auto"],["light","Világos"],["dark","Sötét"]].map(([v,n])=>`<b class="${v===th?"on":""}" data-sxth="${v}">${n}</b>`).join("")}</span></div></div>
  <div class="sh"><span>Az app</span></div><div class="sg">${setRow("i-info","Pocket Theatre",esc(sto||"Az adatok ezen az eszközön tárolódnak"),esc(X.dataset.ver),"")}<a class="sr" href="adatvedelem.html" target="_blank" rel="noopener"><span class="si">${SVG("i-lock")}</span><div class="tx"><b>Adatkezelési tájékoztató</b></div>${SVG("i-chev","ic ch")}</a></div>`;
}
PGR["v-set"]=renderSet2;
$("sx").addEventListener("click",e=>{const g=e.target.closest("[data-sxgo]"),t=e.target.closest("[data-sxth]");
 if(g){subOpen("v-set",g.dataset.sxgo);return}
 if(e.target.closest("[data-sxmasz]")){const L=(MU?msSzinpadok():MS_SOR).map(k=>[k,MS_ROV[k]||k]);
  sheet({title:"Kezdőlap műsora",left:"",right:"Kész",body:`<div class="hint2" style="padding:0 6px 10px;color:var(--wmu);font-size:13px">A Ma oldalon melyik színpad mai előadása látszódjon.</div><div class="kv">${L.map(([k,n])=>`<button data-sxmz="${esc(k)}"><span style="color:var(--wtx)">${esc(n)}</span><b>${maSzGet()===k?"✓":""}</b></button>`).join("")}</div>`,
   onOpen:B=>B.addEventListener("click",e=>{const b=e.target.closest("[data-sxmz]");if(b){S.set.maSz=b.dataset.sxmz;save();sheetClose();renderSet2();safe(renderHome)}})});return}
 if(t){const b=document.querySelector(`#thm [data-th="${t.dataset.sxth}"]`);if(b)b.click();renderSet2()}});
let pwPress=null,pwLong=false;
$("sx").addEventListener("pointerdown",e=>{const w=e.target.closest(".pws");if(!w||e.target.closest(".rb"))return;pwLong=false;pwPress=setTimeout(async()=>{pwLong=true;
 const N=pwNames(),cur=w.querySelector(".tx b").textContent,n=await askText("A jelszó neve:",cur);if(n===null)return;
 if(n.trim())N[w.dataset.k]=n.trim();else delete N[w.dataset.k];try{localStorage.setItem("lt-pwn",JSON.stringify(N))}catch(x){}renderSet2()},600)});
["pointerup","pointercancel","pointerleave"].forEach(t=>$("sx").addEventListener(t,()=>clearTimeout(pwPress)));
/* mentett jelszó: koppintásra felold, a szem megmutatja, a kuka törli (szigorúan csak ezen az eszközön) */
$("sx").addEventListener("click",async e=>{const w=e.target.closest(".pws");if(!w)return;if(pwLong){pwLong=false;return}let pw=null;try{pw=localStorage.getItem(w.dataset.k)}catch(x){}
 if(e.target.closest("[data-pweye]")){w.classList.toggle("show");w.querySelector("[data-pweye]").innerHTML=SVG(w.classList.contains("show")?"i-eyeoff":"i-eye");w.querySelector(".pwv").textContent=w.classList.contains("show")&&pw?pw:"••••••••";return}
 if(e.target.closest("[data-pwdel]")){if(!await ask("Törlöd a mentett jelszót erről az eszközről?","Törlés"))return;try{localStorage.removeItem(w.dataset.k)}catch(x){}renderSet2();toast("Mentett jelszó törölve");return}
 if(e.target.closest("[data-pwu]")&&pw){const b=w.querySelector("[data-pwu]");if(w.dataset.k!==PWK){if(!await eggTry(pw,b))toast("A mentett jelszó már nem jó");return}b.disabled=true;try{await unlockCore(pw);toast("Feloldva")}catch(x){toast(x.name==="OperationError"?"A mentett jelszó már nem jó":"Nem sikerült feloldani")}b.disabled=false;renderSet2()}});
$("sx").addEventListener("change",e=>{const q=e.target.closest("[data-qi]");
 if(q){const ids=quickIds(),i=+q.dataset.qi,v=q.value,k=ids.indexOf(v);if(k>=0&&k!==i)ids[k]=ids[i];ids[i]=v;S.set.quick=ids;save();safe(renderHome)}
 setTimeout(renderSet2,50)});

/* ---- Rendszer (új felület): színpad gomb lapon, Vezérlés/Tirisztor kapcsoló, aloldalak címkéken ---- */
function sysLocSheet(){
 const L=[...$("vstage").options].map(o=>[o.value,o.textContent]);
 sheet({title:"Színpad",left:"",right:"Kész",body:`<div class="kv">${L.map(([v,n])=>`<button data-sysst="${v}"><span style="color:var(--wtx)">${esc(n)}</span><b>${v===sysStage?"✓":""}</b></button>`).join("")}</div><div class="note">Egyelőre csak a Nagyszínpad rendszere van meg.</div>`,
  onOpen:B=>B.addEventListener("click",e=>{const b=e.target.closest("[data-sysst]");if(!b)return;$("vstage").value=b.dataset.sysst;$("vstage").onchange();sheetClose()})});
}
document.addEventListener("click",e=>{if(e.target.closest("[data-sysloc]"))sysLocSheet()});
const sysLocTxt=()=>{const b=document.querySelector("[data-sysloc]");if(b)b.innerHTML=`${esc($("vstage").selectedOptions[0].textContent)} ${SVG("i-chev")}`};
$("vstage").addEventListener("change",sysLocTxt);

/* ---- Színpad (új felület): a mai előadás fekete csempén, a többi kártyán; egy előadás sorai „eszköz → hova”, új sor alul ---- */
function renderRig2(){
 const X=$("rx");if(!X)return;
 const mai=msMai(),hit=r=>mai.find(t=>msEgyezik(r.n,t.cim));
 const id=PG["v-rig"],r=id&&fr(id);
 if(r){const h=hit(r);
  X.innerHTML=`<div class="pt sub"><button class="rb" data-subback aria-label="Vissza">${SVG("i-back")}</button><b style="flex:1">${esc(r.n)}</b><button class="rb" data-rsh2="${r.id}" aria-label="Megosztás">${SVG("i-qr")}</button></div>
   <div class="hint">${h?`Ma ${esc(h.kezdes||"")} · ${esc(MS_ROV[h.sz]||h.sz)} · `:""}${r.items.length} eszköz · koppints egy sorra a szerkesztéshez</div>
   ${r.items.length?`<div class="rgl">${r.items.map((it,i)=>`<button class="rgr" data-rie="${it.id}"><span class="n">${i+1}</span><div class="a">${esc(it.n)}</div>${SVG("i-arrow","ic ar")}<span class="b">${esc(it.w||"–")}</span></button>`).join("")}</div>`:`<p class="hint">Még nincs sor. Lent írd be, mi mire van dugva.</p>`}
   <div class="addbar"><input data-ran placeholder="Eszköz" autocomplete="off"><input data-raw placeholder="Hova van dugva" autocomplete="off"><button data-radd aria-label="Hozzáadás">${SVG("i-plus")}</button></div>`;
  return;
 }
 const L=S.rigs.map(r=>({r,h:hit(r)})),today=L.filter(x=>x.h),rest=L.filter(x=>!x.h);
 X.innerHTML=`<div class="hint">Mi mire van dugva, előadásonként</div>
  ${today.map(({r,h})=>`<div class="today"><span class="k">${SVG("i-ticket")}Ma ${esc(h.kezdes||"")} · ${esc(MS_ROV[h.sz]||h.sz)}</span><div class="ttl">${esc(r.n)}</div><div class="row3"><span>${r.items.length} eszköz</span><button data-rop="${r.id}">Megnyitás</button></div></div>`).join("")}
  ${rest.map(({r})=>`<button class="shw" data-rop="${r.id}"><div class="tx"><b>${esc(r.n)}</b><span>${r.items.length} eszköz</span></div>${SVG("i-chev","ic ch")}</button>`).join("")}
  ${S.rigs.length?`<p class="msft">Hosszan nyomva egy előadást átnevezhetsz vagy törölhetsz.</p>`:`<p class="hint">Még nincs mentett előadás. A + gombbal hozhatsz létre egyet, vagy a beolvasás gombbal átveheted egy másik telefonról.</p>`}`;
}
PGR["v-rig"]=renderRig2;
ACTF.rigNew=()=>sheet({title:"Új előadás",right:"Létrehozás",body:`<div class="fl"><div><label>Név</label><input data-rgn placeholder="pl. Hamlet, Nagyszínpad"></div></div><div class="note">Utána soronként írd bele, mi mire van dugva.</div>`,
 onOpen:B=>setTimeout(()=>B.querySelector("[data-rgn]").focus(),350),
 onRight:B=>{const n=B.querySelector("[data-rgn]").value.trim();if(!n){toast("Adj nevet");return false}const r={id:uid(),n,items:[]};S.rigs.push(r);save();renderRig()}});
function rigItemSheet(r,it){
 sheet({title:"Sor szerkesztése",right:"Mentés",body:`<div class="fl"><div><label>Eszköz</label><input data-rin value="${esc(it.n)}"></div><div><label>Hova</label><input data-riw value="${esc(it.w)}"></div></div><button class="btn2 red" data-rid>Sor törlése</button>`,
  onOpen:B=>{B.querySelector("[data-rid]").onclick=()=>{r.items=r.items.filter(i=>i!==it);save();renderRig();sheetClose()}},
  onRight:B=>{it.n=B.querySelector("[data-rin]").value.trim()||it.n;it.w=B.querySelector("[data-riw]").value.trim();save();renderRig()}});
}
let rgPress=null,rgLong=false;
$("rx").addEventListener("pointerdown",e=>{const c=e.target.closest(".shw[data-rop]");if(!c)return;rgLong=false;rgPress=setTimeout(()=>{rgLong=true;const r=fr(c.dataset.rop);
 sheet({title:esc(r.n),left:"",right:"Kész",body:`<div class="kv"><button data-rgren><span style="color:var(--wtx)">Átnevezés</span></button><button data-rgdel><span style="color:#ff3b30">Törlés</span></button></div>`,
  onOpen:B=>B.addEventListener("click",async e=>{if(e.target.closest("[data-rgren]")){const n=await askText("Előadás új neve:",r.n);if(n&&n.trim()){r.n=n.trim();save();renderRig();sheetClose()}}
   else if(e.target.closest("[data-rgdel]")){if(await ask("Törlöd ezt az előadást a tételeivel?","Törlés")){S.rigs=S.rigs.filter(x=>x!==r);save();renderRig();sheetClose()}}})})},600)});
["pointerup","pointercancel","pointerleave"].forEach(t=>$("rx").addEventListener(t,()=>clearTimeout(rgPress)));
$("rx").addEventListener("click",e=>{
 if(rgLong){rgLong=false;return}
 const o=e.target.closest("[data-rop]");if(o){subOpen("v-rig",o.dataset.rop);return}
 const sh=e.target.closest("[data-rsh2]");if(sh){rigShare(fr(sh.dataset.rsh2));return}
 const ie=e.target.closest("[data-rie]");if(ie){const r=fr(PG["v-rig"]);rigItemSheet(r,r.items.find(i=>String(i.id)===ie.dataset.rie));return}
 if(e.target.closest("[data-radd]")){const r=fr(PG["v-rig"]),n=$("rx").querySelector("[data-ran]").value.trim(),w=$("rx").querySelector("[data-raw]").value.trim();if(!n){toast("Add meg az eszközt");return}
  r.items.push({id:uid(),n,w});save();renderRig();setTimeout(()=>{const a=$("rx").querySelector("[data-ran]");if(a)a.focus();window.scrollTo(0,document.body.scrollHeight)},20)}
});
$("rx").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.closest("[data-ran],[data-raw]"))$("rx").querySelector("[data-radd]").click()});

/* ---- Előadások (új felület): a legközelebbi táj fekete csempén gyűrűvel, a többi kártyán; checklist aloldalon ---- */
let shPast=false;
function shDays(d){const n=Math.round((new Date(d+"T00:00")-new Date(today()+"T00:00"))/864e5);return n===0?"ma":n===1?"holnap":n+" nap múlva"}
function shWhen(s){const d=new Date(s.d+"T12:00");return isNaN(d)?"":`${MS_HO[d.getMonth()].slice(0,3)}. ${d.getDate()}.`}
function renderShows2(){
 const X=$("shx2");if(!X)return;
 const id=PG["v-shows"],s=id&&fs(id);
 if(s){const pr=prog(s),d=new Date(s.d+"T12:00");
  X.innerHTML=`<div class="pt sub"><button class="rb" data-subback aria-label="Vissza">${SVG("i-back")}</button><b style="flex:1">${esc(s.n)}</b>${s.d?`<button class="rb" data-shcal="${s.id}" aria-label="Naptárba">${SVG("i-cal")}</button>`:""}</div>
   <div class="chips2">${s.d?`<span>${SVG("i-cal")}${isNaN(d)?esc(s.d):HU_NAP[d.getDay()][0].toUpperCase()+HU_NAP[d.getDay()].slice(1)+", "+shWhen(s)}</span>`:""}${s.v?`<span>${SVG("i-map")}${esc(s.v)}</span>`:""}${s.t?`<span>${SVG("i-bus")}${esc(s.t)}</span>`:""}</div>
   <div class="clh"><span>Checklist</span><span data-clc>${pr.dn} / ${s.it.length} kész</span></div>
   <div class="pb" style="margin:0 6px 12px"><i data-clp style="width:${pr.p}%;background:#34c759"></i></div>
   ${s.it.length?`<div class="cl">${s.it.map((x,i)=>`<button class="cli${x.d?" dn":""}" data-sci="${i}"><span class="bx">${SVG("i-check")}</span><span>${esc(x.t)}</span></button>`).join("")}</div>`:`<p class="hint">Még üres a checklist. Lent veheted fel a pontokat.</p>`}
   <p class="msft" style="margin-bottom:90px">Hosszan nyomva egy pontot törölhetsz.</p>
   <div class="addbar"><input data-scn placeholder="Új checklist pont" autocomplete="off"><button data-scadd aria-label="Hozzáadás">${SVG("i-plus")}</button></div>`;
  return;
 }
 const td=today(),up=S.shows.filter(x=>!x.d||x.d>=td).sort((a,b)=>(a.d||"9")<(b.d||"9")?-1:1),past=S.shows.filter(x=>x.d&&x.d<td).sort((a,b)=>a.d<b.d?1:-1);
 const nx=up.find(x=>x.d),rest=up.filter(x=>x!==nx);
 const card=x=>{const p=prog(x);return `<button class="shc" data-sho="${x.id}"><div class="r1"><b>${esc(x.n)}</b><span>${x.d?shWhen(x):""}</span></div><div class="r2">${esc([x.v,x.t?"indulás "+x.t:""].filter(Boolean).join(" · ")||"–")} · ${p.dn}/${x.it.length} kész</div><div class="pb"><i style="width:${p.p}%"></i></div></button>`};
 let ring="";if(nx){const p=prog(nx),C=2*Math.PI*31;ring=`<div class="ring2"><svg width="74" height="74" viewBox="0 0 74 74"><circle cx="37" cy="37" r="31" fill="none" style="stroke:var(--wdin)" stroke-width="7"/><circle cx="37" cy="37" r="31" fill="none" stroke="#34c759" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C*(1-(nx.it.length?p.dn/nx.it.length:0))).toFixed(1)}" transform="rotate(-90 37 37)"/></svg><b>${p.dn}/${nx.it.length}<small>kész</small></b></div>`}
 X.innerHTML=`<div class="hint">Tájak checklisttel</div>
  ${nx?`<button class="nx" data-sho="${nx.id}"><div class="tx"><span class="k">${SVG("i-bus")}${shDays(nx.d)} · ${HU_NAP[new Date(nx.d+"T12:00").getDay()]}</span><div class="ttl">${esc(nx.n)}</div><div class="s3">${esc([nx.v,nx.t?"indulás "+nx.t:""].filter(Boolean).join(" · "))}</div></div>${ring}</button>`:""}
  ${rest.map(card).join("")}
  ${past.length?`<button class="pd${shPast?" op":""}" data-shpast>${SVG("i-chev")}Elmúlt · ${past.length}</button>${shPast?past.map(card).join(""):""}`:""}
  ${S.shows.length?`<p class="msft">Hosszan nyomva egy előadást szerkeszthetsz vagy törölhetsz.</p>`:`<p class="hint">Még nincs előadás. A + gombbal vehetsz fel újat.</p>`}`;
}
PGR["v-shows"]=renderShows2;
function showSheet(x,pre){
 /* pre: a Műsor tájelőadásából előre kitöltött adatok (név, helyszín, dátum) és egy „csak naptárba” lehetőség */
 const P=x||pre||null;
 const prev=S.shows.filter(o=>o!==x&&o.it.length).sort((a,b)=>b.id-a.id)[0];
 sheet({title:x?"Előadás szerkesztése":pre?"Táj felvétele":"Új előadás",right:x?"Mentés":pre?"Felvétel":"Létrehozás",
  body:`<div class="fl"><div><label style="width:84px">Név</label><input data-sf="n" value="${esc(P?P.n:"")}" placeholder="pl. Hamlet"></div><div><label style="width:84px">Helyszín</label><input data-sf="v" value="${esc(P?P.v||"":"")}" placeholder="pl. Pápa"></div></div>
   <div class="fl"><div><label style="width:84px">Dátum</label><input type="date" data-sf="d" value="${esc(P?P.d:"")}"></div><div><label style="width:84px">Indulás</label><input type="time" data-sf="t" value="${esc(x?x.t:"")}"></div></div>
   ${!x&&prev?`<label class="tplr"><input type="checkbox" data-scopy hidden><i class="tg"></i><div class="tx"><b>Checklist átvétele</b><span>„${esc(prev.n)}” ${prev.it.length} pontja, kipipálatlanul</span></div></label>`:""}
   ${pre&&pre.cal?'<button class="btn2 sec" data-scal>Csak a naptárba</button>':""}${x?'<button class="btn2 red" data-sdel>Előadás törlése</button>':'<div class="note">Értesítés: előző nap 18:00, aznap 7:00 és indulás előtt 1 órával, ha be van kapcsolva.</div>'}`,
  onOpen:B=>{const c=B.querySelector("[data-scopy]");if(c)c.addEventListener("change",()=>B.querySelector(".tplr .tg").classList.toggle("on",c.checked));
   const d=B.querySelector("[data-sdel]");if(d)d.onclick=async()=>{if(!await ask("Törlöd az előadást?","Törlés"))return;S.shows=S.shows.filter(o=>o!==x);save();if(PG["v-shows"])subBack();renderShows();sheetClose()};
   const cl=B.querySelector("[data-scal]");if(cl)cl.onclick=()=>{sheetClose();pre.cal()};
   if(!x&&!pre)setTimeout(()=>B.querySelector('[data-sf="n"]').focus(),350)},
  onRight:B=>{const g=k=>B.querySelector(`[data-sf="${k}"]`).value.trim();if(!g("n")){toast("Adj nevet");return false}
   if(x){Object.assign(x,{n:g("n"),v:g("v"),d:g("d"),t:g("t")});if(x.d!==g("d"))x.f1=x.f2=false}
   else{const c=B.querySelector("[data-scopy]");S.shows.push({id:uid(),n:g("n"),v:g("v"),d:g("d"),t:g("t"),it:c&&c.checked&&prev?prev.it.map(i=>({t:i.t,d:false})):[],f1:false,f2:false});
    if(pre)toast("Felvéve a Tájak közé");
    if(window.Notification&&Notification.permission==="default")Notification.requestPermission()}
   save();renderShows()}});
}
let shPress=null,shLong=false;
$("shx2").addEventListener("pointerdown",e=>{const c=e.target.closest("[data-sho],[data-sci]");if(!c)return;shLong=false;shPress=setTimeout(()=>{shLong=true;
 if(c.dataset.sho)showSheet(fs(c.dataset.sho));
 else{const s=fs(PG["v-shows"]),i=+c.dataset.sci;ask("Törlöd ezt a pontot?\n\n„"+s.it[i].t+"”","Törlés").then(ok=>{if(ok){s.it.splice(i,1);save();renderShows()}})}},600)});
["pointerup","pointercancel","pointerleave"].forEach(t=>$("shx2").addEventListener(t,()=>clearTimeout(shPress)));
$("shx2").addEventListener("click",e=>{
 if(shLong){shLong=false;return}
 const o=e.target.closest("[data-sho]");if(o){subOpen("v-shows",o.dataset.sho);return}
 if(e.target.closest("[data-shpast]")){shPast=!shPast;renderShows2();return}
 const c=e.target.closest("[data-shcal]");if(c){const b=document.createElement("button");b.dataset.sk=c.dataset.shcal;$("shows").appendChild(b);b.click();b.remove();return}
 const it=e.target.closest("[data-sci]");if(it){const s=fs(PG["v-shows"]),x=s.it[+it.dataset.sci];x.d=!x.d;save();
  it.classList.toggle("dn",x.d);const pr=prog(s),X=$("shx2");X.querySelector("[data-clc]").textContent=`${pr.dn} / ${s.it.length} kész`;X.querySelector("[data-clp]").style.width=pr.p+"%";return}
 if(e.target.closest("[data-scadd]")){const s=fs(PG["v-shows"]),v=$("shx2").querySelector("[data-scn]").value.trim();if(!v)return;s.it.push({t:v,d:false});save();renderShows();
  setTimeout(()=>{const a=$("shx2").querySelector("[data-scn]");if(a)a.focus();window.scrollTo(0,document.body.scrollHeight)},20)}
});
$("shx2").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.closest("[data-scn]"))$("shx2").querySelector("[data-scadd]").click()});

/* ---- Szabad DMX (új felület): hány csatorna kell, vonalanként 512-es sáv, egy vonal teljes rácsa, kiválasztott kezdőcím ---- */
function renderFree2(){
 const X=$("frx");if(!X)return;
 if(!X.dataset.init){X.dataset.init=1;X.innerHTML=`<div id="frlk"></div><div id="frb"></div>`;const lk=document.querySelector('#v-free [data-tlock="vil"]');if(lk)$("frlk").appendChild(lk)}
 const B=$("frb");
 if(LOCK.vil()){B.innerHTML="";return}
 const src=freeSrc();
 if(!src.length){B.innerHTML=`<p class="hint">Ehhez kell egy patch: tölts be egy MA2 XML fájlt a Patch oldalon, és itt látszik, hol van szabad DMX cím.</p><button class="btn2" data-go="v-patch">Patch megnyitása</button>`;return}
 if(!src.some(o=>o.k===frSel))frSel=src[0].k;
 const cur=src.find(o=>o.k===frSel),{U,unk}=freeMap(cur.files);
 const vl=cur.b?frLines().map(v=>+v.univerzum).filter(u=>u>=1):[];
 const us=(vl.length?vl:Object.keys(U).map(Number)).filter((u,i,a)=>a.indexOf(u)===i).sort((a,b)=>a-b);
 const n=Math.max(0,Math.min(512,parseInt($("fch").value,10)||0));
 const lab=u=>{const nm=frName(cur,u);return `${u}. vonal${nm?" · "+esc(nm):""}`};
 const u0=PG["v-free"];
 if(u0){const m=U[u0],runs=freeRuns(m),used=m?m.slice(1).filter(Boolean).length:0,fit=r=>n&&r[1]-r[0]+1>=n;
  let cells="";for(let a=1;a<=512;a++){const fr=!(m&&m[a]);cells+=`<i class="${!fr?"o":runs.some(r=>fit(r)&&a>=r[0]&&a<=r[1])?"f":""}"></i>`}
  B.innerHTML=subHead(lab(u0))+`<div class="hint">${used} foglalt, ${512-used} szabad${n?" · "+n+" csatorna kell":""}</div><div class="grid512">${cells}</div>
   <div class="rng">${runs.map(r=>`<button class="${fit(r)?"ok":""}" data-frr="${r[0]}:${r[1]}"><b>${u0}.${String(r[0]).padStart(3,"0")} – ${u0}.${String(r[1]).padStart(3,"0")}</b><span>${r[1]-r[0]+1} csatorna${fit(r)?" · befér":""}</span></button>`).join("")||'<div><span>Nincs szabad hely</span></div>'}</div>
   <p class="msft">Koppints egy szabad szakaszra a kezdőcímhez.</p>`;
  frGrid();return;
 }
 const cards=us.map(u=>{const m=U[u],runs=freeRuns(m),used=m?m.slice(1).filter(Boolean).length:0,len=r=>r[1]-r[0]+1,fits=runs.filter(r=>n&&len(r)>=n),big=runs.reduce((s,r)=>Math.max(s,len(r)),0);
  let seg="",p=1;const bar=(c,a,b)=>{seg+=`<i style="left:${(a-1)/5.12}%;width:${(b-a+1)/5.12}%;background:${c}"></i>`};
  runs.forEach(r=>{if(r[0]>p)bar("var(--wsolid)",p,r[0]-1);if(n&&len(r)>=n)bar("#34c759",r[0],r[1]);p=r[1]+1});if(p<=512)bar("var(--wsolid)",p,512);
  return `<button class="uc" data-fru="${u}"><div class="r1"><b>${lab(u)}</b>${n?(fits.length?`<span>befér ${fits.length} helyre</span>`:`<span class="no">nem fér be</span>`):`<span class="no">legnagyobb hely ${big}</span>`}</div><div class="ubar">${seg}</div><div class="r2">${fits.length?`első szabad: ${u}.${String(fits[0][0]).padStart(3,"0")} · `:""}foglalt ${used}/512</div></button>`}).join("");
 B.innerHTML=`<button class="loc" data-frloc>${esc(cur.n)} ${SVG("i-chev")}</button>
  <div class="need"><span class="k" style="font-size:12px;font-weight:600;color:var(--wmu)">Hány csatorna kell?</span><div class="row4"><input id="fch2" inputmode="numeric" maxlength="3" value="${n||""}" placeholder="0"><small>csatorna</small></div>
   <div class="pre">${[1,8,16,24,41].map(v=>`<button class="${v===n?"on":""}" data-frn="${v}">${v}</button>`).join("")}</div></div>
  <div class="leg"><span><i style="background:var(--wsolid)"></i>foglalt</span><span><i style="background:var(--wfield)"></i>szabad</span><span><i style="background:#34c759"></i>ide befér</span></div>
  ${unk?`<div class="hint">${unk} lámpának nem ismert a csatornaszáma, ezek 1 csatornával számolnak (a Patch oldalon megadható).</div>`:""}${cards}`;
}
PGR["v-free"]=renderFree2;
/* 32 oszlop, egész pixeles cellák és rések: így minden kocka ugyanakkora */
function frGrid(){const g=document.querySelector("#frx .grid512");if(!g)return;const w=g.clientWidth-24,gap=2,c=Math.max(4,Math.floor((w-31*gap)/32));
 g.style.gridTemplateColumns=`repeat(32,${c}px)`;g.style.gap=gap+"px";g.style.justifyContent="center"}
addEventListener("resize",()=>{if(PG["v-free"])frGrid()});
const frSetN=v=>{$("fch").value=v;renderFree2()};
$("frx").addEventListener("input",e=>{if(e.target.id==="fch2"){$("fch").value=e.target.value.replace(/\D/g,"");clearTimeout(renderFree2.t);renderFree2.t=setTimeout(()=>{renderFree2();const i=$("fch2");if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},350)}});
$("frx").addEventListener("click",e=>{
 const nn=e.target.closest("[data-frn]");if(nn){frSetN(nn.dataset.frn);return}
 const u=e.target.closest("[data-fru]");if(u){subOpen("v-free",+u.dataset.fru);return}
 if(e.target.closest("[data-frloc]")){const src=freeSrc();sheet({title:"Patch forrása",left:"",right:"Kész",body:`<div class="kv">${src.map(o=>`<button data-frs="${o.k}"><span style="color:var(--wtx)">${esc(o.n)}</span><b>${o.k===frSel?"✓":""}</b></button>`).join("")}</div>`,
  onOpen:B=>B.addEventListener("click",e=>{const b=e.target.closest("[data-frs]");if(b){frSel=b.dataset.frs;sheetClose();renderFree2()}})});return}
 const r=e.target.closest("[data-frr]");if(r){const [a,b]=r.dataset.frr.split(":").map(Number),u0=PG["v-free"],n=parseInt($("fch").value,10)||0,st=`${u0}.${String(a).padStart(3,"0")}`,end=n?Math.min(b,a+n-1):b;
  sheet({title:`${u0}. vonal`,left:"",right:"Kész",body:`<div style="padding:0 4px 14px"><div class="s1">${n?`Ide fér a ${n} csatornás lámpa`:"Szabad szakasz kezdete"}</div><div class="big3">${st}</div><div class="s3">${st} – ${u0}.${String(end).padStart(3,"0")} · abszolút ${(u0-1)*512+a}</div></div>
   <div style="display:flex;gap:8px"><button class="btn2" style="flex:1;margin:0" data-frdip="${a}">${SVG("i-dip")}DIP kapcsolón</button><button class="btn2 sec" style="flex:1;margin:0" data-frcp="${st}">Másolás</button></div>`,
   onOpen:B=>B.addEventListener("click",e=>{const d=e.target.closest("[data-frdip]"),c=e.target.closest("[data-frcp]");
    if(d){ad=Math.min(511,+d.dataset.frdip);sheetClose();renderDip();go("v-dmx")}else if(c){copy(c.dataset.frcp);toast("Másolva")}})})}
});

/* ---- Patch számoló (új felület): négy nagy mező, gépelés közben számol, sárga sor az univerzumváltásnál ---- */
let cxTxt="";
function renderCalc2(){
 const X=$("cx");if(!X)return;
 if(!X.dataset.init){X.dataset.init=1;
  const T={};S.theatres.forEach(t=>t.stages.forEach(s2=>s2.files.forEach(f=>{const R=typeCh(f.fx);f.fx.forEach(x=>{const c=chOf(R,x.t||"?");if(x.id&&c>1)T[tNev(x.t)]=c})})));
  const tps=Object.entries(T).slice(0,8);
  X.innerHTML=`<div class="hint">Egymás utáni lámpák címei · gépelés közben számol</div>
   ${tps.length?`<div class="tpc">${tps.map(([n,c])=>`<button data-cc="${c}">${esc(n)}<small>${c}</small></button>`).join("")}</div>`:""}
   <div class="pin"><label><span>Kezdő univerzum</span><input data-cf="u" inputmode="numeric" value="1"></label><label><span>Kezdő cím</span><input data-cf="a" inputmode="numeric" value="1"></label>
    <label><span>Csatorna / lámpa</span><input data-cf="c" inputmode="numeric" value="1"></label><label><span>Lámpák száma</span><input data-cf="n" inputmode="numeric" value="12"></label></div>
   <div class="sum2"><span class="st2"></span><b class="rg"></b></div><div class="out"></div>`;
 }
 const f=k=>X.querySelector(`[data-cf="${k}"]`),g=(k,a,b)=>Math.min(b,Math.max(a,parseInt(f(k).value,10)||a));
 let u=g("u",1,9999),a=g("a",1,512);const c=g("c",1,512),n=g("n",0,500);
 const L=[],T=[];let first="",last="";
 for(let i=0;i<n;i++){if(a+c-1>512){u++;a=1;L.push(`<div class="jump">↓ nem fér be, a(z) ${u}. univerzumban folytatódik</div>`)}
  const s1=`${u}.${String(a).padStart(3,"0")}`,e1=`${u}.${String(a+c-1).padStart(3,"0")}`;if(!first)first=s1;last=e1;
  L.push(`<div><span>#${i+1}</span><b>${s1}</b><em>– ${e1}</em></div>`);T.push(`#${i+1}   ${s1}`);a+=c}
 X.querySelector(".out").innerHTML=L.join("")||`<div><span></span><b>–</b></div>`;
 X.querySelector(".st2").textContent=`${n} lámpa · ${n*c} csatorna`;X.querySelector(".rg").textContent=first?`${first} – ${last}`:"";
 X.querySelectorAll("[data-cc]").forEach(t=>t.classList.toggle("on",+t.dataset.cc===c));
 cxTxt=T.join("\n");
}
$("cx").addEventListener("input",()=>renderCalc2());
$("cx").addEventListener("click",e=>{const t=e.target.closest("[data-cc]");if(t){$("cx").querySelector('[data-cf="c"]').value=t.dataset.cc;renderCalc2()}});
ACTF.calcShare=()=>sheet({title:"Megosztás",left:"",right:"Kész",body:`<div class="cpy">${esc(cxTxt||"Nincs mit megosztani.")}</div><div style="display:flex;gap:8px"><button class="btn2" style="flex:1;margin:0" data-cxc>Másolás</button>${navigator.share?'<button class="btn2 sec" style="flex:1;margin:0" data-cxs>Küldés…</button>':""}</div>`,
 onOpen:B=>B.addEventListener("click",e=>{if(e.target.closest("[data-cxc]")){copy(cxTxt);toast("Másolva")}else if(e.target.closest("[data-cxs]"))navigator.share({text:cxTxt}).catch(()=>{})})});

/* ---- Gépállás (új felület): előadások, képes lámpakártyák, lámpa lapon, beállítás mód teljes képernyőn ---- */
function renderGep2(){
 const X=$("gx");if(!X)return;
 const id=PG["v-gep"],g=id&&gp(id);
 if(g){
  X.innerHTML=`<div class="pt sub"><button class="rb" data-subback aria-label="Vissza">${SVG("i-back")}</button><b style="flex:1">${esc(g.n)}</b><button class="rb" data-gsh aria-label="Megosztás">${SVG("i-qr")}</button><button class="rb" data-gadd aria-label="Új lámpa">${SVG("i-plus")}</button></div>
   <div class="gtop"><span class="hint" style="padding:0">Gépállás · ${g.items.length} lámpa</span>${g.items.length?`<button class="gst" data-gfoc>Beállítás indítása</button>`:""}</div>
   ${g.items.length?`<div class="gl">${g.items.map((it,i)=>{const im=it.imgs||[];return `<button class="gc${im.length?"":" nop"}" data-gci="${it.id}"><div class="ph2">${im.length?`<img data-k="${esc(im[0])}" alt="">`:SVG("i-cam")}<b>${i+1}</b>${im.length>1?`<em>${im.length} kép</em>`:""}</div><div class="tx2"><b>${esc(it.n)}</b><span>${esc(it.w||"–")}</span></div></button>`}).join("")}</div>`
   :`<p class="hint">Még nincs lámpa. A + gombbal vehetsz fel, fotóval együtt.</p>`}`;
  imgLazy("#gx img[data-k]");return;
 }
 X.innerHTML=`<div class="hint">Lámpák iránya és fotója, előadásonként</div>
  ${S.gep.map(g=>`<button class="shw" data-gop="${g.id}"><div class="tx"><b>${esc(g.n)}</b><span>${g.items.length} lámpa · ${g.items.reduce((a,x)=>a+(x.imgs||[]).length,0)} kép</span></div>${SVG("i-chev","ic ch")}</button>`).join("")}
  ${S.gep.length?`<p class="msft">Hosszan nyomva egy előadást átnevezhetsz vagy törölhetsz.</p>`:`<p class="hint">Még nincs mentett előadás. A + gombbal hozhatsz létre egyet.</p>`}`;
}
PGR["v-gep"]=renderGep2;
function gepLampSheet(g,it){
 const im=it?it.imgs||[]:[];
 sheet({title:it?"Lámpa":"Új lámpa",right:it?"Mentés":"Hozzáadás",
  body:`<div class="fl"><div><label style="width:84px">Lámpa</label><input data-gln value="${esc(it?it.n:"")}" placeholder="pl. Fresnel 650 [Szín]"></div><div><label style="width:84px">Hova néz</label><input data-glw value="${esc(it?it.w||"":"")}" placeholder="pl. DSL, 3 m mélyen"></div></div>
   ${im.length?`<div class="gth">${im.map((k,j)=>`<img data-k="${esc(k)}" data-glb="${j}" alt="">`).join("")}</div>`:""}
   <button class="phb" data-glph>${SVG("i-cam")}${im.length?"Még egy fotó":"Fotó a lámpáról vagy a fényfoltról"}</button>
   ${it?'<button class="btn2 red" data-gldel>Lámpa törlése</button>':""}`,
  onOpen:B=>{imgLazy("#shx img[data-k]");if(!it)setTimeout(()=>B.querySelector("[data-gln]").focus(),350);
   B.addEventListener("click",async e=>{
    const lb=e.target.closest("[data-glb]");if(lb){openLb(it.imgs,+lb.dataset.glb);return}
    if(e.target.closest("[data-glph]")){let x=it;const n=B.querySelector("[data-gln]").value.trim(),w=B.querySelector("[data-glw]").value.trim();
     if(!x){if(!n){toast("Előbb add meg a lámpát");return}x={id:uid(),n,w,imgs:[]};g.items.push(x)}else{x.n=n||x.n;x.w=w}
     save();gTarget={g:String(g.id),it:String(x.id)};sheetClose();renderGep();$("gf").click();return}
    if(e.target.closest("[data-gldel]")){if(!await ask("Biztosan törlöd ezt a lámpát?","Törlés"))return;(it.imgs||[]).forEach(k=>imgDel(k).catch(()=>{}));g.items=g.items.filter(x=>x!==it);save();renderGep();sheetClose()}})},
  onRight:B=>{const n=B.querySelector("[data-gln]").value.trim(),w=B.querySelector("[data-glw]").value.trim();if(!n){toast("Add meg a lámpát");return false}
   if(it){it.n=n;it.w=w}else g.items.push({id:uid(),n,w,imgs:[]});save();renderGep()}});
}
ACTF.gepNew=()=>sheet({title:"Új előadás",right:"Létrehozás",body:`<div class="fl"><div><label>Név</label><input data-ggn placeholder="pl. Hamlet, Nagyszínpad"></div></div>`,
 onOpen:B=>setTimeout(()=>B.querySelector("[data-ggn]").focus(),350),
 onRight:B=>{const n=B.querySelector("[data-ggn]").value.trim();if(!n){toast("Adj nevet");return false}const g={id:uid(),n,items:[]};S.gep.push(g);save();renderGep()}});
/* beállítás mód: lámpánként nagy kép, nagy betű, Előző / Következő */
let gfI=0;
async function gfocShow(){const g=gp(PG["v-gep"]);if(!g||!g.items.length)return gfocClose();const it=g.items[gfI],k=(it.imgs||[])[0];let src="";if(k){try{src=await imgGet(k)||""}catch(e){}}
 $("gfoc").innerHTML=`<div class="focus"><div class="ph3">${src?`<img src="${src}" alt="">`:`<div class="noph">${SVG("i-cam")}<span>Nincs fotó</span></div>`}</div>
  <div class="ft"><button class="rb" data-gfx aria-label="Bezárás">${SVG("i-x")}</button><span>${gfI+1} / ${g.items.length}</span><button class="rb" data-gfl aria-label="Képek" ${k?"":"disabled"}>${SVG("i-photo")}</button></div>
  <div class="fb"><span class="k">${esc(g.n)} · ${gfI+1}. lámpa</span><h3>${esc(it.n)}</h3><p>${esc(it.w||"")}</p></div>
  <div class="nav2"><button data-gfp ${gfI?"":"disabled"}>Előző</button><button class="pr" data-gfn>${gfI<g.items.length-1?"Következő":"Kész"}</button></div></div>`}
function gfocOpen(){gfI=0;$("gfoc").hidden=false;document.body.classList.add("noscroll");gfocShow();navSync()}
function gfocClose(){$("gfoc").hidden=true;$("gfoc").innerHTML="";document.body.classList.remove("noscroll")}
$("gfoc").addEventListener("click",e=>{const g=gp(PG["v-gep"]);
 if(e.target.closest("[data-gfx]"))gfocClose();
 else if(e.target.closest("[data-gfl]")){const it=g.items[gfI];openLb(it.imgs,0)}
 else if(e.target.closest("[data-gfp]")){gfI=Math.max(0,gfI-1);gfocShow()}
 else if(e.target.closest("[data-gfn]")){if(gfI<g.items.length-1){gfI++;gfocShow()}else gfocClose()}});
let gPress=null,gLong=false;
$("gx").addEventListener("pointerdown",e=>{const c=e.target.closest(".shw[data-gop]");if(!c)return;gLong=false;gPress=setTimeout(()=>{gLong=true;const g=gp(c.dataset.gop);
 sheet({title:esc(g.n),left:"",right:"Kész",body:`<div class="kv"><button data-ggren><span style="color:var(--wtx)">Átnevezés</span></button><button data-ggdel><span style="color:#ff3b30">Törlés</span></button></div>`,
  onOpen:B=>B.addEventListener("click",async e=>{if(e.target.closest("[data-ggren]")){const n=await askText("Előadás új neve:",g.n);if(n&&n.trim()){g.n=n.trim();save();renderGep();sheetClose()}}
   else if(e.target.closest("[data-ggdel]")){if(await ask("Biztosan törlöd ezt az előadást a lámpáival és képeivel együtt?","Törlés")){g.items.forEach(it=>(it.imgs||[]).forEach(k=>imgDel(k).catch(()=>{})));S.gep=S.gep.filter(x=>x!==g);save();renderGep();sheetClose()}}})})},600)});
["pointerup","pointercancel","pointerleave"].forEach(t=>$("gx").addEventListener(t,()=>clearTimeout(gPress)));
$("gx").addEventListener("click",e=>{
 if(gLong){gLong=false;return}
 const o=e.target.closest("[data-gop]");if(o){subOpen("v-gep",o.dataset.gop);return}
 const g=gp(PG["v-gep"]);if(!g)return;
 if(e.target.closest("[data-gsh]")){gepShare(g);return}
 if(e.target.closest("[data-gadd]")){gepLampSheet(g,null);return}
 if(e.target.closest("[data-gfoc]")){gfocOpen();return}
 const c=e.target.closest("[data-gci]");if(c)gepLampSheet(g,g.items.find(x=>String(x.id)===c.dataset.gci));
});

/* ---- iPad / web: bal oldali menüsáv (700 px felett); telefonon az alsó sáv és a kirepülő menü marad ---- */
function wnavBuild(){
 const A=document.querySelector("aside.side");if(!A)return;
 let N=$("wnav");if(!N){N=document.createElement("nav");N.id="wnav";A.appendChild(N);
  N.addEventListener("click",e=>{const b=e.target.closest("[data-wn]");if(b){go(b.dataset.wn);return}if(e.target.closest("[data-wlive]"))rmOpen()})}
 const it=id=>{const m=document.querySelector(`.mi[data-go="${id}"]`);if(!m)return "";return `<button class="wn" data-wn="${id}">${m.querySelector("svg").outerHTML}<span>${esc(m.querySelector("b").textContent)}</span></button>`};
 const top=["v-ma","v-musor","v-beo"],rest=[...document.querySelectorAll("#v-misc .mi[data-go]")].map(m=>m.dataset.go).filter((k,i,a)=>!top.includes(k)&&k!=="v-set"&&a.indexOf(k)===i);
 N.innerHTML=`<div class="wbrand"><i class="wlogo">PT</i><b>Pocket Theatre</b></div>${top.map(it).join("")}<h4>Eszközök</h4>${rest.map(it).join("")}<div class="wsp"></div>
  <button class="wlive" data-wlive><i></i><span>Remote · ${esc($("rmn")?$("rmn").textContent:"")}</span><em>Megnyitás</em></button>
  <button class="wn" data-wn="v-set"><svg class="i" viewBox="0 0 24 24"><use href="#i-gear"/></svg><span>Beállítások</span></button>`;
 wnavSync();
}
function wnavSync(){const N=$("wnav");if(!N)return;const c=navCur();N.querySelectorAll("[data-wn]").forEach(b=>b.classList.toggle("on",b.dataset.wn===c));
 const l=N.querySelector(".wlive span");if(l&&$("rmn"))l.textContent="Remote · "+$("rmn").textContent}
safe(wnavBuild);
/* telefonon a kijelölés (fekete pirula) csúszva megy át az alsó menü gombjai között */
safe(()=>{const sd=document.querySelector(".side");if(!sd)return;const ind=document.createElement("i");ind.id="nind";sd.prepend(ind);
 const up=()=>{const b=document.body.classList.contains("lopen")?$("mnu"):sd.querySelector("button.on:not(#mnu)");
  if(!phone.matches||!b||!b.offsetWidth){ind.style.opacity=0;return}
  ind.style.opacity=1;ind.style.width=b.offsetWidth+"px";ind.style.transform=`translateX(${b.offsetLeft}px)`};
 new MutationObserver(up).observe(sd,{subtree:true,attributes:true,attributeFilter:["class"]});
 new MutationObserver(up).observe(document.body,{attributes:true,attributeFilter:["class"]});
 addEventListener("resize",up);requestAnimationFrame(()=>{ind.style.transition="none";up();ind.offsetWidth;ind.style.transition=""})});

/* indulás a kezdőoldalon (az alsó menü első gombja); a fájl végén áll, mert az oldalak rajzolásához minden fenti rész kell */
safe(()=>{if(navCur()==="v-console"&&home()!=="v-console")go(home());else{const c=navCur();document.body.classList.toggle("home",c==="v-ma"||c==="v-musor");renderMa()}});
})();

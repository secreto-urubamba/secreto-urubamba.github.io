'use strict';
// Evita que el panel se cargue dentro de un iframe (clickjacking).
if(window.top!==window.self){document.documentElement.replaceChildren();throw new Error('frame');}
const API='https://api.github.com',IDLE=15*60*1000,MAX_IMG=12*1024*1024;
const $=s=>document.querySelector(s);
const h=(t,a,...k)=>{const e=document.createElement(t);for(const n in a||{}){const v=a[n];if(v==null||v===false)continue;
 if(n==='class')e.className=v;else if(n.startsWith('on')&&typeof v==='function')e.addEventListener(n.slice(2),v);else e.setAttribute(n,v===true?'':v);}
 for(const c of k.flat()){if(c!=null&&c!==false)e.append(c.nodeType?c:String(c));}return e;};
const S=(v,n)=>String(v??'').trim().slice(0,n);

let token=null,repo=null,data=null,sha=null,dirty=false,tab='n',idle=null,fails=0,lock=0,idleOn=false;
const pending=new Map(),pendingURL=new Map();

function say(t,k){const s=$('#status');s.textContent=t||'';s.className=k||'';}
const dirtyUp=()=>{dirty=true;$('#pub').disabled=false;};

async function gh(path,opt={}){
 const r=await fetch(API+path,{...opt,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',
  headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',Authorization:'Bearer '+token,...(opt.body?{'Content-Type':'application/json'}:{})}});
 let j=null;try{j=await r.json();}catch{}
 if(!r.ok){const e=new Error((j&&j.message)||('HTTP '+r.status));e.status=r.status;throw e;}
 return j;}
const base=()=>`/repos/${repo.o}/${repo.n}`;
const enc=s=>{let b='';new TextEncoder().encode(s).forEach(x=>b+=String.fromCharCode(x));return btoa(b);};
const blobB64=b=>new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=ko;r.readAsDataURL(b);});

const blank=()=>({version:1,negocio:{},secciones:[{clave:'comida',titulo:'Comida',categorias:[]},{clave:'cocteles',titulo:'Cócteles',categorias:[]},{clave:'bebidas',titulo:'Bebidas',categorias:[]}]});
async function loadData(){
 try{const j=await gh(`${base()}/contents/data/menu.json?ref=${encodeURIComponent(repo.b)}`);sha=j.sha;
  data=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\s/g,'')),c=>c.charCodeAt(0))));}
 catch(e){if(e.status!==404)throw e;sha=null;data=blank();}
 if(!data.negocio||typeof data.negocio!=='object')data.negocio={};
 if(!Array.isArray(data.secciones))data.secciones=blank().secciones;
 data.secciones.forEach(s=>{if(!Array.isArray(s.categorias))s.categorias=[];s.categorias.forEach(c=>{if(!Array.isArray(c.items))c.items=[];});});}

/* ---------- sesión ---------- */
async function login(e){
 e.preventDefault();
 if(Date.now()<lock)return say('Demasiados intentos. Espera un minuto.','err');
 const f=e.target.elements,o=f.owner.value.trim(),n=f.repo.value.trim(),b=f.branch.value.trim()||'main',t=f.token.value.trim();
 if(!/^[A-Za-z0-9-]{1,39}$/.test(o)||!/^[\w.-]{1,100}$/.test(n)||!/^[\w./-]{1,100}$/.test(b)||!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,255}$/.test(t))
  return say('Revisa los datos: el token debe ser un token de GitHub válido.','err');
 token=t;f.token.value='';repo={o,n,b};say('Verificando…');
 try{
  const r=await gh(base());
  if(!r.permissions||!r.permissions.push)throw new Error('este token no tiene permiso de escritura en el repositorio.');
  localStorage.setItem('secreto_repo',JSON.stringify(repo));
  await loadData();fails=0;say('');startIdle();$('#login').hidden=true;$('#app').hidden=false;render();
 }catch(err){token=null;if(++fails>=5){lock=Date.now()+60000;fails=0;}say('No se pudo entrar: '+err.message,'err');}}
function logout(msg){token=null;data=null;sha=null;dirty=false;pending.clear();pendingURL.forEach(u=>URL.revokeObjectURL(u));pendingURL.clear();
 clearTimeout(idle);$('#app').hidden=true;$('#login').hidden=false;$('#main').replaceChildren();say(msg||'Sesión cerrada.');}
function startIdle(){
 const r=()=>{if(!token)return;clearTimeout(idle);idle=setTimeout(()=>logout('Sesión cerrada por inactividad.'),IDLE);};
 if(!idleOn){idleOn=true;['click','keydown','pointerdown','scroll'].forEach(ev=>addEventListener(ev,r,{passive:true}));}
 r();}
addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});

/* ---------- campos ---------- */
function input(label,obj,key,o={}){
 const el=h(o.area?'textarea':'input',{type:o.area?null:(o.type||'text'),maxlength:o.type==='number'?null:(o.max||200),rows:o.area?4:null,step:o.step,min:o.min,max:o.maxv,autocomplete:'off'});
 el.value=o.get?o.get(obj[key]):(obj[key]??'');
 el.addEventListener('input',()=>{obj[key]=o.set?o.set(el.value):el.value;dirtyUp();});
 return h('label',{class:'f'},h('span',null,label),el);}
const lines=(sep,max)=>({get:a=>(Array.isArray(a)?a:[]).join(sep),set:s=>s.split(sep==='\n'?'\n':/\n{2,}/).map(x=>x.trim()).filter(Boolean).slice(0,max)});

async function processImage(f){
 if(!/^image\/(jpeg|png|webp)$/.test(f.type))throw new Error('Formato no permitido. Usa JPG, PNG o WebP.');
 if(f.size>MAX_IMG)throw new Error('La imagen supera 12 MB.');
 let bmp;try{bmp=await createImageBitmap(f);}catch{throw new Error('No se pudo leer la imagen.');}
 const s=Math.min(1,1400/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
 c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);bmp.close();
 // Re-codificar en canvas elimina metadatos (EXIF/GPS) y cualquier contenido incrustado.
 let b=await new Promise(r=>c.toBlob(r,'image/webp',.85));
 if(!b||b.type!=='image/webp')b=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));
 if(!b)throw new Error('No se pudo procesar la imagen.');return b;}

function imageField(label,obj,key){
 const prev=h('img',{class:'pv',alt:''});
 const upd=()=>{const p=obj[key];prev.hidden=!p;if(p)prev.src=pendingURL.get(p)||('../'+p);else prev.removeAttribute('src');};
 const file=h('input',{type:'file',accept:'image/jpeg,image/png,image/webp'});
 file.addEventListener('change',async()=>{const f=file.files[0];if(!f)return;
  try{const b=await processImage(f),rnd=crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
   const p=`images/img-${Date.now().toString(36)}-${rnd}.${b.type==='image/webp'?'webp':'jpg'}`;
   pending.set(p,b);pendingURL.set(p,URL.createObjectURL(b));obj[key]=p;upd();dirtyUp();say('');}
  catch(e){say(e.message,'err');}file.value='';});
 upd();
 return h('div',{class:'f img'},h('span',null,label),prev,h('div',{class:'bt'},file,h('button',{type:'button',class:'sm',onclick:()=>{obj[key]='';upd();dirtyUp();}},'Quitar')));}

/* ---------- vistas ---------- */
const mv=(a,i,d)=>{const j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];dirtyUp();render();};
const rm=(a,i,m)=>{if(confirm(m)){a.splice(i,1);dirtyUp();render();}};
const ctl=(a,i,m)=>h('div',{class:'ctl'},
 h('button',{type:'button',class:'sm','aria-label':'Subir',onclick:()=>mv(a,i,-1)},'↑'),
 h('button',{type:'button',class:'sm','aria-label':'Bajar',onclick:()=>mv(a,i,1)},'↓'),
 h('button',{type:'button',class:'sm dg',onclick:()=>rm(a,i,m)},'Eliminar'));

function negocioForm(){const n=data.negocio;
 return h('div',{class:'card'},
  h('div',{class:'grid'},input('Nombre del negocio',n,'nombre',{max:80}),input('Eslogan',n,'eslogan',{max:120}),input('Ubicación (ciudad)',n,'ubicacion',{max:80}),
   input('Dirección',n,'direccion',{max:160}),input('Horario de atención',n,'horario',{max:160}),input('Instagram (sin @)',n,'instagram',{max:40}),
   input('Facebook (URL https://facebook.com/…)',n,'facebook',{max:200})),
  input('Teléfonos de delivery (uno por línea, con +51)',n,'telefonos',{area:1,max:200,...lines('\n',6)}),
  input('Saludo de bienvenida',n,'saludo',{max:160}),
  input('Texto de bienvenida (separa párrafos con una línea en blanco)',n,'bienvenida',{area:1,max:2400,...lines('\n\n',6)}),
  input('Frases destacadas (una por línea)',n,'frases',{area:1,max:400,...lines('\n',4)}),
  input('Texto del pie de página',n,'pie',{max:200}),
  h('div',{class:'grid'},imageField('Logotipo',n,'logo'),imageField('Foto de portada',n,'portada'),imageField('Foto de ambiente (círculo)',n,'ambiente')));}

function itemCard(c,ii){const it=c.items[ii];
 const cb=h('input',{type:'checkbox'});cb.checked=it.disponible!==false;cb.addEventListener('change',()=>{it.disponible=cb.checked;dirtyUp();});
 return h('div',{class:'ih'},
  input('Nombre',it,'nombre',{max:80}),
  input('Descripción',it,'descripcion',{max:300}),
  input('Precio (S/)',it,'precio',{type:'number',step:'0.5',min:0,maxv:9999,get:v=>v??'',set:v=>v===''?null:Math.min(9999,Math.max(0,Number(v)||0))}),
  h('div',{class:'wide bt'},imageField('Foto del plato (opcional)',it,'imagen'),h('label',{class:'chk'},cb,'Disponible'),ctl(c.items,ii,'¿Eliminar este plato?')));}

function seccionForm(s){
 return h('div',{class:'grid1'},...s.categorias.map((c,ci)=>h('section',{class:'card'},
  h('div',{class:'ch'},input('Categoría',c,'titulo',{max:60}),input('Nota (opcional)',c,'nota',{max:80}),ctl(s.categorias,ci,'¿Eliminar la categoría y todos sus platos?')),
  c.items.map((_,ii)=>itemCard(c,ii)),
  h('button',{type:'button',class:'sm',onclick:()=>{c.items.push({nombre:'',descripcion:'',precio:null,imagen:'',disponible:true});dirtyUp();render();}},'+ Agregar plato'))),
  h('button',{type:'button',onclick:()=>{s.categorias.push({titulo:'Nueva categoría',nota:'',items:[]});dirtyUp();render();}},'+ Agregar categoría'));}

function render(){
 const y=scrollY,tabs=[{k:'n',t:'Negocio'},...data.secciones.map((s,i)=>({k:i,t:S(s.titulo,30)||'Sección'}))];
 if(tab!=='n'&&!data.secciones[tab])tab='n';
 $('#nav').replaceChildren(...tabs.map(x=>h('button',{type:'button',class:x.k===tab?'on':'',onclick:()=>{tab=x.k;render();scrollTo(0,0);}},x.t)));
 $('#main').replaceChildren(tab==='n'?negocioForm():seccionForm(data.secciones[tab]));scrollTo(0,y);}

/* ---------- guardar ---------- */
function clean(d){const n=d.negocio||{};const P=v=>(v==null||v===''||!isFinite(v))?null:Math.min(9999,Math.max(0,Number(v)));
 const L=(a,m,x)=>(Array.isArray(a)?a:[]).map(v=>S(v,m)).filter(Boolean).slice(0,x);
 return{version:1,negocio:{nombre:S(n.nombre,80),eslogan:S(n.eslogan,120),saludo:S(n.saludo,160),ubicacion:S(n.ubicacion,80),direccion:S(n.direccion,160),horario:S(n.horario,160),
  telefonos:L(n.telefonos,24,6),instagram:S(n.instagram,40).replace(/^@/,''),facebook:S(n.facebook,200),logo:S(n.logo,120),portada:S(n.portada,120),ambiente:S(n.ambiente,120),
  bienvenida:L(n.bienvenida,600,6),frases:L(n.frases,160,4),pie:S(n.pie,200)},
  secciones:(d.secciones||[]).slice(0,6).map(s=>({clave:S(s.clave,20),titulo:S(s.titulo,30),categorias:(s.categorias||[]).slice(0,40).map(c=>({titulo:S(c.titulo,60),nota:S(c.nota,80),
   items:(c.items||[]).slice(0,100).map(i=>({nombre:S(i.nombre,80),descripcion:S(i.descripcion,300),precio:P(i.precio),imagen:S(i.imagen,120),disponible:i.disponible!==false})).filter(i=>i.nombre)}))}))};}

async function publish(){
 const btn=$('#pub');btn.disabled=true;say('Publicando…');
 try{
  const out=clean(data),json=JSON.stringify(out,null,2)+'\n';
  if(json.length>400000)throw new Error('el archivo es demasiado grande.');
  const used=new Set(json.match(/images\/[\w.-]+/g)||[]);
  for(const [p,b] of [...pending]){if(!used.has(p)){pending.delete(p);continue;}
   await gh(`${base()}/contents/${p}`,{method:'PUT',body:JSON.stringify({message:'Admin: subir imagen',content:await blobB64(b),branch:repo.b})});pending.delete(p);}
  const body={message:'Admin: actualizar carta',content:enc(json),branch:repo.b};if(sha)body.sha=sha;
  const r=await gh(`${base()}/contents/data/menu.json`,{method:'PUT',body:JSON.stringify(body)});
  sha=r.content.sha;dirty=false;say('Publicado. GitHub Pages tardará 1–2 minutos en mostrar los cambios.','ok');
 }catch(e){btn.disabled=false;
  say(e.status===409||e.status===422?'El archivo cambió en GitHub. Descarga un respaldo, recarga el panel y vuelve a intentarlo.':'Error al publicar: '+e.message,'err');}}

function backup(){const u=URL.createObjectURL(new Blob([JSON.stringify(clean(data),null,2)],{type:'application/json'}));
 const a=h('a',{href:u,download:'menu-respaldo.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);}

/* ---------- inicio ---------- */
(function init(){
 const f=$('#lf').elements;let r=null;try{r=JSON.parse(localStorage.getItem('secreto_repo')||'null');}catch{}
 if(r&&typeof r==='object'){f.owner.value=S(r.o,39);f.repo.value=S(r.n,100);f.branch.value=S(r.b,100)||'main';}
 else if(location.hostname.endsWith('.github.io')){f.owner.value=location.hostname.split('.')[0];f.repo.value=location.pathname.split('/')[1]||location.hostname;}
 $('#lf').addEventListener('submit',login);$('#pub').addEventListener('click',publish);
 $('#bk').addEventListener('click',backup);
 $('#out').addEventListener('click',()=>{if(!dirty||confirm('Hay cambios sin publicar. ¿Salir de todos modos?'))logout();});
})();

(()=>{'use strict';
const IMG=/^images\/[\w.-]{1,80}\.(?:webp|jpe?g|png)$/i;
const $=s=>document.querySelector(s);
const S=(v,n=400)=>typeof v==='string'?v.slice(0,n):typeof v==='number'?String(v):'';
const arr=v=>Array.isArray(v)?v:[];
const im=v=>{v=S(v,120);return IMG.test(v)&&!v.includes('..')?v:'';};
const digits=s=>S(s,30).replace(/\D/g,'');
const ig=s=>{s=S(s,40).replace(/^@/,'');return /^[\w.]{1,30}$/.test(s)?s:'';};
const fb=s=>{try{const u=new URL(S(s,200));return u.protocol==='https:'&&/^(www\.)?(facebook\.com|fb\.com)$/.test(u.hostname)?u.href:'';}catch{return '';}};
const price=p=>{if(p==null||p==='')return '';const n=Number(p);return isFinite(n)?'S/ '+(Number.isInteger(n)?n:n.toFixed(2)):'';};
const ext={target:'_blank',rel:'noopener noreferrer'};
// Todo el contenido se inserta con textContent/atributos: nunca innerHTML.
const h=(t,a,...k)=>{const e=document.createElement(t);for(const n in a||{}){const v=a[n];if(v==null||v===false)continue;if(n==='class')e.className=v;else if(n==='onclick')e.addEventListener('click',v);else e.setAttribute(n,v);}
 for(const c of k.flat()){if(c!=null&&c!==false&&c!=='')e.append(c.nodeType?c:String(c));}return e;};
let D=null,tab=0;

const title=t=>{t=S(t,80);return h('h3',{class:'cat','aria-label':t},h('span',{class:'cap','aria-hidden':'true'},t.slice(0,1)),h('span',{'aria-hidden':'true'},t.slice(1)));};

function cover(n){const l=im(n.logo),p=im(n.portada),g=ig(n.instagram),a=S(n.direccion,160);
 $('#cover').replaceChildren(
  p&&h('img',{class:'bg',src:p,alt:'',fetchpriority:'high'}),
  l?h('img',{class:'logo',src:l,alt:S(n.nombre,80)}):h('p',{class:'logo-t'},S(n.nombre,80)),
  h('h1',{class:'ttl'},h('span',{class:'the'},'The'),h('span',{class:'mn'},'MENÚ')),
  h('div',{class:'foot'},a&&h('p',{class:'addr'},a),g&&h('a',{class:'ig',href:'https://instagram.com/'+g,...ext},'@'+g)));}

function welcome(n){const a=im(n.ambiente),parts=[];
 if(a)parts.push(h('img',{class:'amb',src:a,alt:'',loading:'lazy'}));
 const saludo=S(n.saludo,160);if(saludo)parts.push(h('h2',{class:'sal'},saludo));
 parts.push(...arr(n.bienvenida).map(x=>h('p',null,S(x,600))).filter(x=>x.textContent));
 parts.push(...arr(n.frases).map(x=>h('p',{class:'fr'},S(x,160))).filter(x=>x.textContent));
 $('#welcome').replaceChildren(...parts);}

const item=i=>{const t=im(i.imagen),p=price(i.precio),d=S(i.descripcion,300);
 return h('li',{class:t?'it ph':'it'},t&&h('img',{class:'th',src:t,alt:S(i.nombre,80),loading:'lazy',width:64,height:64}),
  h('div',null,h('div',{class:'row'},h('span',{class:'nm'},S(i.nombre,80)),p&&h('i',{class:'dots','aria-hidden':'true'}),p&&h('b',{class:'pr'},p)),d&&h('p',{class:'ds'},d)));};

const menu=s=>h('div',{class:'cats'},arr(s.categorias).map(c=>{
 const its=arr(c.items).filter(i=>i&&typeof i==='object'&&i.disponible!==false&&S(i.nombre));
 return its.length?h('section',{class:'c'},title(c.titulo),S(c.nota,80)&&h('p',{class:'nota'},S(c.nota,80)),h('ul',{class:'its'},its.map(item))):null;}));

function contact(n){const tel=arr(n.telefonos).map(digits).filter(x=>x.length>=8&&x.length<=15),g=ig(n.instagram),f=fb(n.facebook),d=S(n.direccion,160);
 return h('div',{class:'ct'},S(n.nombre,80)&&h('h2',null,S(n.nombre,80)),S(n.ubicacion,80)&&h('p',null,S(n.ubicacion,80)),d&&h('p',null,d),
  S(n.horario,160)&&h('p',null,'Horario: '+S(n.horario,160)),tel.length&&h('p',null,'Delivery: '+tel.map(x=>'+'+x).join(' · ')),
  h('div',{class:'acts'},tel[0]&&h('a',{class:'btn',href:'https://wa.me/'+tel[0],...ext},'Pedir por WhatsApp'),
   tel.map(x=>h('a',{class:'btn o',href:'tel:+'+x},'Llamar +'+x)),
   d&&h('a',{class:'btn o',href:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(d+' '+S(n.ubicacion,80)),...ext},'Cómo llegar'),
   g&&h('a',{class:'btn o',href:'https://instagram.com/'+g,...ext},'Instagram'),
   f&&h('a',{class:'btn o',href:f,...ext},'Facebook')));}

function tabs(){const names=[...arr(D.secciones).map(s=>S(s&&s.titulo,30)),'Contacto'];
 $('#tabs').replaceChildren(...names.map((t,i)=>h('button',{type:'button','aria-pressed':String(i===tab),onclick:()=>{tab=i;tabs();body();$('#tabs').scrollIntoView({block:'start'});}},t)));}
function body(){const s=arr(D.secciones)[tab];$('#carta').replaceChildren(s?menu(s):contact(D.negocio));}
function footer(n){$('#footer').replaceChildren(h('p',null,S(n.pie,200)),
 h('p',null,'Sitio web desarrollado por ',h('a',{href:'https://www.facebook.com/profile.php?id=61566920405089',...ext},'JC IT Solutions')));}

async function load(){
 try{const r=await fetch('data/menu.json?v='+Date.now(),{cache:'no-store',credentials:'omit'});if(!r.ok)throw 0;D=await r.json();
  if(!D||typeof D!=='object'||Array.isArray(D))throw 0;if(!D.negocio||typeof D.negocio!=='object')D.negocio={};}
 catch{$('#carta').replaceChildren(h('p',{class:'msg'},'No se pudo cargar la carta.'),h('button',{class:'btn',type:'button',onclick:load},'Reintentar'));return;}
 const n=D.negocio;document.title=S(n.nombre,80)+' · Carta';cover(n);welcome(n);tabs();body();footer(n);}
load();
})();

/* Carga rápida de boletas: renglones con producto, cantidad y costo; arma precio de venta por rubro, suma stock,
   deja la boleta adeudada o pagada y arma la lista para cargar en el Sistema Puente.
   Colecciones: catalogo (un documento por rubro, campo p = productos), puente (lo que falta cargar en el Puente),
   bolpag (boletas marcadas pagadas que esperan el pago en la pantalla Pagos), config/precios (recargos y redondeo). */
let CAT={},catV=0,catMemo=null,PZ=[],BPG=[],CRC={},colCAT,colPZ,colBPG,crN=4,crEst="adeudada",crMed="Efectivo",crLey=false,crMsg="",crVer="",crUlt=null;
const CR_DEF={"Carnes":25,"Verdulería":25,"Fiambrería":50,"Almacén":30};
const CR_IVA=[["con","Ya tienen IVA"],["21","Sin IVA: sumar 21 %"],["105","Sin IVA: sumar 10,5 %"]];
const crSlug=s=>String(s||"otros").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g,"")||"otros";
const crNk=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g,"").slice(0,40);
const crK=(c,n)=>{const cc=String(c||"").replace(/[^0-9A-Za-z]/g,"").toLowerCase().slice(0,30);return cc?"c"+cc:"n"+crNk(n)};
const crNum=v=>{const x=parseFloat(String(v==null?"":v).replace(",","."));return isFinite(x)?x:0};
const crVe=()=>esDueno||puede("crb")||puede("bol");
const crPaga=()=>esDueno||puede("pgd");
const crFin=()=>!!ROL.fin;
function crAll(){if(catMemo&&catMemo.v==catV)return catMemo.o;const o={};for(const d in CAT){const p=(CAT[d]&&CAT[d].p)||{};for(const k in p)if(p[k]&&p[k].n)o[k]={...p[k],k,doc:d}}catMemo={v:catV,o};return o}
function crBusca(txt,cod){const A=crAll();if(cod){const x=A[crK(cod,"")];if(x)return x}const t=String(txt||"").trim();if(!t)return null;if(/^[0-9A-Za-z-]{3,}$/.test(t)&&/\d/.test(t)){const x=A[crK(t,"")];if(x)return x}const nk=crNk(t);if(A["n"+nk])return A["n"+nk];for(const k in A)if(crNk(A[k].n)==nk)return A[k];return null}
const crRec=r=>{const v=(CRC.rec||{})[r];return v!=null&&v!==""?Number(v):(CR_DEF[r]!=null?CR_DEF[r]:30)};
const crRed=v=>{const s=Number(CRC.red)||10;return v>0?Math.ceil(v/s-1e-9)*s:0};
const crIvaF=()=>keep.criv=="21"?1.21:keep.criv=="105"?1.105:1;
const crRub=()=>keep.crrb||(fichaDe(keep.crpv||"")||{}).rubro||"";
function crIni(db){colCAT=db.collection("catalogo");colPZ=db.collection("puente");colBPG=db.collection("bolpag");
 const s=(q,f)=>q.onSnapshot(x=>{f(x.docs.map(d=>({id:d.id,...d.data()})));render()},()=>{});
 if(ROL.fin||ROL.bol){colCAT.onSnapshot(x=>{const o={};x.docs.forEach(d=>o[d.id]=d.data());CAT=o;catV++;render()},()=>{});s(colPZ.orderBy("creado","desc").limit(150),x=>PZ=x);colCfg.doc("precios").onSnapshot(d=>{CRC=d.exists?(d.data()||{}):{};render()},()=>{})}
 if(ROL.fin||ROL.pgd)s(colBPG.where("estado","==","pendiente").limit(200),x=>BPG=x)}
function crRows(){const R=[],rb=crRub(),f=crIvaF(),ds=Math.min(100,Math.max(0,crNum(keep.crds)));
 for(let i=0;i<crN;i++){const n=String(keep["crn"+i]||"").trim(),c=String(keep["crk"+i]||"").trim(),q=crNum(keep["crq"+i]),p=crNum(keep["crp"+i]),rr=String(keep["crr"+i]==null?"":keep["crr"+i]).trim();
  if(!n&&!p&&!q){R.push({i,vacio:true});continue}
  const pr=crBusca(n,c),costo=r2(p*f*(1-ds/100)),rec=rr!==""?crNum(rr):(pr&&pr.r!=null?Number(pr.r):crRec(rb)),venta=crRed(costo*(1+rec/100)),cmb=pr&&pr.u>0&&costo>0?Math.round((costo-pr.u)/pr.u*1000)/10:0;
  R.push({i,n,c:c||(pr&&pr.c)||"",q,p,costo,rec,venta,pr,cmb,sub:r2(p*q)})}return R}
function crLinea(x){if(x.vacio)return"";if(!x.n)return'<span class="er">Falta el nombre del producto</span>';
 const ant=x.pr&&x.pr.v>0?x.pr.v:0;let t=`Costo final $ ${money(x.costo)} · Venta <b>$ ${money(x.venta)}</b> (${x.rec} %)`;
 if(x.pr){if(Math.abs(x.cmb)>=1)t+=` <span class="b ${x.cmb>0?"er":"ok"}">costo ${x.cmb>0?"+":""}${x.cmb} %</span>`;if(ant&&Math.abs(ant-x.venta)>0.005)t+=` <span class="mu">antes $ ${money(ant)}</span>`;else if(ant)t+=' <span class="mu">mismo precio</span>'}else t+=' <span class="b wn">producto nuevo</span>';
 if(!(x.q>0))t+=' <span class="er">· falta la cantidad</span>';if(!(x.p>0))t+=' <span class="er">· falta el costo</span>';return t}
function crShow(){if(tab!="crb")return;const R=crRows();R.forEach(x=>{const el=document.getElementById("cro"+x.i);if(el)el.innerHTML=crLinea(x)});
 const tot=r2(R.filter(x=>!x.vacio).reduce((s,x)=>s+x.p*x.q,0)),totF=r2(R.filter(x=>!x.vacio).reduce((s,x)=>s+x.costo*x.q,0)),im=crNum(keep.crim),el=document.getElementById("crtot");
 if(el){const n=R.filter(x=>!x.vacio).length;el.innerHTML=n?`${n} producto${n>1?"s":""} · suma de renglones $ ${money(tot)}${totF!=tot?` · con IVA y descuento $ ${money(totF)}`:""}${im>0&&Math.abs(im-totF)>1?`<br><span class="wn">La boleta dice $ ${money(im)}: hay $ ${money(r2(im-totF))} de diferencia (pueden ser percepciones o impuestos; revisá que no falte un renglón)</span>`:im>0?'<br><span class="ok">Coincide con el importe de la boleta ✔</span>':""}`:'<span class="mu">Todavía no cargaste productos. Podés guardar igual la boleta solo con el importe.</span>'}}
function crCompletar(i){const n=keep["crn"+i],c=keep["crk"+i],pr=crBusca(n,c);if(!pr)return crShow();
 const set=(id,v)=>{keep[id]=v;const el=document.getElementById(id);if(el)el.value=v};set("crn"+i,pr.n);if(!c&&pr.c)set("crk"+i,pr.c);
 if(!String(keep["crp"+i]||"").trim()&&pr.pb>0)set("crp"+i,String(pr.pb));const r=document.getElementById("crr"+i);if(r)r.placeholder=String(pr.r!=null?pr.r:crRec(crRub()));crShow()}
document.addEventListener("input",e=>{const id=e.target.id||"";if(/^cr[nkqpr]\d+$|^cr(iv|ds|im)$/.test(id)){keep[id]=e.target.value;crShow()}if(id=="crbq"){keep.crbq=e.target.value;const z=document.getElementById("crbl");if(z)z.innerHTML=crLista()}});
document.addEventListener("change",e=>{const id=e.target.id||"";if(/^cr[nk]\d+$/.test(id)){keep[id]=e.target.value;crCompletar(+id.slice(3))}if(id=="criv"||id=="crrb"){keep[id]=e.target.value;crShow()}if(id=="crf1"||id=="crf2"){const f=e.target.files&&e.target.files[0];if(f&&!crLey)crLeer(f)}});
function crFila(i){const rb=crRub();return `<div class="row" style="padding:10px 0"><div style="display:grid;grid-template-columns:1fr 92px;gap:8px"><label style="margin:0">Producto ${i+1}<input id="crn${i}" list="crdl" autocomplete="off" placeholder="Nombre o código"></label><label style="margin:0">Código<input id="crk${i}" autocomplete="off"></label></div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:6px"><label style="margin:0">Cantidad<input id="crq${i}" type="number" step="any" min="0" inputmode="decimal"></label><label style="margin:0">Costo c/u<input id="crp${i}" type="number" step="0.01" min="0" inputmode="decimal"></label><label style="margin:0">Recargo %<input id="crr${i}" type="number" step="0.1" inputmode="decimal" placeholder="${crRec(rb)}"></label></div><div id="cro${i}" class="mu" style="margin-top:4px"></div></div>`}
function crDatalist(){const A=crAll();return `<datalist id="crdl">${Object.values(A).sort((a,b)=>a.n.localeCompare(b.n,"es")).slice(0,4000).map(x=>`<option value="${esc(x.n)}">${esc((x.c?x.c+" · ":"")+(x.v>0?"$ "+money(x.v):""))}</option>`).join("")}</datalist>`}
function vCrb(){if(!crVe())return'<div class="card"><p>No tenés permiso para cargar boletas.</p></div>';
 const names=[...new Set(B.map(b=>b.proveedor).concat(FP.map(f=>f.nombre),PGD.map(x=>x.proveedor)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"es")),ia=!!CRC.ia||esDueno;
 const u=crUlt?`<div class="card" data-fijo="1"><h3>✔ Boleta guardada</h3><p>${esc(crUlt.t)}</p>${crUlt.pz?'<p class="mu">Quedó en la lista "Para cargar en el Puente", más abajo.</p>':""}<p><button class="lk" data-a="crok">Cerrar</button></p></div>`:"";
 const fot=ia?`<label>📷 Sacar foto de la boleta y completar sola<input id="crf1" type="file" accept="image/*" capture="environment"></label><label>…o elegir una foto guardada<input id="crf2" type="file" accept="image/*"></label>${crLey?'<p class="fl">Leyendo la boleta… puede tardar hasta un minuto</p>':""}${crMsg?`<p class="${crMsg[0]=="✔"?"fl":"er"}">${esc(crMsg)}</p>`:""}`:"";
 const seg=[["adeudada","Se debe"],["pagada","Ya se pagó"]].map(([k,t])=>`<button class="${crEst==k?"on":""}" data-a="crest" data-id="${k}">${t}</button>`).join(""),segM=["Efectivo","Transferencia","Cheque"].map(m=>`<button class="${crMed==m?"on":""}" data-a="crmed" data-id="${m}">${m}</button>`).join("");
 const filas=Array.from({length:crN},(_,i)=>crFila(i)).join("");
 const form=`<div class="card" data-fijo="1"><h3>Cargar boleta</h3>${fot}<datalist id="crpl">${names.map(n=>`<option value="${esc(n)}">`).join("")}</datalist>${crDatalist()}
<label>Proveedor<input id="crpv" list="crpl" autocomplete="off"></label><label>Sucursal<select id="crsu">${opts(SUC)}</select></label>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label>N° de boleta<input id="crnr"></label><label>Fecha<input id="crfe" type="date" value="${today()}"></label></div>
<label>Tipo de comprobante<select id="crtc">${selO(TCO,keep.crtc||"Remito o sin factura")}</select></label>
<label>Rubro de la boleta (define el recargo)<select id="crrb"><option value="">Elige el rubro…</option>${selO(RUB,crRub())}</select></label>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label>Los costos de la boleta<select id="criv">${CR_IVA.map(([k,t])=>`<option value="${k}"${(keep.criv||"con")==k?" selected":""}>${t}</option>`).join("")}</select></label><label>Descuento general %<input id="crds" type="number" step="0.1" min="0" inputmode="decimal" placeholder="0"></label></div>
<label>Importe total de la boleta<input id="crim" type="number" step="0.01" min="0" inputmode="decimal" placeholder="Si lo dejás vacío se usa la suma de los productos"></label>
<label>Vence (opcional)<input id="crve" type="date"></label>
<p class="mu" style="margin:6px 0 4px">¿La boleta se debe o ya se pagó?</p><div class="seg">${seg}</div>
${crEst=="pagada"?`<p class="mu" style="margin:8px 0 4px">¿Cómo se pagó?</p><div class="seg">${segM}</div><p class="mu" style="margin:6px 0 0">${crPaga()?"Al guardar te llevo a Pagos con todo completado para cargar el pago (firma o comprobante).":"Queda avisado para que quien hace los pagos cargue el comprobante."}</p>`:""}</div>
<div class="card" data-fijo="1"><h3>Productos de la boleta</h3><p class="mu">Escribí el nombre o el código: si ya se cargó antes, completa solo el código, el último costo y el recargo. El precio de venta sale del costo con IVA más el recargo del rubro, redondeado a $ ${money(Number(CRC.red)||10)}.</p>${filas}
<button class="lk" data-a="crmas">➕ Agregar 5 renglones</button><p id="crtot" style="margin:10px 0"></p>
<button class="pri" data-a="crsave">Guardar boleta, stock y precios</button>${bolSolo()?'<p class="mu" style="margin:8px 0 0">La boleta queda pendiente hasta que la acepte Administración y pagos. Los precios y el stock ya quedan listos para el Puente.</p>':""}
<p style="margin:8px 0 0"><button class="lk" data-a="crlimpiar">Empezar de nuevo (borra lo escrito)</button></p></div>`;
 return u+form+vCrPuente()+vCrPend()+vCrDeuda()+vCrLista()+vCrMias()+vCrConf()}
function vCrPuente(){const L=PZ.filter(x=>x.estado=="pendiente");
 const det=x=>`<div class="sc" style="margin-top:6px"><table><tr><th>Código</th><th style="text-align:left">Producto</th><th>Cant.</th><th>Costo</th><th>Venta</th><th>Antes</th></tr>${(x.items||[]).map(z=>`<tr><td>${esc(z.c||"")}</td><td style="text-align:left">${esc(z.n)}${z.nuevo?' <span class="b wn">nuevo</span>':""}</td><td>${z.q}</td><td>${money(z.u)}</td><td${z.cambia?' class="er"':""}><b>${money(z.v)}</b></td><td>${z.va?money(z.va):"—"}</td></tr>`).join("")}</table></div>`;
 return `<div class="card"><h3>Para cargar en el Puente (${L.length})</h3><p class="mu">Cada boleta guardada deja acá lo que hay que pasar al Sistema Puente: la cantidad que entró (stock) y el precio de venta. En rojo, los precios que cambiaron. Cuando lo cargues en el Puente, marcalo como cargado.</p>
${L.length?`<p><button class="lk" data-a="crcsv" data-id="">Descargar todo lo pendiente para Excel</button></p>`:""}
${L.map(x=>{const nc=(x.items||[]).filter(z=>z.cambia).length;return `<div class="row"><b>${esc(x.proveedor)}</b> · N° ${esc(x.nro)} · ${esc(x.sucursal)} · ${fmt(x.fecha)}<br><span class="mu">${(x.items||[]).length} productos${nc?` · <span class="er">${nc} precio${nc>1?"s":""} cambia${nc>1?"n":""}</span>`:" · sin cambios de precio"} · cargó ${esc(x.cargo||"")}</span><br><button class="lk" data-a="crver" data-id="${x.id}">${crVer==x.id?"Cerrar":"Ver productos"}</button> · <button class="lk" data-a="crcsv" data-id="${x.id}">Excel</button> · <button class="lk" data-a="crpok" data-id="${x.id}"><b>Ya lo cargué en el Puente ✔</b></button>${crVer==x.id?det(x):""}</div>`}).join("")||'<p class="mu">No hay nada pendiente para cargar en el Puente.</p>'}</div>`}
function vCrPend(){const L=BPG.filter(x=>x.estado=="pendiente");if(!L.length||!(crPaga()||crFin()))return"";
 return `<div class="card"><h3>Boletas pagadas sin el pago cargado (${L.length})</h3><p class="mu">Se marcaron como pagadas al cargarlas, pero todavía falta cargar el pago con su firma o comprobante.</p>${L.map(x=>`<div class="row"><b>${esc(x.proveedor)}</b> · N° ${esc(x.comp)} · ${fmt(x.fecha)} · <b>$ ${money(x.monto)}</b> · ${esc(x.medio||"")}<br><span class="mu">cargó ${esc(x.cargo||"")}</span>${crPaga()?` <button class="lk" data-a="crpg" data-id="${x.id}"><b>Cargar el pago</b></button>`:""}</div>`).join("")}</div>`}
function vCrDeuda(){if(!crFin())return"";const G={};B.filter(b=>b.estado=="pendiente"||b.estado=="en orden").forEach(b=>{G[b.proveedor]=(G[b.proveedor]||0)+b.monto});const ks=Object.keys(G).sort((a,b)=>a.localeCompare(b,"es"));
 return `<div class="card"><h3>Lo que se debe, por proveedor</h3>${ks.length?`<p>Total: <b>$ ${money(r2(ks.reduce((s,k)=>s+G[k],0)))}</b></p>`+ks.map(k=>`<div class="row"><b>${esc(k)}</b> · $ ${money(G[k])}</div>`).join(""):'<p class="mu">No hay boletas adeudadas.</p>'}</div>`}
function crLista(){const q=crNk(keep.crbq||""),A=Object.values(crAll()).filter(x=>!q||crNk(x.n).includes(q)||crNk(x.c).includes(q)||crNk(x.pv).includes(q)).sort((a,b)=>a.n.localeCompare(b.n,"es"));
 return A.length?`<div class="sc"><table><tr><th style="text-align:left">Producto</th><th>Costo</th><th>Venta</th><th>Entró Sarm.</th><th>Entró Ball.</th></tr>${A.slice(0,60).map(x=>{const e=x.e||{};return `<tr><td style="text-align:left">${esc(x.n)}<br><span class="mu">${esc([x.c,x.pv,fmt(x.f)].filter(Boolean).join(" · "))}</span></td><td>${money(x.u||0)}</td><td><b>${money(x.v||0)}</b></td><td>${e[SUC[0]]||0}</td><td>${e[SUC[1]]||0}</td></tr>`}).join("")}</table></div>${A.length>60?`<p class="mu">Se muestran 60 de ${A.length}. Escribí para buscar.</p>`:""}`:'<p class="mu">No hay productos cargados con ese nombre.</p>'}
function vCrLista(){const n=Object.keys(crAll()).length;return `<div class="card"><h3>Lista de precios y entradas (${n})</h3><p class="mu">Último costo y precio de venta de cada producto cargado, y cuánto entró en cada sucursal por boletas. El stock real lo lleva el Puente, que es donde se descuentan las ventas.</p><label>Buscar producto, código o proveedor<input id="crbq" autocomplete="off"></label><div id="crbl">${crLista()}</div></div>`}
function vCrMias(){const L=B.filter(b=>b.rapida&&(crFin()||b.por==uid)).slice(0,15);if(!L.length)return"";
 return `<div class="card"><h3>Últimas boletas cargadas acá</h3>${L.map(b=>`<div class="row ${b.estado=="anulada"?"an":""}"><b>${esc(b.proveedor)}</b> · N° ${esc(b.nro)} · ${fmt(b.fecha)} · $ ${money(b.monto)} <span class="b ${b.estado=="pagada"?"ok":"wn"}">${b.estado=="pendiente"?"se debe":b.estado=="por revisar"?"espera que la acepten":esc(b.estado)}</span><br><span class="mu">${esc(b.sucursal)} · ${(b.items||[]).length} productos · cargó ${esc(b.recibio||"")}</span></div>`).join("")}</div>`}
function vCrConf(){if(!(esDueno||crFin()))return"";
 return `<div class="card"><h3>Recargos y redondeo</h3><p class="mu">Recargo sobre el costo con IVA, por rubro. Cada producto puede tener el suyo: se escribe en el renglón y queda guardado para la próxima.</p><div class="crg2">${RUB.map((r,i)=>`<label>${esc(r)} %<input id="crrc${i}" type="number" step="0.1" inputmode="decimal" value="${crRec(r)}"></label>`).join("")}</div>
<label>Redondear el precio de venta hacia arriba a<select id="crred">${[1,5,10,50,100].map(v=>`<option value="${v}"${(Number(CRC.red)||10)==v?" selected":""}>$ ${v}</option>`).join("")}</select></label>
${esDueno?`<label>Lectura de boletas con foto (para todos los usuarios)<select id="crias">${selO(["Desactivada","Activada"],CRC.ia?"Activada":"Desactivada")}</select></label><details><summary class="mu">Cómo se activa la lectura con foto (gratis)</summary><p class="mu">1) Entrá a console.firebase.google.com con la cuenta del proyecto. 2) Menú AI Logic (o "IA"), tocá Comenzar y elegí <b>Gemini Developer API</b>, que no tiene costo. 3) Si te ofrece activar App Check, salteá ese paso por ahora. 4) Volvé acá, poné Activada y guardá. Probá con una boleta: si sale un aviso, mandámelo.</p><label>Modelo (solo si te lo pido)<input id="crmod" placeholder="gemini-2.5-flash" value="${esc(CRC.modelo||"")}"></label></details>`:""}
<button class="pri" data-a="crconf">Guardar recargos</button></div>`}
async function crConfSave(){const g=i=>(document.getElementById(i)||{value:""}).value.trim(),rec={};RUB.forEach((r,i)=>{const v=g("crrc"+i);if(v!=="")rec[r]=crNum(v)});
 const d={rec,red:Number(g("crred"))||10,ia:esDueno?g("crias")=="Activada":!!CRC.ia,modelo:esDueno?g("crmod"):(CRC.modelo||""),por:uid,creado:Date.now()};await colCfg.doc("precios").set(d);await log("Cambió recargos de precios",RUB.map(r=>r+" "+(rec[r]!=null?rec[r]:crRec(r))+"%").join(", "));say("Recargos guardados ✔")}
function crLimpiar(){Object.keys(keep).filter(k=>/^cr[nkqpr]\d+$|^cr(pv|nr|im|ve|ds|tc|rb|iv)$/.test(k)).forEach(k=>delete keep[k]);crN=4;crEst="adeudada";crMsg="";render()}
async function crSave(){if(crLey)return say("Esperá a que termine de leer la foto");
 const g=k=>String(keep[k]==null?"":keep[k]).trim(),pv0=g("crpv"),nro=g("crnr"),fe=g("crfe")||today(),su=g("crsu")||SUC[0],rb=crRub(),R=crRows().filter(x=>!x.vacio);
 if(pv0.length<2)return say("Falta el proveedor");if(!nro)return say("Falta el N° de boleta");if(!rb)return say("Elegí el rubro de la boleta (carne, verdura, fiambre, almacén…)");if(fe>today())return say("La fecha no puede ser posterior a hoy");
 const mal=R.find(x=>!x.n||!(x.q>0)||!(x.p>0));if(mal)return say("Falta completar el producto "+(mal.i+1)+": nombre, cantidad y costo");
 const totF=r2(R.reduce((s,x)=>s+x.costo*x.q,0)),monto=crNum(g("crim"))>0?r2(crNum(g("crim"))):totF;if(!(monto>0))return say("Falta el importe de la boleta o los productos");
 const pv=[...new Set(B.map(b=>b.proveedor).concat(FP.map(f=>f.nombre),PGD.map(x=>x.proveedor)))].find(x=>key(x)==key(pv0))||pv0;
 if(B.some(b=>b.estado!="anulada"&&key(b.proveedor)==key(pv)&&String(b.nro)==nro))return say("Esa boleta de "+pv+" ya está cargada");
 const pagada=crEst=="pagada",items=R.map(x=>({n:x.n,c:x.c,q:x.q,pb:x.p,u:x.costo,r:x.rec,v:x.venta,va:x.pr&&x.pr.v>0?x.pr.v:0,nuevo:!x.pr,cambia:!x.pr||!(x.pr.v>0)||Math.abs(x.pr.v-x.venta)>0.005}));
 const d={proveedor:pv,sucursal:su,nro,fecha:fe,monto,vence:g("crve")||((fichaDe(pv)||{}).plazo>0?addDays(fe,parseInt(fichaDe(pv).plazo)):""),rubro:rb,recibio:miNombre(),recep:"completa",obs:"",tipoC:g("crtc")||"Remito o sin factura",cuit:(fichaDe(pv)||{}).cuit||"",neto:0,iva:0,perc:0,estado:"pendiente",rapida:true,items:items.map(z=>({n:z.n,c:z.c,q:z.q,u:z.u,v:z.v})),por:uid,creado:Date.now()};
 if(pagada){d.estado="pagada";d.pagoCarga={medio:crMed,fecha:fe,por:miNombre()}}
 else{const hh=hastaDe(pv);if(hh&&fe<=hh){if(puede("autorizar")){if(ovr!="cr"+pv+nro){ovr="cr"+pv+nro;return say("⚠ "+pv+" quedó al día hasta el "+fmt(hh)+" y esta boleta es del "+fmt(fe)+". Tocá Guardar otra vez para autorizarla")}ovr="";d.autorizada=true}else d.estado="por autorizar"}}
 if(bolSolo()){d.estado="por revisar";d.pagoDecl=pagada?"pagada":"adeudada";delete d.autorizada;delete d.pagoCarga}
 const ref=colB.doc();let bp=null;
 if(pagada){bp=colBPG.doc();await bp.set({boleta:ref.id,proveedor:pv,comp:nro,tipoC:d.tipoC,fecha:fe,monto,medio:crMed,estado:"pendiente",por:uid,cargo:miNombre(),creado:Date.now()});d.bp=bp.id}
 let pz=null;if(items.length){pz=colPZ.doc();d.pz=pz.id;await pz.set({boleta:ref.id,proveedor:pv,nro,sucursal:su,fecha:fe,rubro:rb,items,estado:"pendiente",por:uid,cargo:miNombre(),creado:Date.now()})}
 await ref.set(d);
 try{await crCatalogo(items,pv,fe,su,rb)}catch(e){say("La boleta se guardó, pero no se pudo actualizar la lista de precios")}
 if(d.rubro){const fr=fichaDe(pv);try{if(!fr)await colFP.add({clave:key(pv),nombre:pv,rubro:d.rubro,por:uid,creado:Date.now()});else if(!fr.rubro)await colFP.doc(fr.id).update({rubro:d.rubro})}catch(e){}}
 await log(pagada?"Cargó boleta pagada (carga rápida)":"Cargó boleta (carga rápida)",pv+" N° "+nro+" $ "+money(monto)+" · "+items.length+" productos");
 const nc=items.filter(z=>z.cambia).length,txt=pv+" N° "+nro+" · $ "+money(monto)+" · "+(d.estado=="por revisar"?"espera que la acepte Administración y pagos":d.estado=="por autorizar"?"espera autorización (el proveedor estaba al día)":pagada?"pagada":"queda como deuda")+(items.length?" · "+items.length+" productos, "+nc+" precio"+(nc==1?"":"s")+" para cambiar en el Puente":"");
 const tc=d.tipoC;crLimpiar();crUlt={t:txt,pz:!!pz};
 if(pagada&&crPaga()&&bp){crIrPago({id:bp.id,proveedor:pv,comp:nro,tipoC:tc,monto,medio:crMed});return say("Boleta guardada ✔ Ahora cargá el pago")}
 say("Boleta guardada ✔");scrollTo(0,0)}
async function crCatalogo(items,pv,fe,su,rb){const A=crAll(),W={};
 items.forEach(z=>{const k0=crK(z.c,z.n),ex=A[k0]||crBusca(z.n,z.c),k=ex?ex.k:k0,doc=ex?ex.doc:crSlug(rb),e={...((ex&&ex.e)||{})};e[su]=r2((e[su]||0)+z.q);
  const nuevo=!ex||!ex.f||fe>=ex.f,o=nuevo?{n:z.n,c:z.c||(ex&&ex.c)||"",pb:z.pb,u:z.u,r:z.r,v:z.v,ua:ex?ex.u||0:0,va:ex?ex.v||0:0,pv,f:fe,ru:(ex&&ex.ru)||rb,e}:{...ex,e};delete o.k;delete o.doc;(W[doc]=W[doc]||{})[k]=o});
 for(const doc in W)await colCAT.doc(doc).set({p:W[doc],act:Date.now()},{merge:true})}
function crIrPago(x){const m={"Ticket":"Boleta o ticket","Remito o sin factura":"Remito"};keep.pgp=x.proveedor;keep.pgn=x.comp;keep.pgm=String(x.monto);keep.pgt=PGT.includes(x.tipoC)?x.tipoC:(m[x.tipoC]||PGT[0]);pgMed=x.medio||"Efectivo";pgUlt="";tab="pgd";menuOpen=false;render();scrollTo(0,0)}
function crCsv(L){const q=v=>'"'+String(v==null?"":v).replace(/"/g,'""')+'"',nm=n=>String(r2(n||0)).replace(".",",");
 return "﻿"+[["Sucursal","Código","Producto","Cantidad","Costo unitario","Recargo %","Precio de venta","Precio anterior","Cambia el precio","Rubro","Proveedor","Boleta","Fecha"].map(q).join(";")].concat(...L.map(x=>(x.items||[]).map(z=>[q(x.sucursal),q(z.c||""),q(z.n),nm(z.q),nm(z.u),nm(z.r),nm(z.v),z.va?nm(z.va):"",q(z.cambia?"SÍ":"no"),q(x.rubro||""),q(x.proveedor),q(x.nro),q(fmt(x.fecha))].join(";")))).join("\r\n")}
async function crLeer(f){crLey=true;crMsg="";render();
 try{const b=await createImageBitmap(f),k=Math.min(1,1600/Math.max(b.width,b.height)),c=document.createElement("canvas");c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext("2d").drawImage(b,0,0,c.width,c.height);const b64=c.toDataURL("image/jpeg",.8).split(",")[1];
  const conocidos=[...new Set(B.map(b=>b.proveedor).concat(PGD.map(x=>x.proveedor)))].slice(0,120).join(" | ");
  const pr=`La imagen es una boleta, factura o remito de un proveedor de un supermercado en Argentina. Respondé SOLO con un objeto JSON:
{"proveedor":texto,"nro":número de comprobante con punto de venta si lo tiene,"fecha":"AAAA-MM-DD","importe":total final a pagar como número,"tipo":"Factura A"|"Factura B"|"Factura C"|"Ticket"|"Remito o sin factura","ivaIncluido":true si los precios unitarios ya incluyen IVA (Factura B, C, tickets y remitos suelen incluirlo; en Factura A suelen ser sin IVA) o false,"items":[{"c":código del producto si figura o "","d":descripción,"q":cantidad (unidades o kilos) como número,"p":precio unitario como número, ya con la bonificación del renglón aplicada}]}
Si un dato no se lee, dejalo "" o 0: no lo inventes. En Argentina 1.234,56 es mil doscientos treinta y cuatro con 56. Leé todos los renglones (hasta 80).
Proveedores ya cargados: ${conocidos||"(ninguno)"}. Si es uno de ellos, usá exactamente ese nombre.`;
  const m=await crModelo(),res=await m.generateContent([pr,{inlineData:{data:b64,mimeType:"image/jpeg"}}]);let t=res.response.text().trim().replace(/^```(json)?/,"").replace(/```$/,"");const d=JSON.parse(t)||{};
  const set=(k,v)=>{if(v!==""&&v!=null)keep[k]=String(v)};if(d.proveedor)set("crpv",String(d.proveedor).trim());if(d.nro)set("crnr",String(d.nro).trim());if(/^\d{4}-\d{2}-\d{2}$/.test(d.fecha||"")&&d.fecha<=today())set("crfe",d.fecha);if(crNum(d.importe)>0)set("crim",r2(crNum(d.importe)));if(TCO.includes(d.tipo))set("crtc",d.tipo);keep.criv=d.ivaIncluido===false?"21":"con";
  const it=(Array.isArray(d.items)?d.items:[]).slice(0,80).filter(x=>x&&x.d&&crNum(x.p)>0);Object.keys(keep).filter(k=>/^cr[nkqpr]\d+$/.test(k)).forEach(k=>delete keep[k]);
  crN=Math.max(4,it.length+1);it.forEach((x,i)=>{const pr0=crBusca(x.d,x.c);keep["crn"+i]=pr0?pr0.n:String(x.d).slice(0,60);keep["crk"+i]=String(x.c||(pr0&&pr0.c)||"");keep["crq"+i]=String(crNum(x.q)||1);keep["crp"+i]=String(r2(crNum(x.p)))});
  if(!keep.crrb&&(fichaDe(keep.crpv||"")||{}).rubro)keep.crrb=fichaDe(keep.crpv).rubro;
  crMsg="✔ Se leyeron "+it.length+" productos. Revisá cada renglón (sobre todo cantidades y si los costos tienen IVA) antes de guardar"}
 catch(e){const s=String((e&&e.message)||e);crMsg=/API has not been used|SERVICE_DISABLED|PERMISSION_DENIED|403|api-not-enabled|not been enabled/i.test(s)?(esDueno?"Falta activar la lectura en Firebase: mirá \"Cómo se activa la lectura con foto\" en Recargos y redondeo":"La lectura con foto todavía no está activada. Cargá los datos a mano"):/429|quota|RESOURCE_EXHAUSTED/i.test(s)?"Se usaron todas las lecturas gratis por ahora. Probá en un rato o cargá a mano":/JSON|Unexpected/i.test(s)?"No se pudo leer bien la boleta. Sacá otra foto, más cerca y con buena luz":"No se pudo leer la foto ("+s.slice(0,90)+"). Cargá los datos a mano"}
 crLey=false;render()}
let crIA=null;
async function crModelo(){if(crIA)return crIA;const V="12.0.0",A=await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),I=await import(`https://www.gstatic.com/firebasejs/${V}/firebase-ai.js`);
 const app=(A.getApps().find(a=>a.name=="lectura"))||A.initializeApp(FBCFG,"lectura"),ai=I.getAI(app,{backend:new I.GoogleAIBackend()});
 crIA=I.getGenerativeModel(ai,{model:CRC.modelo||"gemini-2.5-flash",generationConfig:{responseMimeType:"application/json",temperature:0}});return crIA}
async function crAccion(a,id){
 if(a=="crest"){crEst=id;render()}else if(a=="crmed"){crMed=id;render()}else if(a=="crmas"){crN=Math.min(120,crN+5);render()}else if(a=="crlimpiar")crLimpiar();else if(a=="crok"){crUlt=null;render()}
 else if(a=="crsave")await crSave();else if(a=="crconf")await crConfSave();else if(a=="crver"){crVer=crVer==id?"":id;render()}
 else if(a=="crcsv"){if(!dl)return say("Aquí no se pueden descargar archivos. Abre la app desde el navegador");const L=PZ.filter(x=>x.estado=="pendiente"&&(!id||x.id==id));if(!L.length)return say("No hay nada pendiente");await dl.save({filename:"para_el_puente_"+today()+".csv",data:crCsv(L)});say("Planilla descargada ✔")}
 else if(a=="crpok"){const x=PZ.find(z=>z.id==id);if(!x)return;await colPZ.doc(id).update({estado:"cargada",cargadaPor:miNombre(),cargadaEl:Date.now()});await log("Cargó en el Puente",x.proveedor+" N° "+x.nro+" · "+(x.items||[]).length+" productos");if(crVer==id)crVer="";say("Marcada como cargada en el Puente ✔")}
 else if(a=="crpg"){const x=BPG.find(z=>z.id==id);if(x)crIrPago(x)}}
document.addEventListener("click",e=>{const t=e.target.closest("[data-a]");if(!t||!/^cr(est|med|mas|limpiar|ok|save|conf|ver|csv|pok|pg)$/.test(t.dataset.a))return;if(VER)return;crAccion(t.dataset.a,t.dataset.id||"").catch(er=>say("No se pudo guardar: "+((er&&er.message)||er)))});
/* Enganches con el resto de la app */
{const _pr=postRender;postRender=function(){_pr();if(tab=="crb")crShow()}}
{const _pgs=pgsave;pgsave=async function(){const p=String(keep.pgp||"").trim(),c=String(keep.pgn||"").trim(),u0=pgUlt;await _pgs();if(pgUlt&&pgUlt!=u0){const x=BPG.find(z=>z.estado=="pendiente"&&key(z.proveedor)==key(p)&&nkC(z.comp)==nkC(c));const pg=PGD.find(z=>z.id==pgUlt);if(x)try{await colBPG.doc(x.id).update({estado:"pagado",pg:(pg&&pg.nro)||pgUlt,pgEl:Date.now()})}catch(e){}}}}
{const _v=vPgd;vPgd=function(){return _v()+vCrPend()}}
{const _b=brev;brev=async function(id,ok){const b=B.find(z=>z.id==id);await _b(id,ok);if(!b||b.estado!="por revisar"||!puedeRev())return;
 try{if(!ok){if(b.pz)await colPZ.doc(b.pz).update({estado:"anulada"});if(b.bp)await colBPG.doc(b.bp).update({estado:"anulado"})}else if(b.pagoDecl=="pagada"){const s=await colB.doc(id).get();if(s.exists&&s.data().estado!="anulada")await colB.doc(id).update({estado:"pagada",pagoCarga:{medio:(BPG.find(z=>z.id==b.bp)||{}).medio||"",fecha:b.fecha,por:b.recibio||""}})}}catch(e){}}}
INTRO.crb="Acá se carga una boleta con sus productos: cantidad y costo de cada uno. La app arma el precio de venta con el recargo del rubro, suma lo que entró a la sucursal y deja la lista lista para pasar al Sistema Puente. Al guardar elegís si la boleta se debe o ya se pagó.";
GUIA.push(["crb","Cargar una boleta con productos","Stock y precios para el Puente","Elegí proveedor, sucursal, número y rubro. En cada renglón escribí el producto (o el código), la cantidad y el costo: el precio de venta sale solo. Marcá si se debe o ya se pagó y guardá.","boleta factura remito productos precio venta costo recargo stock puente cargar rapido"],["crb","Pasar precios y stock al Puente","Lista de lo que falta cargar","En Para cargar en el Puente están las boletas guardadas con lo que entró y los precios nuevos (en rojo los que cambian). Descargá el Excel si lo necesitás y, cuando lo cargues en el Puente, tocá Ya lo cargué.","puente precios stock excel planilla cargar sistema"]);

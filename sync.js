const linksOnly=true // pages.cjs sets this to true for the static build
const saved=new Set(),cacheID='flightdeck-emergency-'+docsID
let busy=false,retries=0,view=null,marks={},z=1,token=0,objectURL
function updateStatus(){
 const status=$('docs')
 if(linksOnly){if(status){status.textContent='Emergency pages · online only';status.disabled=true;status.style.opacity=1}return}
 if(status)status.textContent='Emergency pages · '+saved.size+'/'+sheets.length+(busy?' · syncing':saved.size<sheets.length?' · retry':'')
 for(const e of document.querySelectorAll('[data-page]'))e.textContent=saved.has(e.dataset.page)?'Saved':'Not saved'
}
async function syncDocs(){
 if(linksOnly)return updateStatus()
 if(busy)return
 busy=true;updateStatus()
 try{
 const c=await caches.open(cacheID)
 const pending=[]
 for(const x of sheets){
 if(await c.match(x.path))saved.add(x.path)
 else{saved.delete(x.path);pending.push(x)}
 }
 updateStatus()
 if(navigator.onLine!==false)await Promise.all([0,1,2].map(async()=>{while(pending.length){
 const x=pending.shift()
 try{const r=await fetch(x.path,{cache:'no-store',signal:AbortSignal.timeout(9000)})
 if(!r.ok||!r.headers.get('Content-Type')?.startsWith('image/png'))continue
 await c.put(x.path,r);saved.add(x.path);updateStatus()
 if(view===x&&$('missing'))openSheet(x.id,x.p)
 }catch{}
 }}))
 }catch{}finally{busy=false;updateStatus()}
 if(saved.size<sheets.length&&retries++<12&&navigator.onLine!==false)setTimeout(syncDocs,12000)
}
function releasePage(){token++;view=null;if(objectURL)URL.revokeObjectURL(objectURL);objectURL=null}
dlg.addEventListener('close',()=>{releasePage();marks={};dlg.classList.remove('emergency')})
function emergencyPanel(content){
 dlg.classList.add('emergency')
 dlg.innerHTML='<div class="line ehead"><strong>'+tail+' · EMERGENCY</strong><button onclick="dlg.close()">Normal</button></div>'+content
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function ids(){return aircraft[tail]?.emergency||[f.id]}
function warning(){return '<div class="note">'+(aircraft[tail]?.emergencyNote||'')+'Study reference · Use the current onboard POH and supplements.</div>'}
function emergencies(){
 releasePage()
 const options=sheets.filter(x=>ids().includes(x.id))
 if(linksOnly)return emergencyPanel(warning()+'<div class="note">These pages open online PDFs. They need Internet and are NOT available offline. Keep approved emergency documents onboard.</div>'+ids().map(id=>'<h2>'+refs[id].title+'</h2>'+options.filter(x=>x.id===id).map(x=>'<a class="item" target="_blank" rel="noopener" href="'+refs[id].url+'#page='+x.p+'">'+x.label+'<small>PDF p. '+x.p+' · online</small></a>').join('')).join(''))
 if(options.length===1)return openSheet(options[0].id,options[0].p)
 emergencyPanel(warning()+ids().map(id=>'<h2>'+refs[id].title+'</h2>'+options.filter(x=>x.id===id).map(x=>'<button class="item" onclick="openSheet('+id+','+x.p+')">'+x.label+'<small data-page="'+x.path+'"></small></button>').join('')).join('')+'<button onclick="syncDocs()">Retry offline download</button>')
 updateStatus()
}
async function openSheet(id,p){
 releasePage()
 const x=sheets.find(t=>t.id===id&&t.p===p),seq=token,r=refs[id]
 view=x;z=1
 const idx=p-r.start
 const nav='<div class="line tools">'+(ids().length>1||r.labels.length>1?'<button onclick="emergencies()">Index</button>':'')+(idx?'<button onclick="openSheet('+id+','+(p-1)+')">Prev</button>':'')+(idx<r.labels.length-1?'<button onclick="openSheet('+id+','+(p+1)+')">Next</button>':'')+'<button onclick="zoom(-.5)">−</button><button onclick="zoom(.5)">+</button></div>'
 emergencyPanel('<h2>'+r.title+' · p. '+p+'</h2>'+warning()+nav+'<div id="paper">Loading page…</div><small>Tap beside a step to mark it. Marks clear on return to Normal.</small><a target="_blank" rel="noopener" href="'+r.url+'#page='+p+'">Full source · online</a>')
 try{
 let resp
 try{resp=await (await caches.open(cacheID)).match(x.path)}catch{}
 if(!resp)resp=await fetch(x.path,{signal:AbortSignal.timeout(4000)})
 if(!resp.ok||!resp.headers.get('Content-Type')?.startsWith('image/png'))throw Error()
 const blob=await resp.blob()
 if(seq!==token)return
 objectURL=URL.createObjectURL(blob)
 const img=new Image();img.src=objectURL;img.alt=x.label;await img.decode()
 if(seq!==token)return
 $('paper').innerHTML='<div id="scrollPage"><div id="sheet"></div></div>'
 $('sheet').append(img)
 img.onclick=e=>{const b=img.getBoundingClientRect();(marks[x.path]??=[]).push([(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]);paint()}
 paint()
 }catch{if(seq===token)$('paper').innerHTML='<p id="missing" class="note">Page unavailable. Use the onboard checklist. Connect to the Mac to save this page.</p><button onclick="syncDocs();openSheet('+id+','+p+')">Retry</button>'}
}
function zoom(d){if($('sheet'))$('sheet').style.width=(z=Math.min(5,Math.max(1,z+d)))*100+'%'}
function paint(){
 const el=$('sheet'),m=marks[view.path]||[]
 el.querySelectorAll('button').forEach(b=>b.remove())
 m.forEach(([a,b],i)=>{const tick=document.createElement('button');tick.className='tick';tick.textContent='✓';tick.style.left=a*100+'%';tick.style.top=b*100+'%';tick.onclick=()=>{m.splice(i,1);paint()};el.append(tick)})
}
window.addEventListener('online',()=>{retries=0;syncDocs()})

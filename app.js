const $=id=>document.getElementById(id),root=$('root'),dlg=$('modal')
let tail='',data=[],s,f,key
function read(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}
function put(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{$('fault').textContent='Storage unavailable · changes are temporary'}}
let extra=read('fd-extra',{})
for(const [n,i] of Object.entries(extra))if(/^[A-Z0-9-]{3,10}$/.test(n)&&fleet[i]&&!fleet.some(a=>a.t.includes(n)))fleet[i].t.push(n)
const pick=n=>fleet.find(a=>a.t.includes(n))
function type(n){return aircraft[n]?.checklist??pick(n).id}
function display(n){return aircraft[n]?.display||pick(n).name}
function showFleet(){
dlg.close();let last=read('fd-last',defaultTail)
root.innerHTML='<header><div><em>FLEET &nbsp; / &nbsp; 10</em><h1>Choose aircraft</h1></div>'+(pick(last)?'<button class="primary" data-n="'+last+'">Open '+last+'</button>':'')+'</header><p>Normal & emergency · Study edition · '+fleet.flatMap(a=>a.t).length+' aircraft</p><div class="lookup"><input type="search" id="query" placeholder="Search tail number or aircraft" aria-label="Search aircraft" autocomplete="off"></div><div id="groups"></div><details><summary>Add a registration</summary><input id="extra" placeholder="Registration"><select id="category">'+fleet.map((a,i)=>'<option value="'+i+'">'+a.name+'</option>').join('')+'</select><button onclick="add()">Add tail</button></details><p>Air America · Check the current fleet and revisions before use.</p>'
$('query').oninput=e=>filter(e.target.value);filter('');scrollTo(0,0)}
root.onclick=e=>{let b=e.target.closest('[data-n]');if(b)selectTail(b.dataset.n)}
function filter(q){$('groups').innerHTML=fleet.map(a=>{let ns=a.t.filter(n=>(n+' '+display(n)).toUpperCase().includes(q.trim().toUpperCase()));return ns.length?'<div class="groupCard"><h2>'+a.name+'<small>'+ns.length+'</small></h2><div class="tails">'+ns.map(n=>'<button data-n="'+n+'">'+n+'</button>').join('')+'</div></div>':''}).join('')||'<p>No matching registration.</p>'}
function add(){let n=$('extra').value.trim().toUpperCase(),i=+$('category').value;if(!/^[A-Z0-9-]{3,10}$/.test(n)||pick(n))return alert('Use a new registration.');extra[n]=i;put('fd-extra',extra);fleet[i].t.push(n);selectTail(n)}
function fresh(){return {p:0,t:{},warm:false}}
function selectTail(n){
tail=n;f=pick(n);data=lists[type(n)];key='fd3-'+n
s=read(key,null)
if(!s){
 const previous=read('fd2-'+n,{})
 s=fresh()
 for(const field of ['p','t','warm','wb','checkRevision'])if(previous[field]!==undefined)s[field]=previous[field]
}
const revision=fingerprint(data)
if(s.checkRevision&&s.checkRevision!==revision){s.p=0;s.t={};s.warm=false}
s.checkRevision=revision
put('fd-last',n);draw();scrollTo(0,0)}
function rows(i){let g=data[i],j=g.findIndex(t=>t.startsWith('!Warm engine'));return g.map((x,k)=>[x,i+'-'+k]).filter(([x],k)=>k&&!(s.warm&&j>0&&k>j&&k<=j+5))}
function stats(i){let a=rows(i).filter(([x])=>!x.startsWith('!'));return [a.filter(([,k])=>s.t[k]).length,a.length]}
function preEnd(){return data.findIndex(g=>g[0]==='Before start')}
function preTotal(){
 let a=0,b=0
 for(let i=0;i<preEnd();i++){const [x,y]=stats(i);a+=x;b+=y}
 return [a,b]
}
function phaseName(i){
 return phaseTitles[f.id]?.[i]||data[i][0]
}
function phases(){
 const n=preEnd(),[done,total]=preTotal()
 const entry=i=>{const [a,b]=stats(i);return '<button class="line '+(s.p===i?'active':a===b?'checked':'')+'" onclick="go('+i+')"><span>'+phaseName(i)+'</span><small>'+(a===b?'✓ ':'')+a+'/'+b+'</small></button>'}
 const group='<details class="pre" '+(s.p<n?'open':'')+'><summary>Preflight <small>'+done+'/'+total+'</small></summary><progress max="'+total+'" value="'+done+'"></progress><div>'+data.slice(0,n).map((_,i)=>entry(i)).join('')+'</div></details>'
 return '<div id="phaseList">'+group+data.slice(n).map((_,i)=>entry(n+i)).join('')+'</div>'
}
function heading(i){
 const n=preEnd(),[done,total]=preTotal()
 return i<n?'<button class="crumb" onclick="menu()">Preflight · '+done+'/'+total+' &nbsp; / &nbsp; '+(i+1)+' of '+n+' ▾</button>':'<em>'+display(tail)+' · '+(i-n+2)+' / '+(data.length-n+1)+'</em>'
}
function draw(){
let i=s.p,[a,b]=stats(i),first=true,top=$('panel')?.scrollTop||0
let notice=aircraft[tail]?.notice||f.notice||''
root.innerHTML='<header class="flightbar"><button class="registration" onclick="showFleet()"><strong>'+tail+' ▾</strong><small>'+display(tail)+'</small></button><button class="perf" onclick="performancePanel()">Speeds &amp; power</button><button class="wbbutton" onclick="balance()">W&amp;B</button><button onclick="resetAsk()">Restart</button></header><article><aside id="panel"><em>Flight phases</em>'+phases()+'</aside><div><section><div class="line">'+heading(i)+'<button class="red" onclick="emergencies()">Emergency</button></div><div class="line stage"><h1>'+phaseName(i)+'</h1><b>'+a+' / '+b+'</b></div><progress value="'+a+'" max="'+b+'"></progress><small>Study only · Verify with POH & supplements</small>'+(notice?'<div class="note">'+notice+'</div>':'')+'</section>'+rows(i).map(([x,k])=>{
if(x.startsWith('!Warm'))return '<button class="item active" onclick="warm()">'+(s.warm?'Warm · priming omitted. Restore steps':'Warm engine? Tap to omit priming')+'</button>'
if(x.startsWith('!'))return '<div class="note">'+x.slice(1)+'</div>'
let [label,value]=x.split('|'),on=!!s.t[k],current=!on&&first;if(current)first=false
return '<button class="item '+(on?'checked':current?'active':'')+'" aria-pressed="'+on+'" data-k="'+k+'" onclick="tick(this.dataset.k)"><i>'+(on?'✓':'')+'</i>'+label+'<b>'+value+'</b></button>'}).join('')+'<p>Abbreviated normal procedures. Use the onboard checklist for full procedures, limits, abnormal and emergency items.</p><a target="_blank" rel="noopener" href="'+(f.id===49?'https://airamericafc.com/wp-content/uploads/2025/03/N529AT-N528AT-PIPISTREL-ALPHA-TRAINER-LSA-POH-2024.pdf':type(tail)==='RX'||f.id===0?'https://airamericafc.com/wp-content/uploads/2024/03/N702GR_-N725MH-C172R-PIM-1998-1999.pdf':f.url)+'">Reference · online</a></div></article><footer><button onclick="menu()">Phases</button><button '+(!i?'disabled':'')+' onclick="go(s.p-1)">Back</button><button class="primary" onclick="nextPhase()">'+(i===data.length-1?'Review':i<preEnd()-1?'Next section':'Next phase')+'</button></footer>'
$('panel').scrollTop=top;put(key,s)}
function tick(k){s.t[k]=!s.t[k];draw();document.querySelector('[data-k="'+k+'"]').focus({preventScroll:true})}
function warm(){s.warm=!s.warm;let j=data[s.p].findIndex(x=>x.startsWith('!Warm'));for(let k=1;k<=5;k++)delete s.t[s.p+'-'+(j+k)];draw()}
function go(p){dlg.close();s.p=p;draw();scrollTo(0,0)}
function show(title,html){dlg.innerHTML='<div class="line"><h2>'+title+'</h2><button onclick="dlg.close()">Close</button></div>'+html;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function menu(){show(tail+' · Phases','<button class="red" onclick="emergencies()">Emergency</button>'+phases().replace('id="phaseList"','class="dialogList"'))}
function nextPhase(){if(s.p===data.length-1)return menu();let [a,b]=stats(s.p);if(a===b)go(s.p+1);else show('Open items','<p>'+(b-a)+' items remain unchecked.</p><button onclick="go(s.p+1)">Continue with items open</button>')}
function resetAsk(){show('Restart · '+tail,'<p>Restart from the first checklist? This will erase all checkmarks and W&amp;B loads for this aircraft on this device.</p><button onclick="s=fresh();s.checkRevision=fingerprint(data);go(0)">Restart &amp; clear loads</button>')}
async function offline(){
 const el=$('state')
 try{
  const reg=await navigator.serviceWorker.register('./sw.js')
  await navigator.serviceWorker.ready
  const verify=()=>{
   const channel=new MessageChannel()
   channel.port1.onmessage=e=>{el.textContent=e.data?'Normal checks saved':'Offline unavailable';el.className=e.data?'ok':''}
   navigator.serviceWorker.controller?.postMessage('verify', [channel.port2])
  }
  navigator.serviceWorker.addEventListener('controllerchange',()=>{el.textContent='Update ready · Reopen app'})
  verify()
 }catch{el.textContent='Offline unavailable · Check HTTPS trust and reload'}
}

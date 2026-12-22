function massCalc(profile,load,rows){
 const num=(v,signed=false)=>{
  if(!/^-?(?:\d+\.?\d*|\.\d+)$/.test(String(v))||!Number.isFinite(+v)||(!signed&&+v<0))throw Error('Check numeric entries. Only moments and arms may be negative.')
  return +v
 }
 const kg=load.unit==='kg'?1/0.45359237:1
 if(!profile.empty||profile.moment==null||profile.moment===''||!profile.max)throw Error('Complete aircraft data above to calculate totals.')
 let w=num(profile.empty),m=num(profile.moment,true),max=num(profile.max),missing=false
 if(!w||max<=w)throw Error('Check empty weight and maximum takeoff weight.')
 let out=[0,1,2].map(()=>[w,m])
 for(let [k,label,fuel] of rows){
  let a=num(load[k]===''?0:load[k]??0),weights
  if(fuel){
   let taxi=num(load[k+'taxi']||0),trip=num(load[k+'trip']||0)
   if(taxi+trip>a+1e-9)throw Error(label+' · Burn exceeds usable fuel entered.')
   if(!a)continue
   if(!load.density)throw Error('Enter fuel density in lb/US gal.');let d=num(load.density)
   if(!d)throw Error('Enter a positive fuel density.')
   weights=[a,a-taxi,Math.max(0,a-taxi-trip)].map(x=>x*d)
  }else weights=Array(3).fill(a*kg)
  if(!a)continue
  if(profile[k]==null||profile[k]==='')missing=true
  let arm=num(profile[k]||0,true)
  out.forEach((v,i)=>{v[0]+=weights[i];v[1]+=weights[i]*arm})
 }
 return {max,points:out.map(([weight,moment])=>({weight,cg:missing?null:moment/weight}))}
}
function wbModel(n){
 const a=aircraft[n]
 return a?{...models[a.model],model:a.model,issue:a.issue}:null
}
function builtLimits(n,p){
 let m=wbModel(n)
 if(!m)return []
 let env=(m.variants?.[p.kit]||m.limits).map(r=>r.slice())

 if(+p.max!==env.at(-1)[0])return []
 if(env[0][0]===1)env[0][0]=Math.min(+p.empty,env[1][0]-1)
 return env
}

function balance(){
 const src=wbSource[tail],pk='wb-profile-'+tail
 const model=wbModel(tail),saved=read(pk,{})
 const base={...model?.arms,...(src?{empty:src[0],moment:src[1],max:src[2]}:{})}
 const revision=fingerprint([src,model,aircraft[tail]?.holdMoment])
 const overrides=()=>Object.fromEntries(Object.entries(p).filter(([k,v])=>!(k in base)||String(v)!==String(base[k])))
 let p={...base,...saved},l=s.wb??={unit:'lb'}
 if(saved.revision!==revision)p.checked=false
 const custom=Object.keys(overrides()).some(k=>k in base||k==='limits'&&p[k])
 function saveProfile(){p.revision=revision;put(pk,overrides())}
 if(l.density==null)l.density=model?.density??''
 const badMoment=src&&aircraft[tail]?.holdMoment
 if(badMoment&&src&&+p.moment===src[1]&&!p.corrected)p.moment=''
 const az=model?.maxZeroFuelLb,single=model&&!model.arms.bag2
 const seats=model?Object.keys(model.arms).filter(k=>k.startsWith('seat')).length:4
 const rows=['Pilot','Front right','Passenger 3','Passenger 4','Passenger 5','Passenger 6'].slice(0,seats).map((v,i)=>['seat'+i,v])
 rows.push(['bag1',az?'Nose baggage':'Baggage A'])
 if(!single||l.bag2)rows.push(['bag2',az?'Rear baggage':single?'Unsupported bag B':'Baggage B'])
 rows.push(['fuel1','Usable fuel',true],['fuel2','Second group',true])
 const risk=model?.issue,check=custom||!!risk||!src||az||aircraft[tail]?.unlisted||!!saved.limits||!!Object.keys(saved).find(k=>k in (model?.arms||{})&&+saved[k]!==model.arms[k])
 const summary=model?model.model+' · '+model.ref:'Manual configuration required'
 let field=(key,profile=false)=>'<input type="text" inputmode="decimal" autocomplete="off" aria-label="'+key+(profile?' aircraft profile':' load')+'" data-key="'+key+'" data-profile="'+Number(profile)+'">'
 show(tail+' · Weight &amp; balance',`<section class="wb">
 <p class="wbwarn">Planning only · Verify current aircraft records and POH before use. No automatic flight clearance. Verify seat, baggage, tank, ramp and landing limits independently.</p>
 ${aircraft[tail]?.wbNote?'<p class="wbwarn">'+aircraft[tail].wbNote+'</p>':''}
 <p>${summary}</p>
 ${custom?'<p class="wbwarn">Local overrides active. Compare Aircraft data with the current aircraft record.</p>':''}
 ${risk?'<p class="wbwarn">'+risk+'</p>':''}
 ${!aircraft[tail]?.unlisted?'':'<p class="wbwarn">Not listed in current FSP aircraft view. Confirm availability.</p>'}
 ${model?.variants?'<label>Confirmed configuration<select id="wbkit"><option value="">Unknown</option><option value="std">Standard '+model.limits.at(-1)[0]+'</option>'+Object.keys(model.variants).map(v=>'<option>'+v+'</option>').join('')+'</select></label>':''}
 <details ${!src||badMoment?'open':''}><summary>Aircraft data · lb / in</summary>
 <p>${src?'AAFC list · May 27, 2026 · Record '+src[3]+' (US)<br>Source values · '+src[0]+' lb / '+src[1]+' lb·in / '+src[2]+' lb':'No complete AAFC record. Enter current aircraft data.'}</p>
 ${[['empty','Basic empty weight · lb'],['moment','Empty moment · lb·in (unscaled)'],['max','Max takeoff · lb']].map(([k,v])=>'<label>'+v+field(k,true)+'</label>').join('')}
 <h3>Station arms · inches</h3>
 ${rows.map(([k,v])=>'<label>'+v+field(k,true)+'</label>').join('')}
 <p>Verify any saved overrides. These values and station arms stay on this device for ${tail} after Restart.</p></details>
 ${check?'<button id="wback" type="button"></button>':''}

 <details><summary>Custom envelope · ${tail}</summary><p>Enter POH breakpoints from lowest to highest weight, one row per line. Use lb, forward CG and aft CG in inches separated by spaces. Linear limits only. Overrides built-in data. Clear to restore defaults.</p><textarea id="cglimits" rows="4" aria-label="Envelope limits" placeholder="lb   forward   aft"></textarea></details>

 <label>People &amp; bags<select id="wbunit"><option>lb</option><option>kg</option></select></label>
 <p>Blank loads count as zero. Check station arms in Aircraft data. Fixed arms only.</p>
 <label><b>Station</b><b id="wbmass"></b></label>
 ${rows.filter(r=>!r[2]).map(([k,v])=>'<label>'+v+field(k)+'</label>').join('')}
 <h3>Usable fuel · US gal</h3><label>Density · lb/US gal ${field('density')}</label>
 ${rows.filter(r=>r[2]).map(([k,v])=>(k==='fuel2'?'<details '+(+l.fuel2?'open':'')+'><summary>Second fuel group</summary>':'')+'<label>'+v+' at ramp'+field(k)+'</label><label>Taxi burn · gal'+field(k+'taxi')+'</label><label>Trip burn · gal'+field(k+'trip')+'</label>'+(k==='fuel2'?'</details>':'')).join('')}
 <p>Use separate groups for different arms. Check the full fuel burn sequence and CG limits independently. Do not use for variable-arm tanks.</p>
 <div id="wbout" aria-live="polite"></div><div id="cgplot"></div> <button id="wbclear">Clear loads</button></section>`)
 if(model?.variants){
  $('wbkit').value=p.kit||''
  $('wbkit').onchange=e=>{p.kit=e.target.value;p.checked=false;saveProfile();update()}
 }
 if(check)$('wback').onclick=()=>{p.checked=!p.checked;saveProfile();update()}
 $('cglimits').value=p.limits||''
 $('cglimits').oninput=e=>{p.checked=false;p.limits=e.target.value;saveProfile();update()}
 function update(){
  $('cgplot').innerHTML=''
  $('wbmass').textContent=l.unit
  try{
   if(check){
    $('wback').textContent=p.checked?'Aircraft data confirmed · Undo':'I verified the configuration and current W&B record'
    if(!p.checked)throw Error('Results paused · Review Aircraft data and confirm the aircraft record.')
   }
   if(badMoment&&+p.moment===src[1]&&+p.empty===src[0])throw Error('The original weight and moment conflict with the listed CG. Enter corrected data.')
   if(single&&+l.bag2)throw Error('Clear unsupported baggage B.')
   if(model?.variants&&(!p.kit||!builtLimits(tail,p).length)&&!p.limits?.trim())throw Error('Match configuration to MTOW or enter approved custom limits.')
   let {max,points}=massCalc(p,l,rows),delta=max-points[1].weight
   $('wbout').innerHTML='<table><tr><th>Phase</th><th>lb</th><th>CG (in)</th></tr>'+points.map(({weight,cg},i)=>'<tr><td>'+['Ramp','Takeoff','Landing'][i]+'</td><td>'+weight.toFixed(1)+'</td><td>'+(cg===null?'—':cg.toFixed(2))+'</td></tr>').join('')+'</table><strong class="'+(delta<0?'wbover':'')+'">'+(delta<0?'Over MTOW by ':'MTOW margin · ')+((delta<0?Math.ceil:Math.floor)(Math.abs(delta)*10)/10).toFixed(1)+' lb</strong>'+(points[0].cg===null?'<p>Missing arm for a loaded station.</p>':'')
   if(az){
    let zfw=points[0].weight-((+l.fuel1||0)+(+l.fuel2||0))*(+l.density||0)
    if(zfw>model.maxZeroFuelLb||points[2].weight>model.maxLandingLb)$('wbout').innerHTML+='<p class="wbover">Aztec · Zero fuel or landing weight exceeded</p>'
   }
   if(model?.gearUpMoment&&points[1].cg!==null){
    $('wbout').innerHTML+='<p>Table · gear down. Plot · gear up between takeoff and landing. Check both gear positions.</p>'
    points.slice(1).forEach(q=>q.cg+=model.gearUpMoment/q.weight)
   }
   cgPlot(points,p,l)
  }catch(e){$('wbout').textContent=e.message}
 }
 const inputs=dlg.querySelectorAll('.wb input')
 for(let el of inputs){
  let obj=+el.dataset.profile?p:l,k=el.dataset.key
  el.value=obj[k]??''
  el.oninput=()=>{if(obj===p){p.checked=false;if(k==='moment')p.corrected=true;}obj[k]=el.value.trim().replace(',','.');saveProfile();put(key,s);update()}
 }
 $('wbunit').value=l.unit
 $('wbunit').onchange=e=>{
  for(let el of inputs)if(el.dataset.profile==='0'&&/^(seat|bag)/.test(el.dataset.key)&&el.value){
   if(!Number.isFinite(+l[el.dataset.key])){e.target.value=l.unit;return}
  }
  for(let [k] of rows)if(!k.startsWith('fuel')&&l[k])l[k]=String(+(l[k]*(l.unit==='lb'?0.45359237:1/0.45359237)).toFixed(6))
  l.unit=e.target.value;put(key,s);balance()
 }
 $('wbclear').onclick=()=>{if(confirm('Clear people, baggage and fuel for '+tail+'?')){delete s.wb;put(key,s);balance()}}
 update()
}

function cgLimits(raw,max){
 if(!raw.trim())return []
 let a=raw.trim().split(/\n/).map(line=>{
  let row=line.trim().split(/\s+/)
  if(row.length!==3||row.some(v=>!/^[-+]?\d+(\.\d+)?$/.test(v)||!Number.isFinite(+v)))throw Error('Use three numbers per line with decimal points.')
  return row.map(Number)
 })
 if(a.length<2||a.some(([w,x,y],i)=>w<=0||w>max||x>=y||(i&&w<=a[i-1][0])))throw Error('Check ascending weights up to MTOW and forward < aft. Enter at least two rows.')
 return a
}
function cgAt(a,b,t){
 const weight=a.weight*(1-t)+b.weight*t
 return {weight,cg:(a.weight*a.cg*(1-t)+b.weight*b.cg*t)/weight}
}
function cgStatus(env,{weight:w,cg}){
 let i=env.findIndex(r=>r[0]>=w)
 if(i<0||w<env[0][0])return 'No limits at this weight'
 let a=env[Math.max(0,i-1)],b=env[i],t=i?(w-a[0])/(b[0]-a[0]):0
 let edge=j=>a[j]+(b[j]-a[j])*t
 return cg<edge(1)?'Forward of limit':cg>edge(2)?'Aft of limit':'Within plotted limits'
}
function cgPlot(points,p,l){
 const box=$('cgplot')
 box.innerHTML=''
 let env=[],note='No CG envelope loaded · Path only'
 try{
  env=cgLimits(p.limits||'',+p.max)
  if(env.length)note='User-entered limits · Verify against current POH'
  else {
   env=builtLimits(tail,p)
   note=env.length?wbModel(tail).model+' · Reference envelope · Confirm applicability':'No matching envelope · Check MTOW, configuration and supplements'
  }
 }catch(e){note='Envelope hidden · '+e.message}
 box.innerHTML='<h3>CG envelope</h3><p>'+note+'</p>'
 if(points.some(q=>q.cg===null)){box.innerHTML+='<p>Enter all loaded station arms to plot CG.</p>';return}
 const [r,a,b]=points,xx=points.map(q=>q.cg).concat(env.flatMap(v=>v.slice(1))),yy=points.map(q=>q.weight).concat(env.map(v=>v[0]))
 let lo=Math.min(...xx),hi=Math.max(...xx),bot=Math.min(...yy),top=Math.max(...yy)
 let dx=Math.max(2,hi-lo)*.13,dy=Math.max(100,top-bot)*.12
 lo-=dx;hi+=dx;bot-=dy;top+=dy
 const X=x=>54+270*(x-lo)/(hi-lo),Y=y=>214-184*(y-bot)/(top-bot),xy=q=>X(q.cg)+','+Y(q.weight)
 let svg='<svg viewBox="0 0 350 257" role="img" aria-label="Weight in pounds versus CG in inches"><g font-size="12" fill="#415875">'
 for(let i=0;i<=4;i++){
  let x=lo+(hi-lo)*i/4,y=bot+(top-bot)*i/4
  svg+='<path stroke="#dce6ef" d="M54 '+Y(y)+'H324 M'+X(x)+' 30V214"/><text x="46" y="'+(Y(y)+4)+'" text-anchor="end">'+Math.round(y)+'</text><text x="'+X(x)+'" y="232" text-anchor="middle">'+x.toFixed(2)+'</text>'
 }
 svg+='<text x="12" y="16">lb</text><text x="189" y="253" text-anchor="middle">CG (in)</text></g>'
 if(env.length)svg+='<polygon fill="#c8e8ff" fill-opacity=".54" stroke="#1260ae" stroke-width="1.6" points="'+env.concat([...env].reverse()).map(([w,x,y],i)=>X(i<env.length?x:y)+','+Y(w)).join(' ')+'"/>'
 function path(start,end,color){return '<polyline fill="none" stroke="'+color+'" stroke-width="2.5" points="'+Array.from({length:101},(_,i)=>xy(cgAt(start,end,i/100))).join(' ')+'"/>'}
 svg+=(wbModel(tail)?.gearUpMoment?'':path(r,a,'#778595'))+path(a,b,'#183766')
 const colors=['#64748b','#1456ce','#00745d'],names=['Ramp','Takeoff','Landing']
 points.forEach((q,i)=>svg+='<circle cx="'+X(q.cg)+'" cy="'+Y(q.weight)+'" r="'+(7-i*1.6)+'" fill="'+colors[i]+'" stroke="white"/>')
 box.innerHTML+=svg+'<circle id="cgpin" r="10" fill="none" stroke="#b33b0b" stroke-width="2"/></svg><div class="cgkeys">'+names.map((n,i)=>'<button style="color:'+colors[i]+'">● '+n+'</button>').join('')+'</div><label for="cgburn">Trip fuel burned</label><input id="cgburn" type="range" min="0" max="100" value="0"><div id="cgread" aria-live="polite"></div><p>Assumes proportional burn across fuel groups in each phase. Check actual tank sequence. Only the selected point is compared. Ramp limits excluded.</p>'
 const slider=$('cgburn')
 function mark(q,name,ramp=false){
  $('cgpin').setAttribute('cx',X(q.cg));$('cgpin').setAttribute('cy',Y(q.weight))
  let status=ramp?'Ramp · No limit check':env.length?cgStatus(env,q):'No limit check'
  $('cgread').innerHTML='<b>'+name+' · '+q.weight.toFixed(1)+' lb · '+q.cg.toFixed(2)+' in</b><br><span class="'+(/of limit/.test(status)?'wbover':'')+'">'+status+'</span>'
 }
 slider.oninput=()=>{let t=+slider.value/100;mark(cgAt(a,b,t),t===0?'Takeoff':t===1?'Landing':slider.value+'% burned')}
 box.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{slider.value=i===2?100:0;mark(points[i],names[i],i===0)})
 slider.oninput()
}

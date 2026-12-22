function refType(n){return aircraft[n]?.performance??'unknown'}
function climbTable(c){
 const v=c.climb
 if(!v)return ''
 const row=(name,description,values)=>'<tr><th scope="row">'+name+'<small>'+description+'</small></th>'+values.map(value=>'<td>'+value+' <span>'+c.units+'</span></td>').join('')+'</tr>'
 return '<table class="climb"><caption>Climb speeds · '+(v.labels[0]==='Sea level'?'Flaps up':'Gross weight')+'</caption><thead><tr><th scope="col">Speed</th>'+v.labels.map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+row('Vx','Best angle',v.vx)+row('Vy','Best rate',v.vy)+'</tbody></table>'
}
function perfRows(items){return items.split(';').map(pair=>{const [label,v]=pair.split('|');if(label.startsWith('Va · ')&&label.includes(' / '))return label.slice(5,-3).split(' / ').map((weight,i)=>'<div class="spec"><span>Va · '+weight+' lb</span><b>'+v.split(' / ')[i]+' KIAS</b></div>').join('')
 if(label.includes('MP / prop')){const [mp,rpm]=v.split(' / ');return '<div class="spec"><span>'+label.split(' · ')[0]+'</span><b>MP '+mp+'<br>Prop '+rpm+'</b></div>'}
 if(label.startsWith('Vfe · ¼'))return ['¼','½','Full'].map((setting,i)=>'<div class="spec"><span>Vfe · '+setting+' flaps</span><b>'+v.split(' / ')[i]+' MPH</b></div>').join('')
 return '<div class="spec"><span>'+label+'</span><b>'+v+'</b></div>'}).join('')}
function performancePanel(id=refType(tail)){
 const row=roster[tail],c=perfCards[id],amb=aircraft[tail]?.compare
 const note=aircraft[tail]?.performanceNote||''
 let html='<small>'+(row?row.join(' · '):display(tail))+'</small><p class="note">Study only · Use the current aircraft POH, placards and supplements. '+note+'</p>'
 if(amb)html+='<div class="line">'+amb.map(t=>'<button class="'+(id===t?'primary':'')+'" onclick="performancePanel(this.dataset.type)" data-type="'+t+'">172'+t+' · compare</button>').join('')+'</div>'
 if(c){
 html+='<h2>'+c.title+'</h2>'+climbTable(c)+'<p>'+c.note+'</p><h3>Reference speeds · '+c.units+'</h3>'+perfRows(c.speeds)+'<h3>Power settings</h3>'+perfRows(c.power)+'<p>RPM alone does not determine power. Check pressure altitude, temperature, mixture and the applicable performance chart.</p>'
 if(cruiseTables[id])html+='<h3>Cruise · Fig. 5-8</h3><small>Recommended lean mixture · '+c.cruiseNote+' Selected published rows only. No interpolation.</small><div class="line"><label>PA, ft<select id="pa">'+Object.keys(cruiseTables[id]).map(a=>'<option>'+a+'</option>').join('')+'</select></label><label>ISA, °C<select id="delta"><option value="0">−20</option><option value="1" selected>0</option><option value="2">+20</option></select></label></div><div id="grid"></div>'
 html+='<h3>References · online</h3>'+c.links.concat([['school','Operator checklist'],[23,'Fleet W&B · May 2026']]).map(([k,l])=>'<p><a target="_blank" rel="noopener" href="'+(k==='school'?(f.url||refURLs[33]):refURLs[k])+'">'+l+'</a></p>').join('')
 }else if(!amb)html+='<p>No verified model for this added registration. Check the aircraft manual.</p>'
 dlg.classList.add('specs')
 show(tail+' · Speeds & power',html)
 if(cruiseTables[id]){
 const drawGrid=()=>{const j=1+3*Number($('delta').value),max=c.maxPercent
 $('grid').innerHTML='<table><thead><tr><th>RPM</th><th>Power</th><th>KTAS</th><th>USG/h</th></tr></thead><tbody>'+cruiseTables[id][$('pa').value].filter(r=>r[j]&&r[j]<=max).map(r=>'<tr><td>'+r[0]+'</td><td>'+r[j]+'%</td><td>'+r[j+1]+'</td><td>'+r[j+2].toFixed(1)+'</td></tr>').join('')+'</tbody></table>'}
 $('pa').onchange=$('delta').onchange=drawGrid;drawGrid()
 }
}
dlg.addEventListener('close',()=>dlg.classList.remove('specs'))

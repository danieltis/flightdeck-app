function fingerprint(value){
 let h=2166136261
 for(const c of JSON.stringify(value))h=Math.imul(h^c.charCodeAt(0),16777619)
 return (h>>>0).toString(16)
}
function configure(catalog,models,checks,performanceData){
 const {groups,aircraft,defaultTail}=catalog,{normal:lists,emergency:refs,phaseTitles}=checks
 const {profiles,cruiseTables,refURLs}=performanceData
 function check(ok,msg){if(!ok)throw Error('Configuration · '+msg)}
 const fleet=groups.map(g=>({...g,t:[]}))
 const wbSource={},roster={},perfCards={}
 check(Object.hasOwn(aircraft,defaultTail),'defaultTail')
 check(new Set(groups.map(g=>g.id)).size===groups.length,'duplicate group')
 for(let g of groups)check(Number.isInteger(g.id)&&lists[g.id]&&refs[g.id],g.name)
 for(let [id,list] of Object.entries(lists))check(list.findIndex(r=>r[0]==='Before start')>0&&list.every(r=>r.length>1&&r.every(x=>typeof x==='string')), 'checklist '+id)
 for(let [id,r] of Object.entries(refs))check(/^\d+$/.test(id)&&Number.isInteger(r.start)&&r.start>0&&r.labels.length&&r.start+r.labels.length-1<=r.total&&new URL(r.url).origin==='https://airamericafc.com','emergency '+id)
 for(let [id,v] of Object.entries(profiles)){
  const rows=k=>v[k].map(pair=>{check(pair.length===2&&pair.every(s=>typeof s==='string'),id+' '+k);return pair.join('|')}).join(';')
  perfCards[id]={...v,speeds:rows('speeds'),power:rows('power')}
 }
 for(let [id,v] of Object.entries(models)){
  check(Object.values(v.arms).every(Number.isFinite),id+' arms')
  for(let env of [v.limits,...Object.values(v.variants||{})])check(env.length>=2&&env.every((r,i)=>r.length===3&&r.every(Number.isFinite)&&r[1]<r[2]&&r[0]>0&&(!i||r[0]>env[i-1][0])),id+' envelope')
 }
 for(let [n,a] of Object.entries(aircraft)){
  const g=fleet.find(g=>g.id===a.group)
  check(/^[A-Z0-9-]{3,10}$/.test(n)&&g&&models[a.model]&&lists[a.checklist??a.group]&&(a.emergency||[a.group]).every(id=>refs[id]),n+' profile')
  check((a.compare||[a.performance]).every(id=>perfCards[id]),n+' performance')
  g.t.push(n)
  if(a.year)roster[n]=[a.year,a.type,a.serial]
  const v=[a.emptyLb,a.momentLbIn,a.mtowLb]
  if(v.some(x=>x!=null)){
   check(v.every(Number.isFinite)&&v[0]>0&&v[2]>v[0],n+' weight')
   wbSource[n]=[...v,a.recordDate]
  }
 }
 const sheets=Object.entries(refs).flatMap(([id,r])=>r.labels.map((label,j)=>({id:+id,p:r.start+j,label,path:'emergency/'+id+'-'+(r.start+j)+'.png'})))
 const docsID=fingerprint(refs)==='93476226'?'3':fingerprint(refs)
 return {docsID,fleet,aircraft,models,defaultTail,lists,refs,phaseTitles,sheets,wbSource,roster,perfCards,cruiseTables,refURLs}
}
if(typeof module!=='undefined')module.exports=configure

(async()=>{
 const names=['aircraft','models','checklists','performance']
 const values=await Promise.all(names.map(async n=>{
  const r=await fetch(n+'.json',{cache:'no-cache'})
  if(!r.ok)throw Error(n+'.json · '+r.status)
  try{return await r.json()}catch{throw Error('Invalid JSON · '+n+'.json')}
 }))
 Object.assign(window,configure(...values))
 for(const name of ['app','sync','performance','balance'])await new Promise((ok,fail)=>{
  const s=document.createElement('script')
  s.src=name+'.js';s.onload=ok;s.onerror=()=>fail(Error(s.src));document.body.append(s)
 })
 showFleet();offline();syncDocs()
})().catch(err=>{
 document.getElementById('state').textContent='App unavailable'
 document.getElementById('fault').textContent=err.message
})

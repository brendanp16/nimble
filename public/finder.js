import {openListing,showProductImage,sellerLink} from './listing.js'
import {common,regions,escape,icon} from './shared.mjs'
// The voice box fills in the finder through this object.
export const finder=(()=>{
const $=id=>document.getElementById(id)
const groups=[
 ['Comfort and movement',[0,3,2,1]],
 ['Daily activities',[4,5,6,10]],
 ['Health and wellness',[7,8,9,11]]
]
const joints=['Shoulders','Elbows','Wrists','Knees','Ankles']
// Concerns worth searching for on their own when the chosen area has no match.
const separable=[...common.filter(goal=>goal!=='Joint discomfort'),'Posture feedback','Walking difficulty']
let region='',working=false,model
const savedRegions=new Map()
let selected=new Set()
let joint=''
document.querySelector('.form').innerHTML=`
 <div id="status" role="status" class="sr-only"></div>
 <div id="choices"></div>
 <div class="actions">
  <div id="notice" role="alert" tabindex="-1"></div>
  <button class="primary" id="find">Show matches</button>
  <span id="count" role="status"></span>
  <div class="privacy">
   <button id="privacyToggle" aria-expanded="false" aria-controls="privacyInfo">How your choices are used</button>
   <p id="privacyInfo" hidden>Matched on this site’s server. Anything you say or type is used only to fill in these choices. Reloading clears them.</p>
  </div>
 </div>`
const panel=$('panel'),results=document.querySelector('.results')
$('privacyToggle').onclick=()=>{
 $('privacyInfo').hidden=!$('privacyInfo').hidden
 $('privacyToggle').setAttribute('aria-expanded',!$('privacyInfo').hidden)
}
document.addEventListener('click',e=>{
 if(!e.target.closest('.privacy')&&!$('privacyInfo').hidden)$('privacyToggle').click()
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('privacyInfo').hidden){
  $('privacyToggle').click()
  $('privacyToggle').focus()
 }
})
const options=()=>({
 Head:['Hearing accessibility','Sleep tracking'],Hands:['Limited grip','Holding objects','Writing','Eating','Joint discomfort'],Neck:['Neck discomfort','Posture feedback'],'Upper back':['Posture feedback','Upper back discomfort','Sitting for long periods'],'Lower back':['Back discomfort','Sitting for long periods','Stability concerns'],Feet:['Foot discomfort','Walking difficulty','Activity tracking'],Hips:['Hip discomfort','Stability concerns','Walking difficulty','Activity tracking'],
 Arms:['Muscle fatigue','Joint discomfort'],Knees:['Joint discomfort','Joint stiffness','Walking difficulty','Stability concerns']
}[region]||['Joint discomfort','Stability concerns'])
function chips(list,label='choiceTitle'){
 return `<div class="options" role="group" aria-labelledby="${label}">
  ${list.map(x=>`<button data-pick="${x}" aria-pressed="${selected.has(x)}"><span class="tick">${icon('Check')}</span>${x}</button>${!region&&x==='Joint discomfort'?`<label id="jointField" hidden>Which joint?
   <select id="joint" autocomplete="off" aria-describedby="jointNotice"><option value="">Choose a joint</option>${joints.map(j=>`<option ${joint===j?'selected':''}>${j}</option>`).join('')}</select>
   <span id="jointNotice" role="alert"></span>
  </label>`:''}`).join('')}
 </div>`
}
function updateActions(){
 $('count').textContent=!region&&selected.size?selected.size+' selected':''
 if(!region)$('jointField').hidden=!selected.has('Joint discomfort')
}
function clearResults(){
 results.hidden=true
 results.replaceChildren()
}
function render(){
 clearResults()
 panel.classList.toggle('all-goals',!region)
 $('choices').innerHTML=`
  <label class="area-label" for="area">Body area</label>
  <div class="area-row">
   <div class="select-wrap">
    <select id="area" autocomplete="off"><option value="">Any</option>${regions.map(r=>`<option ${region===r?'selected':''}>${r}</option>`).join('')}</select>
   </div>
   ${region?'<button id="clear">Clear</button>':''}
  </div>
  ${region?`<h3 id="choiceTitle">Concerns (optional)</h3>${chips([...new Set([...options(),...selected])])}`:
   groups.map(([title,indices],i)=>`<h3 id="group${i}">${title}</h3>${chips(indices.map(index=>common[index]),'group'+i)}`).join('')}`
 $('area').onchange=e=>choose(e.target.value)
 if(region)$('clear').onclick=()=>choose('')
 if(!region)$('joint').onchange=e=>{joint=e.target.value;clearResults();clearQuestion()}
 updateActions()
 clearQuestion()
}
function clearQuestion(){
 $('find').textContent='Show matches'
 if(!region)$('jointNotice').textContent=''
 if(!$('notice').classList.contains('urgent'))$('notice').textContent=''
}
let reveal
function setChoices(value,concerns){
 savedRegions.set(region,selected)
 region=value
 selected=concerns??savedRegions.get(region)??new Set()
 model?.preview(-1)
 model?.select(regions.indexOf(region))
 render()
}
function choose(value,fromMap){
 setChoices(value)
 // Labels on the map stay focused so that keyboard users can compare areas.
 if(!fromMap||!document.activeElement?.closest('.map'))$('area').focus({preventScroll:true})
 clearTimeout(reveal)
 if(!region||!matchMedia('(max-width:760px)').matches)return
 // On a phone, let the figure respond before moving down to the concerns.
 const show=()=>document.querySelector('.form').scrollIntoView({block:'start',behavior:fromMap&&!still.matches?'smooth':'auto'})
 fromMap&&!still.matches?reveal=setTimeout(show,1100):show()
}
const still=matchMedia('(prefers-reduced-motion: reduce)')
for(const type of ['pointerdown','wheel','keydown'])addEventListener(type,()=>clearTimeout(reveal),{passive:true,capture:true})
$('choices').onclick=e=>{
 const b=e.target.closest('[data-pick]')
 if(!b)return
 clearResults()
 const key=b.dataset.pick
 selected.has(key)?selected.delete(key):selected.add(key)
 b.setAttribute('aria-pressed',selected.has(key))
 updateActions()
 if(!region&&key==='Joint discomfort'&&selected.has(key))$('joint').focus()
 clearQuestion()
}
document.querySelector('.skip').onclick=()=>$('area').focus()
$('find').onclick=()=>submit()
function showResults(data,query){
 results.hidden=false
 const n=data.items.length
 const unmet=data.unmet||[]
 const multiple=!query.region&&query.concerns.length>1
 const subject=query.region||(multiple?'your concerns':query.concerns[0])
 const recap=query.region||multiple?query.concerns:[]
 results.innerHTML=`
  <div class="result-head">
   <div><h2 tabindex="-1" id="heading">${n} ${n===1?'product':'products'} for ${subject.toLowerCase()}</h2>
   ${recap.length?`<p>${recap.join(', ')}</p>`:''}</div>
   <button id="edit">Edit selections</button>
  </div>
  <div class="unmet" ${unmet.length?'':'hidden'}>
   <h2>Not covered by these results</h2>
   <div id="missing"></div>
  </div>
  <div id="resultNotice" role="alert" tabindex="-1"></div>
  <div class="products">
   ${data.items.map(p=>`<article>
    <div class="art"></div>
    <h2>${escape(p.name)}</h2>
    <p>${escape(p.category)} by ${escape(p.manufacturer)}</p>
    <p class="basis"></p>
    <ul>${p.features.map(f=>'<li>'+escape(f)+'</li>').join('')}</ul>
    <div class="cost"><strong>${escape(p.price)}</strong>${p.priceNote?`<p>${escape(p.priceNote)}</p>`:''}</div>
    ${sellerLink(p)}
    <button class="details" aria-haspopup="dialog" aria-label="View details for ${escape(p.name)}">View details</button>
   </article>`).join('')}
  </div>`
 const varied=new Set(data.items.map(p=>p.matched?.join())).size>1
 results.querySelectorAll('article').forEach((card,i)=>{
  const product=data.items[i]
  // Only worth saying when it tells the cards apart.
  const basis=card.querySelector('.basis')
  if(product.matched?.length&&varied)basis.textContent='Matches '+product.matched.join(', ').toLowerCase()
  else basis.remove()
  showProductImage(card.querySelector('.art'),product,i>0)
  card.querySelector('.details').onclick=()=>openListing(product)
 })
 for(const goal of unmet){
  if(!query.concerns.includes(goal))continue
  if(separable.includes(goal)&&(multiple||query.region)){
   const button=document.createElement('button')
   button.className='separate'
   button.textContent='Search '+goal.toLowerCase()+' separately'
   button.onclick=()=>submit({region:'',concerns:[goal]},button)
   $('missing').append(button)
  }else{
   const note=document.createElement('p')
   note.textContent='No products here specifically match “'+goal+'”.'
   $('missing').append(note)
  }
 }
 $('edit').onclick=()=>{
  $('area').focus({preventScroll:true})
  document.querySelector('.form').scrollIntoView({block:'start'})
 }
 results.scrollIntoView({block:'start'})
}
async function submit(query,source){
 if(working)return
 const needsJoint=!region&&selected.has('Joint discomfort')
 query??={region:needsJoint?joint:region,concerns:[...selected]}
 if(!query.region&&!query.concerns.length){
  $('notice').textContent='Choose a body area or at least one goal.'
  $('notice').focus()
  return
 }
 if(needsJoint&&!joint){
  $('jointNotice').textContent='Choose a joint to continue.'
  $('joint').focus({preventScroll:true})
  $('jointField').scrollIntoView({block:'center'})
  return
 }
 working=true
 const button=source||$('find')
 // A button that failed before still says Retry, so keep its first label.
 const label=source?source.dataset.label??=source.textContent:'Show matches'
 const notice=source&&results.contains(source)?$('resultNotice'):$('notice')
 notice.textContent=''
 let retry=false
 button.textContent=$('status').textContent='Finding matches…'
 panel.inert=results.inert=true
 try{
  const response=await fetch('/api/match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(query),signal:AbortSignal.timeout(15000)})
  if(!response.ok)throw Error()
  const data=await response.json()
  if(data.question||data.alert){
   notice.classList.toggle('urgent',!!data.alert)
   notice.textContent=data.alert||data.question
   return
  }
  showResults(data,query)
 }catch{
  retry=true
  notice.classList.remove('urgent')
  notice.textContent='Unable to reach the finder. Your selections are saved on this page.'
 }finally{
  working=false
  panel.inert=results.inert=false
  $('status').textContent=''
  button.textContent=retry?(source?'Retry '+query.concerns[0].toLowerCase():'Retry'):label
  if(notice.isConnected&&notice.textContent){
   notice.focus()
   notice.scrollIntoView({block:'nearest'})
  }else $('heading')?.focus({preventScroll:true})
 }
}
render()
// The goal list is created after the browser first looks for this fragment.
if(location.hash==='#choices')$('choices').scrollIntoView()
import('/body.js').then(({createMap})=>{
 model=createMap($('diagram'),regions,value=>choose(value,true),i=>model?.preview(i))
 model?.select(regions.indexOf(region))
}).catch(()=>$('diagram').hidden=true)
return {
 // Replaces the current choices, leaving them open to changes before matching.
 fill(selection){
  clearTimeout(reveal)
  joint=''
  $('notice').textContent=''
  setChoices(selection.region,new Set(selection.concerns))
 },
 showMatches:()=>submit()
}
})()

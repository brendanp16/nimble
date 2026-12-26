import {openListing,showProductImage,sellerLink} from './listing.js'
import {regions,icon} from './shared.mjs'
;(()=>{
const $=id=>document.getElementById(id)
const common=['Back discomfort','Joint discomfort','Mobility limitations','Muscle fatigue','Balance and stability','Limited hand mobility','Physical rehabilitation','Sleep tracking','Health monitoring','Activity tracking','Hearing accessibility','General wellness']
const groups=[
 ['Comfort and movement',[0,3,2,1]],
 ['Daily activities',[4,5,6,10]],
 ['Health and wellness',[7,8,9,11]]
]
const joints=['Shoulders','Elbows','Wrists','Knees','Ankles']
const gaps={
 Neck:'No neck products are listed yet. You can explore posture trackers for the upper back.',
 Hips:'No hip products are listed yet. You can explore walking aids and activity trackers.',
 Feet:'No foot products are listed yet. You can explore walking aids and activity trackers.'
}
let region='',ai=false,working=false,model
const savedRegions=new Map()
let selected=new Set()
let joint=''
document.querySelector('.form').innerHTML=`
 <div id="status" role="status" class="sr-only"></div>
 <div id="choices"></div>
 <div id="consent" hidden><label><input type="checkbox" id="ai"> Send selections to OpenAI for matching</label></div>
 <div id="notice" role="alert" tabindex="-1"></div>
 <div class="actions">
  <button class="primary" id="find">Show matches</button>
  <span id="count" role="status"></span>
  <div class="privacy">
   <button id="privacyToggle" aria-expanded="false" aria-controls="privacyInfo"><span id="mode" role="status"></span></button>
   <p id="privacyInfo" hidden></p>
  </div>
 </div>`
const panel=$('panel'),results=document.querySelector('.results')
function mode(){
 $('mode').textContent=ai?'Using OpenAI':'How your choices are used'
 $('privacyInfo').textContent=ai?'Your choices are sent to OpenAI for matching. Uncheck the OpenAI option to match them on this site instead.':'Matched on this site’s server, not sent to OpenAI. Reloading clears your choices.'
}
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
 Head:['Hearing accessibility','Sleep tracking'],Hands:['Limited grip','Holding objects','Writing','Eating'],Neck:['Posture feedback'],'Upper back':['Posture feedback','Upper back discomfort'],'Lower back':['Back discomfort','Sitting for long periods','Stability concerns'],Feet:['Walking difficulty','Activity tracking'],Hips:['Walking difficulty','Activity tracking']
}[region]||['Joint discomfort','Joint stiffness','Limited mobility','Stability concerns','General physical support'])
function chips(list,label='choiceTitle'){
 return `<div class="options" role="group" aria-labelledby="${label}">
  ${list.map(x=>`<button data-pick="${x}" aria-pressed="${selected.has(x)}"><span class="tick">${icon('Check')}</span>${x}</button>${!region&&x==='Joint discomfort'?`<label id="jointField" hidden>Which joint?
   <select id="joint"><option value="">Choose a joint</option>${joints.map(j=>`<option ${joint===j?'selected':''}>${j}</option>`).join('')}</select>
  </label>`:''}`).join('')}
 </div>`
}
function updateActions(){
 $('count').textContent=!region&&selected.size?selected.size+' selected':''
 if(!region)$('jointField').hidden=!selected.has('Joint discomfort')
 $('find').textContent=gaps[region]?'Browse all goals':'Show matches'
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
    <select id="area"><option value="">Any</option>${regions.map(r=>`<option ${region===r?'selected':''}>${r}</option>`).join('')}</select>
   </div>
   ${region?'<button id="clear">Clear</button>':''}
  </div>
  ${gaps[region]?`<p class="gap">${gaps[region]}</p>
   ${options().map(goal=>`<button class="separate" data-goal="${goal}">Search for ${goal.toLowerCase()}</button>`).join('')}`:
   region?`<h3 id="choiceTitle">Concerns (optional)</h3>${chips(options())}`:
   groups.map(([title,indices],i)=>`<h3 id="group${i}">${title}</h3>${chips(indices.map(index=>common[index]),'group'+i)}`).join('')}`
 $('area').onchange=e=>choose(e.target.value)
 if(region)$('clear').onclick=()=>choose('')
 if(!region)$('joint').onchange=e=>{joint=e.target.value;clearResults();clearQuestion()}
 updateActions()
 clearQuestion()
}
function clearQuestion(){
 if(!$('notice').classList.contains('urgent'))$('notice').textContent=''
}
let reveal
function choose(value,fromMap){
 savedRegions.set(region,selected)
 region=value
 selected=savedRegions.get(region)??new Set()
 model?.preview(-1)
 model?.select(regions.indexOf(region))
 render()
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
 const separate=e.target.closest('[data-goal]')
 if(separate)return submit({region:'',concerns:[separate.dataset.goal]},separate)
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
$('ai').onchange=e=>{ai=e.target.checked;mode();clearResults();clearQuestion()}
$('find').onclick=()=>gaps[region]?choose(''):submit()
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
  <p class="disclaimer">Product information, not medical advice. Confirm fit with a clinician and prices with the seller.</p>
  <div id="resultNotice" role="alert" tabindex="-1"></div>
  <div class="products">
   ${data.items.map(p=>`<article>
    <div class="art"></div>
    <h2>${p.name}</h2>
    <p>${p.category} by ${p.manufacturer}</p>
    <p class="basis"></p>
    <ul>${p.features.map(f=>'<li>'+f+'</li>').join('')}</ul>
    <div class="cost"><strong>${p.price}</strong>${p.priceNote?`<p>${p.priceNote}</p>`:''}</div>
    ${sellerLink(p)}
    <button class="details" aria-haspopup="dialog" aria-label="View details for ${p.name}">View details</button>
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
  if(common.includes(goal)&&goal!=='Joint discomfort'&&(multiple||query.region)){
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
  document.querySelector('.form').scrollIntoView({block:'nearest'})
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
  $('notice').textContent='Choose a joint to continue.'
  $('joint').focus()
  return
 }
 working=true
 const button=source||$('find'),old=button.innerHTML
 const notice=source&&results.contains(source)?$('resultNotice'):$('notice')
 notice.textContent=''
 let retry=false
 button.innerHTML=$('status').textContent='Finding matches…'
 panel.inert=results.inert=true
 try{
  const response=await fetch('/api/match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...query,ai})})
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
  button.innerHTML=retry?(source?'Retry '+query.concerns[0].toLowerCase():'Retry'):old
  if(notice.isConnected&&notice.textContent){
   notice.focus()
   notice.scrollIntoView({block:'nearest'})
  }else $('heading')?.focus({preventScroll:true})
 }
}
mode()
render()
// The goal list is created after the browser first looks for this fragment.
if(location.hash==='#choices')$('choices').scrollIntoView()
import('/body.js').then(({createMap})=>{
 model=createMap($('diagram'),regions,value=>choose(value,true),i=>model?.preview(i))
 model?.select(regions.indexOf(region))
}).catch(()=>$('diagram').hidden=true)
fetch('/api/match').then(r=>r.json()).then(d=>{$('consent').hidden=!d.enabled}).catch(()=>{})
})()

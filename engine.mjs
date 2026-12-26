import catalog from './catalog.json' with {type:'json'}
import {regions} from './public/shared.mjs'
const products=catalog.filter(p=>p.verified)
const emergency={alert:'This could be urgent. Call 911 in the US or your local emergency number now. In a suicidal crisis in the US, call or text 988. Do not wait for a product recommendation.'}
const clarify={question:'Try another body region or concern.'}
const rules={
 'lower back':/lumbar|low(er)? back|(?<!upper )back (pain|discomfort|hurts)/,
 sitting:/sit|desk/,knee:/knee|patella/,stability:/stabil|buckl|giving way/,balance:/balance/,
 walking:/walk|gait/,mobility:/mobility limitation|limited mobility/,joint:/joint discomfort/,
 ankle:/ankle/,wrist:/wrist/,elbow:/elbow/,arm:/\barms?\b/,shoulder:/shoulder/,calf:/calf|calves/,
 'muscle fatigue':/muscle fatigue/,sleep:/sleep|insomnia|rest at night/,heart:/heart|pulse/,
 activity:/activity|steps|workout|fitness/,health:/health|vitals/,recovery:/recovery/,wellness:/wellness/,
 grip:/grip|grasp|holding|hold /,hand:/\bhand|finger/,eating:/eating|utensil/,writing:/writ/,
 'upper back':/upper back/,neck:/\bneck\b/,hip:/\bhips?\b|sacroiliac/,foot:/\b(feet|foot|heels?)\b/,posture:/posture/,hearing:/\bhear(ing)?\b|deaf/,rehabilitation:/rehab/
}
const goals={
 'Back discomfort':['back discomfort'],'Joint discomfort':['joint'],'Mobility limitations':['mobility'],
 'Muscle fatigue':['muscle fatigue'],'Balance and stability':['balance','stability'],
 'Limited hand mobility':['hand'],'Physical rehabilitation':['rehabilitation'],
 'Sleep tracking':['sleep'],'Health monitoring':['health'],'Activity tracking':['activity'],
 'Hearing accessibility':['hearing'],'General wellness':['wellness'],'Limited grip':['grip'],
 'Holding objects':['holding'],'Writing':['writing'],'Eating':['eating'],'Posture feedback':['posture'],
 'Neck discomfort':['neck discomfort'],'Upper back discomfort':['upper back discomfort'],
 'Hip discomfort':['hip discomfort'],'Foot discomfort':['foot discomfort'],'Sitting for long periods':['sitting'],
 'Stability concerns':['stability'],'Walking difficulty':['walking'],'Joint stiffness':['stiffness'],
 'Limited mobility':['mobility'],'General physical support':[]
}
const covers=(p,goal)=>goals[goal].some(tag=>p.tags.includes(tag))

// Keep location separate from broad keywords like "joint" and "back".
function shortlist(region,concerns){
 const candidates=products.filter(p=>{
  if(!region)return concerns.some(goal=>covers(p,goal))
  if(!p.regions.includes(region))return false
  // Wearing a tracker on a wrist or finger doesn't make it a support.
  if(region==='Wrists')return p.tags.includes('wrist')
  if(region==='Hands')return p.tags.includes('hand')
  return true
 })
 return candidates.map(p=>({...p,matched:concerns.filter(goal=>covers(p,goal))}))
  .sort((a,b)=>b.matched.length-a.matched.length)
}
function selectionResults(items,concerns){
 const unmet=concerns.filter(goal=>!items.some(p=>p.matched.includes(goal)))
 return {items,unmet}
}
// Give each selected concern a place before filling the list with similar options.
function localPicks(candidates,concerns){
 const remaining=new Set(concerns)
 const picks=[]
 while(remaining.size&&picks.length<3){
  const next=candidates.find(p=>p.matched.some(goal=>remaining.has(goal)))
  if(!next)break
  picks.push(next)
  for(const goal of next.matched)remaining.delete(goal)
 }
 return [...picks,...candidates.filter(p=>!picks.includes(p))].slice(0,3)
}
export async function match(input,selection){
 if(typeof input!=='string'||!input.trim()||input.length>1400)return {question:'Select a body region or a common concern.'}
 const s=input.toLowerCase().replace(/[-\s]+/g,' ')
 if(/\bchest\b(?! of drawers)|\bbreath(e|ing)?\b|short of breath|can.?t breathe|faint|passed out|unconscious|\bstroke\b(?! recovery| rehab)|heart attack|sudden|slurr|face droop|severe pain|bleeding|suicid|kill myself|overdose|seizure|can.t move|cannot move|emergency|one.sided weakness|end my life|choking|can.?t feel|anaphyla|loss of vision/.test(s))return emergency
 // Support earlier clients that sent comma-separated finder labels.
 const labels=input.split(',').map(x=>x.trim())
 const region=selection?.region??(regions.includes(labels[0])?labels.shift():'')
 const concerns=selection?.concerns??labels
 const known=Array.isArray(concerns)&&concerns.length<=12&&concerns.every(x=>typeof x==='string'&&Object.hasOwn(goals,x))
 if(selection&&(!known||(region!==''&&!regions.includes(region))))return clarify
 const structured=known&&(region||concerns.length)
 if(structured&&!region&&concerns.includes('Joint discomfort'))return {question:'Choose a joint to continue.'}
 const candidates=structured?shortlist(region,concerns):products
 if(!candidates.length)return {question:region?'There are no products listed for this region. Choose another region or search by concern.':clarify.question}
 if(structured)return selectionResults(localPicks(candidates,concerns),concerns)
 const tags=Object.keys(rules).filter(t=>rules[t].test(s))
 if(/\bhead\b/.test(s)&&!tags.some(t=>['hearing','activity','sleep','posture','walking'].includes(t)))return {question:'No direct matches. Select a related concern or try a different region.'}
 if(s==='joint discomfort')return {question:'Choose a joint on the body map.'}
 if(!tags.length)return clarify
 const focus=tags.filter(t=>['lower back','upper back','knee','ankle','wrist','elbow','shoulder','hand','grip','hearing','calf','neck','hip','foot'].includes(t))
 const items=products.map(p=>{
  const hits=p.tags.filter(t=>tags.includes(t))
  const score=hits.length+hits.filter(t=>focus.includes(t)).length*5
  return {...p,score,reason:'For your '+hits.join(' and ')+' needs, consider '+p.features.join(' and ').toLowerCase()+'.'}
 }).filter(p=>focus.length?p.score>=6:p.score>0).sort((a,b)=>b.score-a.score).slice(0,3)
 return items.length?{items}:clarify
}
export async function handle(req){
 const headers={'Cache-Control':'no-store'}
 try{
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))throw Error()
 const body=await req.text()
 if(body.length>12000)throw Error()
 const {input,region='',concerns}=JSON.parse(body)
 if(concerns!==undefined){
  if(typeof region!=='string'||!Array.isArray(concerns)||concerns.some(x=>typeof x!=='string'))throw Error()
  const text=[region,...concerns].filter(Boolean).join(', ')
  return Response.json(await match(text,{region,concerns}),{headers})
 }
 return Response.json(await match(input),{headers})
 }catch{return Response.json({question:'Please check your input.'},{status:400,headers})}
}

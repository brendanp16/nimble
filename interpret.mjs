import {goals} from './engine.mjs'
import {emergency,isUrgent} from './safety.mjs'
import {common,regions} from './public/shared.mjs'

// Turns a sentence into the choices the finder already offers. It never picks products.
//
// interpret(text) resolves to one of:
//  {alert}                  possible emergency; nothing else is returned
//  {question}               nothing usable was understood
//  {selections,question?}   [{region,concerns,heard}], most relevant first;
//                           `heard` quotes the words behind each selection
export const maxLength=600
const clarify={question:'Try naming a body area or an activity, such as “my knee hurts on stairs” or “I have trouble holding a cup”.'}

// Hides words from the rules without moving the text around them.
const blank=(s,pattern)=>s.replace(pattern,m=>' '.repeat(m.length))
const idioms=/\bon the other hand\b|\b(first|second) hand\b|\bhand me\b|\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten) (feet|foot)\b|\bon foot\b|\bheads up\b|\beat(ing)? (healthy|healthier|well|right|better)\b/g

// Earlier rules claim their words first, so "shoulder blades" isn't also "shoulder".
const places=[
 ['Upper back',/\b(upper|mid|middle) back\b|\bshoulder blades?\b/g],
 ['Lower back',/\blow(er)? back\b|\blumbar\b|\bbackaches?\b|\b(my|his|her|their|your|the|bad|sore|stiff) back\b(?! (to|in|up|from|and forth|at|then|home|on|of|yard|seat|pack)\b)|\bback (?=(pain|aches?|hurts?|problems?|issues?|trouble|support|brace|spasms?|injury)\b)/g],
 ['Neck',/\bneck\b/g],
 ['Shoulders',/\bshoulders?\b|\brotator cuff\b/g],
 ['Elbows',/\belbows?\b/g],
 ['Wrists',/\bwrists?\b|\bcarpal tunnel\b/g],
 ['Hands',/\b(hands?|fingers?|thumbs?|knuckles?)\b/g],
 ['Arms',/\b(fore)?arms?\b|\bbiceps?\b|\btriceps?\b/g],
 ['Hips',/\bhips?\b|\bsacroiliac\b/g],
 ['Knees',/\bknees?\b|\bkneecaps?\b|\bpatella\w*/g],
 ['Ankles',/\bankles?\b/g],
 ['Feet',/\b(foot|feet|heels?|toes?)\b|\bplantar fasciitis\b/g],
 ['Head',/\b(head|ears?|headaches?|migraines?)\b/g]
]
// "not my wrist", "I don't have any wrist pain", "my wrist is fine"
const ruledOutBefore=/\b(no|not|never|except|isn't|aren't|wasn't|(do|does|did)n't have|nothing wrong with|instead of|rather than)( (any|an?|in|my|the|her|his|their|for|with|about|pain|discomfort|issues?|problems?|trouble|left|right))* $/
const ruledOutAfter=/^( pain)? (is|are|feels?) (\w+ )?(fine|ok|okay)\b(?! (until|except|unless|when))|^ (is|are|do|does)(n't| not) (hurt|the problem|the issue|a problem|sore|bother)/
const alsoRuledOut=/^( pain)? (or|nor)( my| the| her| his| their)? $/
// "something to wear on my wrist" says where a device goes, not where help is needed.
const worn=/\b(wear|worn|goes|something|band|watch|tracker)\b[^.,;!?]* (on|around) (my|the|her|his|their) $/

function findPlaces(s){
 const mentions=[]
 let left=s
 for(const [region,pattern] of places){
  for(const m of left.matchAll(pattern))mentions.push({region,at:m.index,end:m.index+m[0].trimEnd().length})
  left=blank(left,pattern)
 }
 mentions.sort((a,b)=>a.at-b.at)
 const found=new Map()
 let previous
 for(const m of mentions){
  const before=s.slice(0,m.at)
  m.out=ruledOutBefore.test(before)||ruledOutAfter.test(s.slice(m.end))||!!previous?.out&&alsoRuledOut.test(s.slice(previous.end,m.at))
  previous=m
  if(!m.out&&!worn.test(before)&&!found.has(m.region))found.set(m.region,[m.at,m.end])
 }
 return found
}

const hard="(?:can't|cannot|can not|couldn't|trouble|hard|harder|difficult\\w*|struggl\\w*|unable|barely|problems?|issues?)"
const track='(?:track|count|monitor|measure|log|record)(?:s|ing|er)?'
const near='[^.,;!?]{0,30}'
const signs={
 pain:/\b(pain\w*|hurt\w*|ach(e|es|ed|ing|y)|sore\w*|killing|throb\w*|burning|stiff\w*|discomfort|tender|swollen|swelling|arthrit\w*|sprain\w*|strain\w*|bother\w*|acting up|cramp\w*|injur\w*|tight\w*|backaches?|carpal tunnel|plantar fasciitis)\b/,
 stiff:/\bstiff\w*/,
 joints:/\b(joints?|arthrit\w*)\b/,
 stability:/\b(balance|unsteady|wobbl\w*|stumbl\w*|tripping|buckl\w*|unstable|instability|stability|sprain\w*)\b|\bgiv(es?|ing) (way|out)\b|\broll(s|ed|ing)? (my|his|her|their|an) ankle|\bkeeps? rolling\b|\bfall(s|ing)? (over|down)\b|\b(almost|nearly) (fell|fall)\b|\b(afraid|scared|fear) of falling\b/,
 walking:/\b(walk(s|ing)?|stairs|steps? (up|down)|limp(s|ing)?|gait)\b/,
 mobility:/\bmobility\b|\bget(s|ting)? around\b/,
 sitting:/\bsit(s|ting)?\b|\bdesk\b/,
 posture:/\bpostur\w*|\bslouch\w*|\bhunch\w*/,
 grip:/\bgrip\w*|\bgrasp\w*|\bopen(ing)? (a |the |up )?(jars?|bottles?|lids?|cans?|doors?|containers?|packages?)\b|\b(keeps?|always) dropping\b|\bdrop(s|ping)? (things|stuff|everything|objects|cups?|my (fork|spoon|cup|phone|pen|keys))\b|\b(weak|shaky|shaking|trembling) hands?\b|\bhands? (\w+ ){0,2}(weak|shak\w*|trembl\w*)|\btremors?\b/,
 holding:RegExp(`\\b(${hard}|hurts)\\b${near}\\bhold(ing)?\\b`),
 eating:/\beat(s|ing)?\b|\b(utensils?|forks?|spoons?|cutlery)\b/,
 writing:/\bwrit(e|es|ing)\b|\bhandwriting\b|\b(pens?|pencils?)\b/
}
// Goals that don't depend on a body area. A `loose` pattern counts only when nothing
// else was understood: "my shoulder hurts when I sleep" isn't about tracking sleep.
const general=[
 ['Sleep tracking',RegExp(`\\b(${hard}|not|don't|better|improve|${track})\\b${near}\\b(a?sleep\\w*)|\\b(bad|poor) sleep\\w*|\\binsomnia\\b|\\btoss(ing)? and turn(ing)?\\b|\\b(wake|wakes|waking) up (tired|exhausted)\\b|\\b(awake|up) (all|at) night\\b|\\bsleep (track\\w*|quality|data|badly|poorly)\\b`),/\bsleep\w*/],
 ['Activity tracking',RegExp(`\\b${track}\\b${near}\\b(steps|workouts?|activity|exercise|runs?|running|calories|walks?)\\b|\\bstep count\\w*|\\b(fitness|activity) track\\w*|\\bpedometer\\b`),/\b(steps|workouts?|fitness|activity|exercis\w*)\b/],
 ['Health monitoring',RegExp(`\\bheart rate\\b|\\bpulse\\b|\\bvitals\\b|\\bhealth (data|track\\w*|monitor\\w*)|\\b${track}\\b${near}\\bhealth\\b`)],
 ['General wellness',/\bwellness\b|\b(overall|general) health\b|\b(stay|get|be) health(y|ier)\b|\balways (tired|exhausted)\b|\b(no|low) energy\b/],
 ['Hearing accessibility',/\bhear(s|ing)?\b|\bdeaf\w*|\btv\b.{0,20}\bloud/],
 ['Muscle fatigue',/\bmuscles?\b (\w+ ){0,2}(fatigue\w*|tired|ache\w*|aching|sore\w*|cramp\w*)|\bsore muscles?\b|\b(legs?|calf|calves|arms?) (\w+ ){0,2}(tired|ache\w*|aching|sore|heavy|cramp\w*)|\b(calf|calves)\b/],
 ['Physical rehabilitation',/\brehab\w*|\bphysical therapy\b|\bphysio\w*|\bafter (\w+ ){0,2}surgery\b|\bstroke\b/]
]
const trackers=['Sleep tracking','Activity tracking','Health monitoring','General wellness']
const noTrouble=/\b((do|does|did)n't have|no|never had|without)( (any|an?|real))* (trouble|problems?|issues?|difficulty)( (with|in))?( (my|her|his|their))? \w+/g
const pain={
 Neck:'Neck discomfort','Upper back':'Upper back discomfort','Lower back':'Back discomfort',Hips:'Hip discomfort',Feet:'Foot discomfort',
 Shoulders:'Joint discomfort',Arms:'Joint discomfort',Elbows:'Joint discomfort',Wrists:'Joint discomfort',Hands:'Joint discomfort',Knees:'Joint discomfort',Ankles:'Joint discomfort'
}
const steady=['Lower back','Hips','Knees','Ankles','Shoulders','Elbows','Wrists']

export function readRules(text){
 const s=blank(text.toLowerCase().replaceAll('’',"'").replaceAll('-',' '),idioms)
 // "No trouble sleeping" rules out the activity but shouldn't hide a body area.
 const needs=blank(s,noTrouble)
 const at=Object.fromEntries(Object.entries(signs).map(([key,pattern])=>[key,span(needs.match(pattern))]))
 const picks=[]
 const pick=region=>{
  let found=picks.find(p=>p.region===region)
  if(!found)picks.push(found={region,concerns:[],spans:[]})
  return found
 }
 const add=(p,goal,where)=>{
  if(!p.concerns.includes(goal))p.concerns.push(goal)
  if(where)p.spans.push(where)
 }
 const spots=findPlaces(s)
 const head=spots.get('Head')
 spots.delete('Head')
 for(const [region,where] of spots){
  const p=pick(region)
  p.spans.push(where)
  // Prefer the words said about this area over those said about another.
  const stiff=region==='Knees'&&nearby(s,where,signs.stiff)
  const hurts=nearby(s,where,signs.pain)||at.pain
  if(stiff)add(p,'Joint stiffness',stiff)
  if(hurts&&(!stiff||hurts[0]!==stiff[0]))add(p,pain[region],hurts)
  if(at.stability&&steady.includes(region))add(p,'Stability concerns',at.stability)
  if(at.walking&&['Knees','Hips','Feet'].includes(region))add(p,'Walking difficulty',at.walking)
  if(at.sitting&&/back/.test(region))add(p,'Sitting for long periods',at.sitting)
  if(at.posture&&['Neck','Upper back'].includes(region))add(p,'Posture feedback',at.posture)
 }
 // These activities point to an area even when it isn't named.
 for(const [key,goal] of [['grip','Limited grip'],['holding','Holding objects'],['eating','Eating'],['writing','Writing']])if(at[key])add(pick('Hands'),goal,at[key])
 if(at.posture&&!spots.has('Neck')&&!spots.has('Upper back'))add(pick('Upper back'),'Posture feedback',at.posture)
 if(!spots.size&&at.joints&&picks.length)add(picks[0],pain[picks[0].region],at.joints)

 const broad=[]
 for(const [goal,pattern] of general){
  const where=span(needs.match(pattern))
  if(where)broad.push([goal,where])
 }
 if(!picks.length){
  if(at.joints)broad.push(['Joint discomfort',at.joints])
  if(at.stability)broad.push(['Balance and stability',at.stability])
  if(at.mobility||at.walking&&RegExp(`\\b${hard}\\b`).test(needs))broad.push(['Mobility limitations',at.mobility||at.walking])
  if(!broad.length)for(const [goal,,loose] of general){
   const where=loose&&span(needs.match(loose))
   if(where)broad.push([goal,where])
  }
  if(!broad.length&&at.sitting)add(pick('Lower back'),'Sitting for long periods',at.sitting)
 }
 // A wrist or finger named only alongside tracking is where the tracker goes.
 if(picks.length===1&&['Wrists','Hands'].includes(picks[0].region)&&!picks[0].concerns.length&&broad.some(([goal])=>trackers.includes(goal)))picks.pop()
 if(broad.length){
  const target=picks[0]||pick('')
  for(const [goal,where] of broad)add(target,goal,where)
 }
 if(head&&picks[0]?.region===''&&picks[0].concerns.every(goal=>['Hearing accessibility','Sleep tracking'].includes(goal))){
  picks[0].region='Head'
  picks[0].spans.push(head)
 }
 if(!picks.length)return {selections:[],question:head?'There are no products listed for head pain. Try another body area or concern.':at.pain?'Which body area is it?':undefined}
 return {selections:picks.map(({region,concerns,spans})=>({region,concerns,heard:quotes(text,spans)}))}
}
// Looks for a sign in the same clause as a body area.
function nearby(s,[start,end],pattern){
 const breaks=/[.,;!?]|\b(and|but|so|then|also|plus)\b/g
 let from=0,to=s.length
 for(const m of s.matchAll(breaks)){
  if(m.index<start)from=m.index+m[0].length
  else if(m.index>=end){to=m.index;break}
 }
 const m=s.slice(from,to).match(pattern)
 return m&&[from+m.index,from+m.index+m[0].length]
}
const span=m=>m&&[m.index,m.index+m[0].length]
// Merges overlapping spans and quotes the original words, in the order they were said.
function quotes(text,spans){
 const merged=[]
 for(const [start,end] of spans.toSorted((a,b)=>a[0]-b[0])){
  const last=merged.at(-1)
  if(last&&start<=last[1]+1)last[1]=Math.max(last[1],end)
  else merged.push([start,end])
 }
 return merged.map(([start,end])=>text.slice(start,end).trim())
}

// Everything reaching the finder passes through here, including a translator's reply.
function clean(result){
 const selections=[]
 for(const item of Array.isArray(result?.selections)?result.selections.slice(0,4):[]){
  const region=regions.includes(item?.region)?item.region:''
  const concerns=[...new Set(Array.isArray(item?.concerns)?item.concerns:[])]
   .filter(goal=>typeof goal==='string'&&Object.hasOwn(goals,goal)&&(region||common.includes(goal)))
  if(!region&&!concerns.length)continue
  const heard=(Array.isArray(item.heard)?item.heard:[]).filter(x=>typeof x==='string').slice(0,6).map(x=>x.slice(0,120))
  selections.push({region,concerns,heard})
 }
 return selections
}

// `translate(text,{regions,goals,signal})` is optional and is asked only when the
// rules find nothing. It returns {selections} in the shape described above.
export async function interpret(input,{translate,timeout=5000}={}){
 if(typeof input!=='string'||!input.trim())return {question:'Say or type what you need help with.'}
 const text=input.trim().replace(/\s+/g,' ')
 if(text.length>maxLength)return {question:'That’s a little long. Try one or two sentences.'}
 if(isUrgent(text))return emergency
 const rules=readRules(text)
 let selections=clean(rules)
 if(!selections.length&&translate){
  try{
   const signal=AbortSignal.timeout(timeout)
   const late=new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))
   selections=clean(await Promise.race([translate(text,{regions,goals:Object.keys(goals),signal}),late]))
  }catch{} // The rules' question below still helps when the translator is down.
 }
 if(!selections.length)return rules.question?{question:rules.question}:clarify
 const needsJoint=!selections[0].region&&selections[0].concerns.includes('Joint discomfort')
 return needsJoint?{selections,question:'Which joint is it?'}:{selections}
}

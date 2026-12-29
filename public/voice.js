import {finder} from './finder.js'
import {createListener,speechSupported} from './speech.js'

// Speech or typing -> /api/interpret -> the finder's own choices.
const $=id=>document.getElementById(id)
const form=$('voice'),say=$('say'),mic=$('mic'),status=$('voiceStatus'),next=$('voiceNext')
let latest=0

function report(message,kind=''){
 status.className=kind
 status.textContent=message
 next.replaceChildren()
}
function offer(label,action){
 const button=document.createElement('button')
 button.type='button'
 button.textContent=label
 button.onclick=action
 next.append(button)
 return button
}
const list=words=>words.join(', ').toLowerCase()
const describe=({region,concerns})=>region?region+(concerns.length?': '+list(concerns):''):list(concerns)

function fill(selections,question){
 const [first,...others]=selections
 finder.fill(first)
 const heard=first.heard.map(x=>'“'+x+'”').join(', ')
 report('Filled in '+describe(first)+'.'+(heard?' Heard '+heard+'.':'')+(question?' '+question:''))
 const matches=offer(question?'Choose a joint':'Show matches',()=>finder.showMatches())
 for(const other of others)offer('Switch to '+describe(other).toLowerCase(),()=>{
  fill([other,...selections.filter(s=>s!==other)]).focus()
 })
 return matches
}

// Speaking is hands-free, so it goes on to the matches. Typing leaves the choices open to changes.
async function interpret(spoken){
 const text=say.value.trim()
 const turn=++latest
 if(!text){
  report(speechSupported?'Say or type what you need help with.':'Type what you need help with.','problem')
  say.focus()
  return
 }
 report('Working it out…')
 try{
  const response=await fetch('/api/interpret',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text}),signal:AbortSignal.timeout(15000)})
  if(!response.ok)throw Error()
  const data=await response.json()
  if(turn!==latest)return
  if(data.selections){
   fill(data.selections,data.question)
   if(spoken)finder.showMatches()
  }
  else{
   report(data.alert||data.question,data.alert?'urgent':'problem')
   if(data.alert)status.focus()
  }
 }catch{
  if(turn===latest)report('Unable to reach the finder. Your words are still here, so you can try again.','problem')
 }
}
form.onsubmit=e=>{
 e.preventDefault()
 listener?.cancel()
 listening(false)
 interpret()
}

function listening(on){
 mic.setAttribute('aria-pressed',on)
}
const listener=!speechSupported?undefined:createListener({
 onText:text=>{say.value=text.slice(0,say.maxLength)},
 onEnd(text){
  listening(false)
  say.value=text.slice(0,say.maxLength)
  interpret(true)
 },
 onProblem(message){
  listening(false)
  report(message,'problem')
 }
})
if(listener){
 mic.hidden=false
 const active=()=>mic.getAttribute('aria-pressed')==='true'
 const cancel=()=>{
  if(!active())return
  listener.cancel()
  listening(false)
  report('')
 }
 mic.onclick=()=>{
  if(active())return listener.stop()
  latest++
  say.value=''
  listening(true)
  report('Listening… Pause when you’re done.')
  listener.start()
 }
 // Typing takes over from speaking.
 say.oninput=cancel
 form.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
}else form.querySelector('label').textContent='Type it, or choose a body area or goal.'

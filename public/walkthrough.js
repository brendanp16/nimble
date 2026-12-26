import './site-nav.js'

const demo=document.querySelector('[data-demo]')
const scene=demo.querySelector('#demo-scene')
const frame=demo.querySelector('.demo-frame')
const controls=[...demo.querySelectorAll('[data-demo-step]')]
const shots=[...scene.querySelectorAll('[data-shot]')]
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const last=shots.length-1
const stepDuration=5500
let step=0
let playing=!reduced.matches
let visible=false
let timer

// Lives outside the aria-hidden, inert scene so it stays reachable.
const playback=document.createElement('button')
playback.type='button'
playback.className='demo-playback'
frame.append(playback)
const label=()=>playback.textContent=playing?'Pause walkthrough':'Play walkthrough'

function show(next){
 step=next
 for(const [i,shot] of shots.entries()){
  shot.hidden=i!==step
  if(i===step)controls[i].setAttribute('aria-current','step')
  else controls[i].removeAttribute('aria-current')
 }
}

function schedule(){
 clearTimeout(timer)
 label()
 if(playing&&visible&&!document.hidden){
  timer=setTimeout(()=>{
   show(step+1)
   playing=step<last
   schedule()
  },stepDuration)
 }
}

for(const [i,button] of controls.entries()){
 button.hidden=false
 button.onclick=()=>{
  playing=false
  show(i)
  schedule()
  frame.scrollIntoView({block:'nearest',behavior:reduced.matches?'auto':'smooth'})
 }
}

playback.onclick=()=>{
 playing=!playing
 // Replay from the beginning once the walkthrough has finished.
 if(playing&&step===last)show(0)
 schedule()
}

demo.querySelector('.demo-steps').addEventListener('focusin',()=>{
 if(!playing)return
 playing=false
 schedule()
})
document.addEventListener('visibilitychange',schedule)
reduced.addEventListener('change',()=>{
 if(reduced.matches)playing=false
 schedule()
})
new IntersectionObserver(([entry])=>{
 visible=entry.intersectionRatio>=.35
 if(visible)scene.classList.add('demo-animate')
 schedule()
},{threshold:.35}).observe(frame)
demo.dataset.ready=''

import('./body.js').then(({createMap})=>{
 const map=scene.querySelector('[data-demo-map]')
 createMap(map,[],()=>{},()=>{},{labels:false}).select(10)
}).catch(()=>scene.querySelector('[data-demo-map]').hidden=true)

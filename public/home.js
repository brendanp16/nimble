import {openListing} from './listing.js'
import './finder.js'
import './site-nav.js'

function setupShowcase(home){
 const strip=home.querySelector('.product-strip')
 const tiles=[...strip.children]
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const pause=home.querySelector('.pause-strip')
 let paused=false
 let keyboardFocus=false
 let visible=true
 let dialogOpen=false
 let drag=null
 let moved=false

 // Each product travels exactly one circuit. Its reset happens outside the
 // viewport, keeping one keyboard target and one accessible name per product.
 const step=6000
 const duration=tiles.length*step
 strip.classList.add('looping')
 const motions=tiles.map((tile,i)=>{
  const motion=tile.animate([
   {transform:'translateX(-100%)'},
   {transform:'translateX('+((tiles.length-1)*100)+'%)'}
  ],{duration,iterations:Infinity,easing:'linear'})
  motion.currentTime=(i+.6)*step
  return motion
 })
 function sync(){
  pause.hidden=reduced.matches
  const freeze=paused||reduced.matches||keyboardFocus||(drag&&moved)||document.hidden||!visible||dialogOpen
  for(const motion of motions)freeze?motion.pause():motion.play()
 }
 pause.onclick=()=>{
  paused=!paused
  pause.setAttribute('aria-label',paused?'Resume scrolling':'Pause scrolling')
  pause.querySelector('path').setAttribute('d',paused?'M6 4l13 8-13 8Z':'M8 5v14M16 5v14')
  sync()
 }
 function shift(distance){
  const offset=distance/tiles[0].getBoundingClientRect().width*step
  for(const motion of motions)motion.currentTime=((motion.currentTime+offset)%duration+duration)%duration
 }
 strip.addEventListener('focusin',e=>{
  if(!e.target.matches(':focus-visible'))return
  keyboardFocus=true
  sync()
  const box=e.target.getBoundingClientRect()
  const view=strip.getBoundingClientRect()
  if(box.left<view.left+12||box.right>view.right-12)shift(view.left+(view.width-box.width)/2-box.left)
 })
 strip.addEventListener('focusout',e=>{
  if(strip.contains(e.relatedTarget))return
  keyboardFocus=false
  sync()
 })
 strip.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  keyboardFocus=false
  moved=false
  drag={id:e.pointerId,start:e.clientX,x:e.clientX}
 }
 strip.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id||!e.buttons)return
  if(!moved&&Math.abs(e.clientX-drag.start)<7)return
  if(!moved){
   moved=true
   strip.setPointerCapture(e.pointerId)
   sync()
  }
  shift(e.clientX-drag.x)
  drag.x=e.clientX
 }
 strip.onpointerup=strip.onpointercancel=strip.onlostpointercapture=e=>{
  if(e.pointerId!==drag?.id)return
  if(e.type==='lostpointercapture'&&e.target!==strip)return
  drag=null
  sync()
 }
 for(const tile of tiles){
  const button=tile.querySelector('button')
  const product=JSON.parse(button.dataset.product)
  const img=button.querySelector('img')
  img.ondragstart=()=>false
  img.onerror=()=>{img.parentElement.textContent='Product image unavailable'}
  if(img.complete&&!img.naturalWidth)img.onerror()
  button.onclick=e=>{
   if(moved&&e.detail)return
   openListing(product)
  }
 }
 const dialogs=new MutationObserver(()=>{
  dialogOpen=!!document.querySelector('dialog[open]')
  sync()
 })
 for(const dialog of document.querySelectorAll('dialog'))dialogs.observe(dialog,{attributeFilter:['open']})
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(strip)
 document.addEventListener('visibilitychange',sync)
 reduced.addEventListener('change',sync)
 sync()
}

async function setupCover(cover){
 const figure=cover.querySelector('.cover-figure')
 const {createMap}=await import('./body.js')
 const map=createMap(figure,[],()=>{},()=>{},{labels:false,zoom:[1.29,2.15],turn:-.68,follow:cover})
 figure.addEventListener('live',()=>{
  // Try on a headband and shoulder supports, then settle on the elbows.
  // The sequence ends within five seconds, so it needs no pause control.
  const order=matchMedia('(prefers-reduced-motion: reduce)').matches?[6]:[0,2,6]
  order.forEach((area,i)=>setTimeout(()=>map.select(area),i*1400+(order.length>1?500:0)))
 })
}

setupShowcase(document.querySelector('.welcome'))
setupCover(document.querySelector('.cover')).catch(()=>{})

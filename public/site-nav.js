const nav=document.querySelector('.welcome nav')
const menu=nav.querySelector('.menu-toggle')
const expanded=()=>menu.getAttribute('aria-expanded')==='true'
const setMenu=open=>menu.setAttribute('aria-expanded',String(open))

nav.dataset.enhanced=''
menu.onclick=()=>setMenu(!expanded())
nav.addEventListener('click',e=>{
 if(e.target.closest('a'))setMenu(false)
})
for(const event of ['click','focusin']){
 document.addEventListener(event,e=>{
  if(!nav.contains(e.target))setMenu(false)
 })
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&expanded()){
  setMenu(false)
  menu.focus()
 }
})
window.addEventListener('pageshow',()=>setMenu(false))

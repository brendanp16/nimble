import {escape,icon} from './shared.mjs'
export function showProductImage(container,product,lazy){
 if(!product.image){
  container.textContent='Product image unavailable'
  return
 }
 const image=new Image(product.imageWidth,product.imageHeight)
 if(lazy)image.loading='lazy'
 image.alt=product.imageAlt||product.name
 image.onerror=()=>{container.textContent='Product image unavailable'}
 container.append(image)
 image.src=product.image
}
const listing=document.createElement('dialog')
listing.className='listing'
listing.setAttribute('aria-labelledby','productName')
document.body.append(listing)
listing.onclick=e=>{if(e.target===listing)listing.close()}
// While details are open they have their own history entry, so a phone's Back
// button or swipe closes them and leaves the results in place.
let leaving=false
const mark=()=>{
 if(history.state?.listing)return
 // Going back would otherwise jump to the #finder heading.
 history.scrollRestoration='manual'
 history.pushState({...history.state,listing:true},'')
}
if(history.state?.listing)history.replaceState({...history.state,listing:false},'')
listing.onclose=()=>{
 if(listing.open)return
 listing.replaceChildren()
 if(history.state?.listing&&!leaving){
  leaving=true
  history.back()
 }
}
addEventListener('popstate',()=>{
 setTimeout(()=>{if(!history.state?.listing)history.scrollRestoration='auto'},100)
 if(leaving){
  leaving=false
  // Another product was opened before the browser finished going back.
  if(listing.open)mark()
 }else if(listing.open)listing.close()
})
export function sellerLink(p){
 // Escaping alone would still allow a javascript: link.
 const href=/^https:\/\//i.test(p.url)?`href="${escape(p.url)}"`:''
 return `<a ${href} target="_blank" rel="noopener noreferrer">View at ${escape(p.seller)}<span class="sr-only"> – ${escape(p.name)} (opens in a new tab)</span> ${icon('ArrowUpRight')}</a>`
}
export function openListing(p){
 listing.innerHTML=`<div class="listing-sheet">
  <div class="listing-header">
   <div>
    <h2 id="productName">${escape(p.name)}</h2>
    <div class="maker">${escape(p.category)} by ${escape(p.manufacturer)}</div>
   </div>
   <button aria-label="Close product details" autofocus>
    <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg>
   </button>
  </div>
  <div class="listing-body" tabindex="0" role="region" aria-label="Product information">
   <div class="art"></div>
   <div>
    <p>${escape(p.description)}</p>
    <dl>${Object.entries(p.specifications).map(([label,value])=>
     `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('')}
    </dl>
    <div class="fit">${escape(p.fitting)}</div>
    <div class="checked">Price checked ${new Date(p.priceChecked).toLocaleDateString('en-US',{dateStyle:'long',timeZone:'UTC'})}.</div>
   </div>
  </div>
  <div class="listing-footer">
   <div class="cost"><strong>${escape(p.price)}</strong>${p.priceNote?`<p>${escape(p.priceNote)}</p>`:''}</div>
   ${sellerLink(p)}
  </div>
 </div>`
 showProductImage(listing.querySelector('.art'),p)
 listing.querySelector('button').onclick=()=>listing.close()
 listing.showModal()
 mark()
 return listing
}

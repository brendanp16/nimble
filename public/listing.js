import {icon} from './shared.mjs'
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
listing.onclose=()=>{if(!listing.open)listing.replaceChildren()}
export function sellerLink(p){
 return `<a href="${p.url}" target="_blank" rel="noopener noreferrer">View at ${p.seller}<span class="sr-only"> – ${p.name} (opens in a new tab)</span> ${icon('ArrowUpRight')}</a>`
}
export function openListing(p){
 listing.innerHTML=`<div class="listing-sheet">
  <div class="listing-header">
   <div>
    <h2 id="productName">${p.name}</h2>
    <div class="maker">${p.category} by ${p.manufacturer}</div>
   </div>
   <button aria-label="Close product details" autofocus>
    <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg>
   </button>
  </div>
  <div class="listing-body" tabindex="0" role="region" aria-label="Product information">
   <div class="art"></div>
   <div>
    <p>${p.description}</p>
    <dl>${Object.entries(p.specifications).map(([label,value])=>
     `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}
    </dl>
    <div class="fit">${p.fitting}</div>
    <div class="checked">Price checked ${new Date(p.priceChecked).toLocaleDateString('en-US',{dateStyle:'long',timeZone:'UTC'})}. Product information, not medical advice.</div>
   </div>
  </div>
  <div class="listing-footer">
   <div class="cost"><strong>${p.price}</strong>${p.priceNote?`<p>${p.priceNote}</p>`:''}</div>
   ${sellerLink(p)}
  </div>
 </div>`
 showProductImage(listing.querySelector('.art'),p)
 listing.querySelector('button').onclick=()=>listing.close()
 listing.showModal()
 return listing
}

import catalog from './catalog.json' with {type:'json'}
import {renderHeader} from './site-pages.mjs'
import {escape} from './public/shared.mjs'

// Interleave different types of wearables in the opening view.
const featured=[7,11,3,12,17,19,6,13,8,16,21,14]

// Only what the product dialog shows is sent to the page.
const listed=['id','name','manufacturer','category','description','specifications','price','priceNote','priceChecked','fitting','url','seller','image','imageAlt','imageWidth','imageHeight']

export function renderHome(template){
 const cards=featured.map(id=>catalog.find(p=>p.id===id&&p.verified&&p.image)).filter(Boolean)
  .map(p=>`<li>
   <button type="button" class="featured-product" aria-haspopup="dialog" data-product="${escape(JSON.stringify(Object.fromEntries(listed.map(key=>[key,p[key]]))))}">
    <span class="featured-photo"><img src="${escape(p.image)}" alt="" width="${p.imageWidth}" height="${p.imageHeight}" decoding="async"></span>
    <span class="featured-copy"><span>${escape(p.name)}</span><small>${escape(p.category)}</small></span>
   </button>
  </li>`).join('')
 return template.replace('<!-- site-header -->',()=>renderHeader('/'))
  .replace('<!-- featured-products -->',()=>cards)
}

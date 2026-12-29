import catalog from './catalog.json' with {type:'json'}
import {escape,icon} from './public/shared.mjs'

export const pageTitles={
 '/how-it-works':'How it works',
 '/about':'About nimble',
 '/privacy':'Privacy'
}

export function renderHeader(path){
 const home=path==='/'?'':'/'
 return `<header id="top">
  <nav aria-label="Main">
   <a class="logo" href="${home||'#top'}" aria-label="nimble home"><img alt="" src="/nimble.svg" width="17" height="17">nimble</a>
   <button class="menu-toggle" aria-expanded="false" aria-controls="home-links">
    <span class="sr-only">Menu</span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h18M3 16h18"/></svg>
   </button>
   <div id="home-links">
    <a href="${home}#wearables">Wearables</a>
    ${Object.entries(pageTitles).map(([href,title])=>
     `<a href="${href}"${href===path?' aria-current="page"':''}>${title}</a>`).join('')}
   </div>
   ${home?`<a class="start" href="/#finder">Open finder</a>`:''}
  </nav>
 </header>`
}

const steps=[
 ['Start with a need','Say or type what you need, or pick a body area or a goal. This example uses knees and stability.'],
 ['Compare the matches','See up to three products with their features and listed prices.'],
 ['Check the details','Confirm current sizing, availability and price with the seller.'],
]

function walkthrough(){
 const products=[3,4,5].map(id=>catalog.find(product=>product.id===id))
 const example=products[0]
 const productImage=product=>`<img src="${escape(product.image)}" alt="" width="${product.imageWidth}" height="${product.imageHeight}" loading="lazy" decoding="async">`
 return `<main class="info-content walkthrough">
  <div class="info-heading">
   <h1>How it works</h1>
  </div>
  <section class="walkthrough-layout" aria-label="Wearable finder demonstration" data-demo>
   <div class="demo-guide">
    <ol class="demo-steps">
     ${steps.map(([title,description],i)=>`<li>
      <button data-demo-step="${i}" aria-controls="demo-scene" aria-describedby="step-copy-${i}" ${i===0?'aria-current="step"':''} hidden>
       <span>${title}</span>
      </button>
      <h2 class="static-step">${title}</h2>
      <p id="step-copy-${i}">${description}</p>
     </li>`).join('')}
    </ol>
   </div>
   <div class="demo-frame">
    <div id="demo-scene" aria-hidden="true" inert>
     <div class="demo-shot demo-select" data-shot="0">
      <div class="demo-map" data-demo-map>
       <div class="map"><img src="/body-front.webp" alt="" width="800" height="1600" loading="lazy"><canvas></canvas></div>
      </div>
      <div class="demo-form">
       <span class="demo-label">Body area</span>
       <span class="demo-field">Knees</span>
       <span class="demo-label">Concerns</span>
       <span class="demo-choice"><span class="demo-tick">${icon('Check')}</span>Stability concerns</span>
       <span class="demo-submit">Show matches</span>
      </div>
     </div>
     <div class="demo-shot demo-matches" data-shot="1" hidden>
      <h2>${products.length} products for knees</h2>
      <ul>${products.map(product=>`<li class="demo-result">
       <span class="demo-photo">${productImage(product)}</span>
       <span><strong>${escape(product.name)}</strong><small>${escape(product.manufacturer)}</small></span>
       <span class="demo-price">${escape(product.price)}</span>
      </li>`).join('')}</ul>
     </div>
     <div class="demo-shot demo-listing" data-shot="2" hidden>
      <div class="demo-photo">${productImage(example)}</div>
      <div class="demo-specs">
       <span class="demo-label">${escape(example.manufacturer)}</span>
       <h2>${escape(example.name)}</h2>
       <dl>${['Fit','Frame'].map(label=>`<div><dt>${label}</dt><dd>${escape(example.specifications[label])}</dd></div>`).join('')}</dl>
       <strong>${escape(example.price)}</strong>
      </div>
     </div>
    </div>
   </div>
  </section>
 </main>`
}

function article(path){
 const about=path==='/about'
 const panels=about ? [
  ['How we compare wearables','nimble compares a selection of wearables using their listed product features. If there’s a gap in the catalog, the finder tells you so you can adjust your search. Matches reflect how we group listed features, not clinical evidence or manufacturer claims. nimble is not affiliated with or endorsed by the brands shown.'],
  ['Using your results','Use the comparisons to research products. The finder doesn’t diagnose conditions or replace professional advice.'],
 ] : [
  ['Matching on this site','The finder sends your selections to this site’s server to compare them with the catalog. Reloading the page clears your choices. The site’s host may keep standard request logs.'],
  ['Speaking or typing','If you use the microphone, your browser turns your speech into text. Some browsers send the audio to an online speech service to do this, under their own privacy policy. nimble receives only the text. It uses the text to fill in the finder and doesn’t save it.'],
  ['Seller websites','Seller links open in a new tab. Each seller has its own privacy policy.'],
 ]
 return `<main class="info-content info-article">
  <div class="info-heading">
   <h1>${pageTitles[path]}</h1>
  </div>
  ${panels.map(([title,description])=>`<section class="info-row"><h2>${title}</h2><p>${description}</p></section>`).join('')}
 </main>`
}

export function renderInfoPage(path){
 return renderHeader(path)+(path==='/how-it-works'?walkthrough():article(path))
}

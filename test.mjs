import {mkdir} from 'node:fs/promises'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {match} from './engine.mjs'
import catalog from './catalog.json' with {type:'json'}
import {server} from './server.mjs'
import {regions} from './public/shared.mjs'
import {once} from 'node:events'
const require=createRequire(import.meta.url)
const {chromium}=require('playwright')
for(const [s,id] of [['lower back hurts',0],['knee stability walking',3],['gripping everyday objects',16],['sleep recovery heart',11]]){
 const result=await match(s)
 assert.equal(result.items[0].id,id)
 assert.equal(result.items.length,3)
}
assert((await match('chest pain')).alert)
assert((await match('help me')).question)
for(const [input,ids] of [
 ['Upper back, Upper back discomfort',[29,19]],['Arms, Joint discomfort',[9,32]],['Arms, Muscle fatigue',[32,9]],
 ['Neck, Neck discomfort',[22,23]],['Hips, Hip discomfort',[24,25]],['Feet, Foot discomfort',[26,27,28]],['Feet, Walking difficulty',[28,26,27]],
 ['Shoulders, Stability concerns',[8,30]],['Elbows, Joint discomfort',[9,31]],['Ankles, Stability concerns',[6,36]],
 ['Wrists, Stability concerns',[7,33,34]],['Hands, Joint discomfort',[34,35,16]],['Head, Sleep tracking',[38,20,37]],
 ['Wrists, Joint stiffness',[7,33,34]],['Knees, Joint stiffness',[4,3,5]],
 ['Hands, Eating',[18,16,17]]
]){
 const result=await match(input)
 assert.deepEqual(result.items.map(p=>p.id),ids)
 assert(result.items.every(p=>p.regions.includes(input.split(',')[0])))
}
for(const [text,id] of [['neck hurts',22],['hip pain',24],['heel hurts',26]])assert.equal((await match(text)).items[0].id,id)
// Every area on the map should lead to at least one product.
for(const region of regions)assert((await match(region,{region,concerns:[]})).items?.length,region)
const combined=await match('Sleep tracking, Hearing accessibility')
assert.deepEqual(combined.unmet,[])
assert.deepEqual(combined.items.map(p=>p.id),[11,20,12])
assert.deepEqual((await match('Knees, Joint discomfort, Sleep tracking')).unmet,['Sleep tracking'])
for(const product of catalog.filter(p=>p.verified)){
 assert.match(product.price,/\$[0-9].* (USD|AUD)$/)
 assert(product.seller && product.priceChecked)
 assert(product.description?.trim() && Object.keys(product.specifications).length>=4,product.name)
 assert.equal(new URL(product.url).protocol,'https:')
 assert.doesNotMatch(JSON.stringify(Object.values(product)),/<[a-z\/!]/i,product.name)
}
assert((await match('breathable knee brace')).items)
for(const text of ['chest pain','I cannot breathe','I want to end my life'])assert((await match(text)).alert,text)
const removed=/Describe your issue|additional details|where do you need support|choose from the list|product discovery only|built for veterans|how it works|your wearable matches|your priorities include|top match|why it fits your needs|before you choose|find your wearable\.|compare devices for daily/i
async function checkWidth(page){
 await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth,undefined,{timeout:1800})
}
async function verifyMatches(page,ids){
 await page.locator('#heading:focus').waitFor()
 assert(await page.isVisible('#panel'))
 assert.equal(new URL(page.url()).pathname,'/')
 const items=ids.map(id=>catalog.find(p=>p.id===id))
 assert.deepEqual(await page.locator('article h2').allTextContents(),items.map(p=>p.name))
 assert.deepEqual(await page.locator('article a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),items.map(p=>p.url))
 assert.deepEqual(await page.locator('article strong').allTextContents(),items.map(p=>p.price))
 assert.deepEqual(await page.locator('article a').evaluateAll(links=>links.map(a=>a.firstChild.textContent)),items.map(p=>'View at '+p.seller))
 assert.deepEqual(await page.locator('.art img').evaluateAll(images=>images.map(img=>img.alt)),items.filter(p=>p.image).map(p=>p.imageAlt))
 assert.equal(await page.locator('.products .art',{hasText:'Product image unavailable'}).count(),items.filter(p=>!p.image).length)
 await page.locator('.art img').evaluateAll(images=>Promise.all(images.map(img=>{img.loading='eager';return img.decode()})))
 assert.doesNotMatch(await page.innerText('#finder'),removed)
 await checkWidth(page)
}
async function freshFinder(page){
 // A fragment-only navigation keeps the current map rotation and search state.
 if(page.url()===baseURL)await page.goto('about:blank')
 await page.goto(baseURL)
 await page.waitForSelector('#diagram[data-live],#diagram[data-still]')
}
async function open(page){
 page.setDefaultTimeout(4500)
 page.on('pageerror',e=>errors.push(e.message))
 await freshFinder(page)
 assert.equal(await page.locator('[role=tab],[role=tablist]').count(),0)
 assert.equal(await page.locator('textarea').count(),0)
 assert.doesNotMatch(await page.innerText('#finder'),removed)
}
async function checkKeyboard(page){
 const key=k=>page.keyboard.press(k)
 const focus=async selector=>assert(await page.locator(selector+':focus-visible').count(),'Expected keyboard focus on '+selector)
 await page.emulateMedia({reducedMotion:'reduce'})
 await freshFinder(page)
 await page.locator('#finder').focus()
 for(const stop of ['#say','#mic','#understand']){
  await key('Tab')
  await focus(stop)
 }
 await key('Tab')
 await focus('.skip')
 await key('Tab')
 await focus('#diagram canvas')
 await key('ArrowRight')
 assert.equal(await page.getAttribute('#diagram canvas','aria-valuenow'),'45')
 await key('End')
 assert.equal(await page.getAttribute('#diagram canvas','aria-valuenow'),'180')
 assert.equal(await page.getAttribute('#diagram canvas','aria-valuetext'),'Back')
 await key('Home')
 await key('Tab')
 await focus('.tag[data-region="0"]')
 await key('Shift+Tab')
 await key('Shift+Tab')
 await key('Enter')
 await focus('#area')
 await key('k')
 await focus('#area')
 assert.equal(await page.inputValue('#area'),'Knees')
 await key('Tab')
 await focus('#clear')
 await key('Tab')
 await focus('.options button:first-child')
 await key('Space')
 assert.equal(await page.locator('.options [aria-pressed=true]').count(),1)
 for(let i=0;i<4;i++)await key('Tab')
 await focus('#find')
 await key('Tab')
 await focus('#privacyToggle')
 await key('Enter')
 assert(await page.isVisible('#privacyInfo'))
 await key('Escape')
 assert(!await page.isVisible('#privacyInfo'))
 await key('Shift+Tab')
 assert(await page.evaluate(()=>[...document.querySelectorAll('*')].every(el=>{
  const style=getComputedStyle(el)
  return style.animationName==='none'&&style.transitionDuration==='0s'
 })))
 await key('Enter')
 await verifyMatches(page,[3,4,5])
 await key('Tab')
 await focus('#edit')
 await key('Enter')
 await focus('#area')
 assert.equal(await page.locator('.options [aria-pressed=true]').count(),1)
 await page.selectOption('#area','')
 assert.equal(await page.locator('.options [aria-pressed=true]').count(),0)
 await page.selectOption('#area','Knees')
 assert.equal(await page.locator('.options [aria-pressed=true]').count(),1)
 assert.equal(await page.inputValue('#area'),'Knees')
 await page.emulateMedia({reducedMotion:'no-preference'})
}
// The support for area i, and the leader line from its label.
const leader=(page,i)=>page.locator('.leaders g').nth(i)
async function checkRotation(page){
 await page.click('[data-view="0"]')
 await page.waitForSelector('#diagram canvas[aria-valuenow="0"]')
 const box=await page.locator('#diagram .map').boundingBox()
 const x=box.x+box.width/2,y=box.y+box.height*.04
 await page.mouse.move(x,y)
 await page.mouse.down()
 await page.mouse.move(x+Math.min(box.width,box.height*.7)/2,y,{steps:8})
 // Pause so that this counts as a drag and not a flick.
 await page.waitForTimeout(120)
 await page.mouse.up()
 await page.waitForSelector('#diagram canvas[aria-valuenow="90"]')
 await page.click('[data-view="0"]')
 await page.waitForSelector('#diagram canvas[aria-valuenow="0"]')
 assert(await leader(page,4).evaluate(el=>el.classList.contains('off')))
 await page.click('[data-view="180"]')
 await page.waitForSelector('#diagram canvas[aria-valuenow="180"]')
 assert(!await leader(page,4).evaluate(el=>el.classList.contains('off')))
}
// Choose a body part on the figure itself, where its leader line ends.
async function checkPicking(page){
 await page.click('[data-view="0"]')
 await page.waitForSelector('#diagram canvas[aria-valuenow="0"]')
 await page.waitForTimeout(900)
 for(const [i,name] of [[10,'Knees'],[6,'Elbows'],[0,'Head']]){
  await page.locator('#diagram .map').scrollIntoViewIfNeeded()
  const dot=await leader(page,i).locator('circle').boundingBox()
  await page.mouse.move(dot.x,dot.y)
  assert.equal(await page.locator('.tag.preview').innerText(),name)
  await page.mouse.down()
  await page.mouse.up()
  assert.equal(await page.inputValue('#area'),name)
  assert.equal(await page.locator('.tag[aria-pressed=true]').innerText(),name)
  await page.click('#clear')
  assert.equal(await page.locator('.tag[aria-pressed=true]').count(),0)
  await page.waitForTimeout(1100)
 }
}
async function checkLayouts(page){
 for(const width of [320,360,540,760,768,820,1024,1280]){
  await page.setViewportSize({width,height:720})
  await freshFinder(page)
  await checkWidth(page)
  for(const view of [0,90,180]){
   await page.click('[data-view="'+view+'"]')
   await page.waitForSelector('#diagram canvas[aria-valuenow="'+view+'"]')
   await page.locator('#diagram .map').evaluate(el=>el.scrollIntoView({block:'center'}))
   const blocked=await page.locator('.tag').evaluateAll(buttons=>buttons.filter(b=>{
    const r=b.getBoundingClientRect()
    return r.height<44||document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)!==b
   }).map(b=>b.textContent))
   assert.deepEqual(blocked,[],'Bad map label at '+width)
  }
  await page.selectOption('#area','Hands')
  await page.click('[data-pick="Limited grip"]')
  await checkWidth(page)
  if(width===320||width===768)await page.screenshot({path:'.cache/hands'+width+'.png',fullPage:true,animations:'disabled'})
  await page.click('#find')
  await verifyMatches(page,[16,17,18])
  await page.click('#edit')
  await page.selectOption('#area','')
  await checkWidth(page)
 }
}
async function checkMotion(browser){
 const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'no-preference'})
 await page.goto(homeURL)
 const about=page.locator('#home-links a[href="/about"]')
 await about.hover()
 await page.waitForFunction(el=>getComputedStyle(el,'::after').transform==='matrix(1, 0, 0, 1, 0, 0)',await about.elementHandle())
 const strip=page.locator('.product-strip')
 await strip.scrollIntoViewIfNeeded()
 const first=strip.locator('li').first()
 const x=async()=> (await first.boundingBox()).x
 const before=await x()
 await page.waitForTimeout(300)
 assert(await x()>before+4,'Wearables should move right')
 await page.getByRole('button',{name:'Pause scrolling'}).click()
 await page.waitForFunction(()=>document.querySelector('.product-strip li').getAnimations()[0].playState==='paused')
 await page.getByRole('button',{name:'Resume scrolling'}).click()
 const tile=await strip.locator('li').nth(1).boundingBox()
 await page.mouse.move(tile.x+35,tile.y+40)
 await page.mouse.down()
 await page.mouse.move(tile.x+110,tile.y+40,{steps:5})
 await page.mouse.up()
 const released=await x()
 await page.waitForTimeout(300)
 assert(await x()>released+4,'Automatic scrolling should resume after a drag')
 assert.equal(await page.locator('dialog[open]').count(),0)
 // Seek across the loop boundary and verify the spacing between visible tiles.
 await strip.evaluate(el=>{
  const tiles=[...el.children]
  tiles.forEach((tile,i)=>{
   const motion=tile.getAnimations()[0]
   motion.currentTime=motion.effect.getTiming().duration*(1+i/tiles.length)-100
  })
 })
 await page.waitForTimeout(350)
 const positions=await strip.evaluate(el=>[...el.children].map(tile=>tile.getBoundingClientRect().x).sort((a,b)=>a-b))
 const width=(await first.boundingBox()).width
 assert(positions[0]<0&&positions[0]>=-width&&positions.at(-1)>1366)
 assert(positions.slice(1).every((left,i)=>Math.abs(left-positions[i]-width)<1),'Uneven loop')
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.waitForFunction(()=>document.querySelector('.product-strip li').getAnimations()[0].playState==='paused')
 await page.close()
}
async function checkHome(browser){
 const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce',hasTouch:true})
 page.setDefaultTimeout(5000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(homeURL)
 assert.equal(await page.locator('header select, [role=search], .highlights, textarea').count(),0)
 const tiles=page.locator('.featured-product')
 assert.equal(await tiles.first().evaluate(el=>el.parentElement.getAnimations()[0].playState),'paused')
 const ids=await tiles.evaluateAll(buttons=>buttons.map(b=>JSON.parse(b.dataset.product).id))
 assert(ids.length>=10&&ids.length===new Set(ids).size)
 assert(ids.every(id=>catalog.some(p=>p.id===id&&p.verified)))
 await tiles.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())))
 await tiles.nth(1).tap()
 const match=catalog.find(p=>p.id===ids[1])
 assert.equal(await page.innerText('#productName'),match.name)
 assert.equal(await page.getAttribute('.listing a','href'),match.url)
 await page.keyboard.press('Escape')
 await page.locator('.cover .start').focus()
 await page.keyboard.press('Tab')
 assert(await tiles.first().evaluate(el=>el===document.activeElement&&el.getBoundingClientRect().left>=0))
 await checkWidth(page)
 const menu=page.locator('.menu-toggle')
 for(const [route,title] of [['how-it-works','How it works'],['about','About nimble'],['privacy','Privacy']]){
  await page.locator('#home-links a[href="/'+route+'"]').press('Enter')
  await page.waitForURL(homeURL+'/'+route)
  assert.equal(await page.locator('h1').innerText(),title)
  assert.equal(await page.getByRole('link',{name:'Find a wearable',exact:true}).count(),0)
  assert.equal(await page.locator('#home-links [aria-current=page]').innerText(),title)
  await page.locator('.logo').click()
  await page.waitForURL(homeURL+'/')
 }
 for(const width of [320,390,540,680,681,820]){
  await page.setViewportSize({width,height:width===320?568:780})
  await checkWidth(page)
  if(width<=680){
   await menu.tap()
   await page.tap('#home-links a[href="/privacy"]')
   assert.equal(await page.locator('h1').innerText(),'Privacy')
   assert.equal(await menu.getAttribute('aria-expanded'),'false')
   await page.tap('.logo')
   await page.waitForURL(homeURL+'/')
  }
 }
 await page.tap('#home-links a[href="/how-it-works"]')
 await page.waitForURL(homeURL+'/how-it-works')
 await page.locator('[data-demo-step="1"]').press('Enter')
 assert(await page.isVisible('[data-shot="1"]'))
 assert.equal(await page.locator('#demo-scene').evaluate(el=>el.getAnimations({subtree:true}).length),0)
 await page.locator('[data-demo-step="2"]').tap()
 assert(await page.isVisible('[data-shot="2"]'))
 await page.tap('nav .start')
 await page.waitForURL(baseURL)
 await page.goto(homeURL)
 assert.equal(await page.locator('h1').count(),1)
 assert(await page.locator('.front').evaluate(el=>Math.abs(el.getBoundingClientRect().bottom-innerHeight)<2),'The cover and catalog should fill the first screen')
 await page.locator('.cover-figure[data-live]').waitFor()
 await page.tap('.cover .start')
 assert(await page.locator('#finder').evaluate(el=>Math.abs(el.getBoundingClientRect().top)<2))
 await page.selectOption('#area','Knees')
 await page.tap('#clear')
 assert.equal(await page.inputValue('#area'),'')
 await page.goto(homeURL+'/finder')
 assert.equal(page.url(),baseURL)
 await page.close()
 console.log('Passed homepage navigation, wearable cards, walkthrough steps, keyboard focus, touch and reduced motion')
}
async function checkFinderFlow(browser){
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
 await open(page)
 // Every concern on offer should match a product or lead to a separate search.
 const elsewhere={Neck:['Posture feedback'],Hips:['Walking difficulty','Activity tracking'],Feet:['Activity tracking']}
 for(const region of regions){
  await page.selectOption('#area',region)
  const concerns=await page.locator('[data-pick]').evaluateAll(b=>b.map(x=>x.dataset.pick))
  const unmet=[]
  for(const goal of concerns)unmet.push(...(await match(region,{region,concerns:[goal]})).unmet)
  assert.deepEqual(unmet,elsewhere[region]||[],region)
 }
 await page.selectOption('#area','')
 const choose=label=>page.selectOption('#area',label)
 const tap=goal=>page.tap('[data-pick="'+goal+'"]')
 const shot=name=>page.screenshot({path:'.cache/flow-'+name+'.png'})
 await choose('Upper back')
 await tap('Upper back discomfort')
 await choose('Hands')
 await choose('Upper back')
 assert.equal(await page.getAttribute('[data-pick="Upper back discomfort"]','aria-pressed'),'true')
 await page.tap('#find')
 await verifyMatches(page,[29,19])
 assert(await page.isHidden('.unmet'))
 await page.tap('#edit')
 await choose('Neck')
 await tap('Neck discomfort')
 await tap('Posture feedback')
 await page.tap('#find')
 await verifyMatches(page,[22,23])
 await shot('neck')
 await page.tap('#missing button')
 await verifyMatches(page,[19])
 await page.tap('#edit')
 await choose('')
 await tap('Joint discomfort')
 assert(await page.isVisible('#joint'))
 await page.selectOption('#joint','Knees')
 await tap('Sleep tracking')
 assert.equal(await page.innerText('#count'),'2 selected')
 await page.locator('.form').evaluate(el=>el.scrollIntoView({block:'start'}))
 await shot('scroll')
 const bounds=await page.locator('#find').boundingBox()
 assert(bounds.y>0&&bounds.y+bounds.height<=844)
 await page.tap('#find')
 await verifyMatches(page,[3,4,5])
 await shot('partial')
 await page.tap('#missing button')
 await verifyMatches(page,[11,12,13])
 await page.tap('#edit')
 assert.equal(await page.inputValue('#joint'),'Knees')
 await tap('Joint discomfort')
 await tap('Hearing accessibility')
 await page.tap('#find')
 await verifyMatches(page,[11,20,12])
 assert(await page.isHidden('.unmet'))
 assert.match(await page.innerText('article:nth-child(2) .basis'),/hearing accessibility/)
 await page.close()
}
async function checkFallback(browser){
 const page=await browser.newPage({viewport:{width:390,height:730}})
 await page.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,...args){
   return /webgl/.test(type)?null:get.call(this,type,...args)
  }
 })
 await open(page)
 await page.waitForSelector('#diagram[data-still]')
 for(const [view,name] of [[90,'side'],[180,'back'],[0,'front']]){
  await page.click('[data-view="'+view+'"]')
  await page.waitForSelector('#diagram canvas[aria-valuenow="'+view+'"]',{state:'attached'})
  assert.equal(await page.getAttribute('#diagram .map img','src'),'/body-'+name+'.webp')
  await page.locator('#diagram .map img').evaluate(img=>img.decode())
 }
 await page.click('.tag[data-region="4"]')
 assert.equal(await page.inputValue('#area'),'Lower back')
 assert.equal(await page.getAttribute('#diagram .map img','src'),'/body-back.webp')
 await page.screenshot({path:'.cache/still.png',fullPage:true})
 await page.route('**/body.js',route=>route.abort())
 await page.reload()
 await page.waitForSelector('#diagram[hidden]',{state:'attached'})
 await page.selectOption('#area','Knees')
 await page.click('#find')
 await verifyMatches(page,[3,4,5])
 await page.close()
}
async function checkListings(browser){
 const page=await browser.newPage()
 await open(page)
 const products=catalog.filter(p=>p.verified)
 const modal=page.locator('dialog[open]')
 let group
 await page.route('**/api/match',route=>route.fulfill({json:{items:group}}))
 await page.click('[data-pick="Sleep tracking"]')
 for(let start=0;start<products.length;start+=3){
  group=products.slice(start,start+3)
  await page.setViewportSize({width:start%2?320:1280,height:740})
  await page.click('#find')
  await verifyMatches(page,group.map(p=>p.id))
  for(const [index,p] of group.entries()){
   const card=page.locator('article').nth(index)
   const button=card.locator('.details')
   if(index===0){
    const art=card.locator('.art')
    await art.scrollIntoViewIfNeeded()
    const box=await art.boundingBox()
    await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
   }else if(index===1)await button.press('Enter')
   else await button.click()
   await modal.waitFor()
   assert.equal(await modal.locator('h2').innerText(),p.name)
   assert.equal(await modal.locator('.listing-body p').innerText(),p.description)
   assert.deepEqual(await modal.locator('dd').allTextContents(),Object.values(p.specifications))
   assert.equal(await modal.locator('strong').innerText(),p.price)
   assert.equal(await modal.locator('a').getAttribute('href'),p.url)
   assert.equal(await modal.locator('a').getAttribute('target'),'_blank')
   if(p.image)await modal.locator('img').evaluate(img=>img.decode())
   else assert.equal(await modal.locator('.art').innerText(),'Product image unavailable')
   assert(await modal.locator('.listing-body').evaluate(el=>el.scrollWidth<=el.clientWidth),p.name)
   assert(await modal.locator('a').evaluate(a=>a.getBoundingClientRect().bottom<=innerHeight),p.name)
   if([0,5,11,16,21].includes(p.id))await page.screenshot({path:'.cache/listing'+p.id+'.png'})
   if(index===1)await page.keyboard.press('Escape')
   else await modal.locator('button').click()
   await modal.waitFor({state:'hidden'})
   assert(await button.evaluate(el=>el===document.activeElement))
  }
  await page.click('#edit')
 }
 await page.close()
 console.log('Checked all',products.length,'in-app product listings')
}
await mkdir('.cache',{recursive:true})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const homeURL='http://127.0.0.1:'+server.address().port
const baseURL=homeURL+'/#finder'
assert.equal((await fetch(homeURL+'/site.css?v=1')).status,200)
assert.equal((await fetch(homeURL+'/api/match?v=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({region:'Knees',concerns:[]})})).status,200)
for(const path of ['/engine.mjs','/engine.mjs?/site.css','/.env.local?v=1'])assert.equal((await fetch(homeURL+path)).status,404,path)
async function checkMap(browser){
 const page=await browser.newPage()
 await page.addInitScript(()=>{
  window.draws=0
  const proto=WebGL2RenderingContext.prototype, draw=proto.drawElements
  proto.drawElements=function(...args){
   window.draws++
   return draw.apply(this,args)
  }
 })
 await open(page)
 for(const product of catalog){
  if(!product.image)continue
  assert.match(product.image,/^\/products\/\d+\.webp$/)
  assert(product.imageAlt?.trim())
  const valid=await page.evaluate(async src=>{
   const image=new Image()
   image.src=src
   await image.decode()
   return image.naturalWidth>0&&image.naturalHeight>0
  },product.image)
  assert(valid,product.name)
 }
 const click=s=>page.locator(s).click()
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:940})
  await freshFinder(page)
  await page.screenshot({path:'.cache/finder'+width+'.png'})
  if(width===1440){
   await page.locator('.tag[data-region="10"]').hover()
   assert.equal(await page.locator('.tag.preview').count(),1)
   await checkPicking(page)
  }
  await checkRotation(page)
  // Everything should come to rest, with no frames drawn while idle.
  await page.waitForTimeout(2200)
  const draws=await page.evaluate(()=>window.draws)
  await page.waitForTimeout(250)
  assert.equal(await page.evaluate(()=>window.draws),draws)
  console.log(width,'WebGL draws',draws)
  await click('[data-region="4"]')
  await click('.options button:first-child')
  await click('#find')
  await verifyMatches(page,[0,1,2])
  await page.screenshot({path:'.cache/back'+width+'.png',fullPage:true,animations:'disabled'})
  await click('#edit')
  assert.equal(await page.inputValue('#area'),'Lower back')
  await page.selectOption('#area','')
  await click('#find')
  await page.locator('#notice:focus').waitFor()
  assert.match(await page.innerText('#notice'),/goal/)
  await click('[data-pick="Sleep tracking"]')
  await page.screenshot({path:'.cache/concerns'+width+'.png',fullPage:true,animations:'disabled'})
  await click('#find')
  await verifyMatches(page,[11,12,13])
  await click('#edit')
  assert.equal(await page.getAttribute('[data-pick="Sleep tracking"]','aria-pressed'),'true')
  await page.route('**/products/*.webp',route=>route.abort())
  await click('#find')
  await page.getByText('Product image unavailable',{exact:true}).first().waitFor()
  assert.equal(await page.locator('article a').count(),3)
  await page.unroute('**/products/*.webp')
  assert.deepEqual(errors,[])
 }
 await page.close()
}
async function checkMatching(browser){
 const page=await browser.newPage({viewport:{width:1280,height:760}})
 const click=s=>page.locator(s).click()
 await open(page)
 await click('[data-pick="Hearing accessibility"]')
 await click('#find')
 await verifyMatches(page,[20,37])
 await page.screenshot({path:'.cache/hearing.png',fullPage:true,animations:'disabled'})
 const requests=[]
 await page.route('**/api/match',async route=>{
  const request=route.request().postDataJSON()
  requests.push(request)
  if(requests.length===1)return route.fulfill({json:{question:'Try another body region or concern.'}})
  const local=await match(request.concerns.join(', '))
  delete local.items[0].image
  await route.fulfill({json:local})
 })
 await page.reload()
 await click('[data-pick="Sleep tracking"]')
 await click('#find')
 await page.locator('#notice:focus').waitFor()
 assert.match(await page.innerText('#notice'),/Try another/)
 await click('#find')
 await page.getByText('Product image unavailable',{exact:true}).waitFor()
 assert.deepEqual(requests,Array(2).fill({region:'',concerns:['Sleep tracking']}))
 assert.equal(await page.locator('article a').count(),3)
 await page.unroute('**/api/match')
 // Catalog text is shown as text, never run as markup.
 const markup='<img src=x onerror="window.injected=1">"&'
 const hostile={...catalog.find(p=>p.id===3),features:[markup],specifications:{[markup]:markup},url:'javascript:window.injected=1'}
 for(const key of ['name','manufacturer','category','description','fitting','price','priceNote','seller'])hostile[key]=markup
 await page.route('**/api/match',route=>route.fulfill({json:{items:[hostile]}}))
 await click('#find')
 await page.locator('#heading:focus').waitFor()
 assert.equal(await page.innerText('article h2'),markup)
 assert.equal(await page.locator('article a').getAttribute('href'),null)
 await click('article .details')
 assert.equal(await page.innerText('dialog[open] h2'),markup)
 assert.equal(await page.innerText('dialog[open] dd'),markup)
 assert.equal(await page.locator('img[src=x]').count(),0)
 assert.equal(await page.evaluate(()=>window.injected),undefined)
 await page.close()
}
async function checkPhone(browser){
 const phone=await browser.newPage({viewport:{width:375,height:667},isMobile:true,hasTouch:true})
 await open(phone)
 const session=await phone.context().newCDPSession(phone)
 const swipe=(type,x)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:250}]:[]})
 await swipe('touchStart',120)
 for(let x=130;x<=300;x+=10)await swipe('touchMove',x)
 // Lift after stopping so Edge treats this as a drag instead of a fling.
 await phone.waitForTimeout(150)
 await swipe('touchEnd')
 await phone.waitForFunction(()=>Number(document.querySelector('#diagram canvas').getAttribute('aria-valuenow'))>80)
 await phone.tap('[data-view="0"]')
 await phone.waitForSelector('#diagram canvas[aria-valuenow="0"]')
 await phone.locator('[data-region="10"]').first().tap()
 assert.equal(await phone.inputValue('#area'),'Knees')
 await phone.tap('[data-pick="Stability concerns"]')
 await phone.tap('#find')
 await verifyMatches(phone,[3,4,5])
 await phone.tap('#edit')
 assert.equal(await phone.inputValue('#area'),'Knees')
 await phone.selectOption('#area','')
 await phone.tap('[data-pick="Sleep tracking"]')
 await phone.route('**/api/match',r=>r.abort(),{times:1})
 await phone.tap('#find')
 await phone.locator('#notice:focus').waitFor()
 assert.match(await phone.innerText('#notice'),/Unable to reach/)
 assert.equal(await phone.innerText('#find'),'Retry')
 await checkUncovered(phone,'#notice')
 assert.equal(await phone.getAttribute('[data-pick="Sleep tracking"]','aria-pressed'),'true')
 await phone.tap('#find')
 await verifyMatches(phone,[11,12,13])
 assert.equal(await phone.innerText('#find'),'Show matches')
 // Back closes the details and leaves the results where they were.
 for(const close of [()=>phone.evaluate(()=>history.back()),()=>phone.tap('.listing-header button')]){
  await phone.locator('.details').nth(1).tap()
  await phone.locator('dialog[open]').waitFor()
  const top=await phone.evaluate(()=>scrollY)
  await close()
  await phone.waitForFunction(()=>!document.querySelector('dialog[open]')&&!history.state?.listing)
  await phone.waitForTimeout(150)
  assert(Math.abs(await phone.evaluate(()=>scrollY)-top)<3,'Closing details should not scroll the results')
  assert.equal(await phone.locator('article').count(),3)
 }
 await phone.tap('#edit')
 await phone.tap('[data-pick="Joint discomfort"]')
 await phone.tap('#find')
 assert.match(await phone.innerText('#jointNotice'),/Choose a joint/)
 await checkUncovered(phone,'#jointNotice')
 // A tap outside the open menu closes it without opening a product.
 await phone.goto(homeURL)
 await phone.tap('.menu-toggle')
 const strip=await phone.locator('.product-strip').boundingBox()
 await phone.touchscreen.tap(strip.x+strip.width/2,strip.y+40)
 assert.equal(await phone.getAttribute('.menu-toggle','aria-expanded'),'false')
 assert.equal(await phone.locator('dialog[open]').count(),0)
 await phone.tap('.menu-toggle')
 await phone.tap('#home-links a[href$="#wearables"]')
 await phone.waitForFunction(()=>Math.abs(document.querySelector('.showcase').getBoundingClientRect().top-12)<2)
 // Enlarged text should not overlap or widen the page.
 await phone.evaluate(()=>document.documentElement.style.fontSize='200%')
 await checkWidth(phone)
 assert(await phone.evaluate(()=>document.querySelector('.showcase').getBoundingClientRect().top>=document.querySelector('.cover .start').getBoundingClientRect().bottom))
 // The browser must not restore a choice that the finder has forgotten.
 await phone.goto('about:blank')
 await phone.goto(baseURL)
 await phone.selectOption('#area','Knees')
 await phone.goto(homeURL+'/about')
 await phone.goBack()
 await phone.locator('[data-pick]').first().waitFor()
 assert.equal(await phone.inputValue('#area')!=='',await phone.locator('#clear').isVisible())
 await phone.close()
}
async function checkUncovered(page,selector){
 assert(await page.locator(selector).evaluate(el=>{
  const r=el.getBoundingClientRect()
  return r.top>=0&&r.bottom<=innerHeight&&[r.top+3,r.bottom-3].every(y=>el.contains(document.elementFromPoint(r.x+10,y)))
 }),selector+' should be fully visible')
}
const errors=[]
let browser
try{
 // Edge if it is installed, otherwise Playwright's own Chromium. Drawing on the
 // graphics chip keeps the 3D checks quick on a Mac.
 const args=process.platform==='darwin'?['--use-angle=metal','--ignore-gpu-blocklist']:[]
 browser=await chromium.launch({channel:'msedge',headless:true,args}).catch(()=>chromium.launch({args}))
 const alone=check=>async()=>{const page=await browser.newPage();await open(page);await check(page);await page.close()}
 // Each check has its own page and session, so four can run at a time.
 const checks=[
  ()=>checkListings(browser),()=>checkMap(browser),alone(checkLayouts),()=>checkHome(browser),
  ()=>checkMotion(browser),alone(checkKeyboard),()=>checkFinderFlow(browser),()=>checkMatching(browser),
  ()=>checkFallback(browser),()=>checkPhone(browser)
 ]
 await Promise.all([1,2,3,4].map(async()=>{while(checks.length)await checks.shift()()}))
 assert.deepEqual(errors,[])
 console.log('Passed rotation, keyboard, reduced motion, responsive layouts, touch, pricing, fallback and retry')
}finally{await browser?.close();server.close()}

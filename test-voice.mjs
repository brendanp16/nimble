import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {chromium} from 'playwright'
import {interpret} from './interpret.mjs'
import {match,goals} from './engine.mjs'
import {server} from './server.mjs'
import {common,regions} from './public/shared.mjs'
import {joinResults} from './public/speech.js'

// Each selection is written as "Region: concern, concern", most relevant first.
const show=({region,concerns})=>region+': '+concerns.join(', ')
for(const [text,...expected] of [
 ['My lower back hurts when I sit at my desk all day','Lower back: Back discomfort, Sitting for long periods'],
 ['my knees are killing me when I go up the stairs','Knees: Joint discomfort, Walking difficulty'],
 ['I keep dropping my fork, my hands shake when I eat','Hands: Limited grip, Eating'],
 ["my mom has arthritis and she can't open jars anymore",'Hands: Limited grip, Joint discomfort'],
 ['I toss and turn all night and wake up tired',': Sleep tracking'],
 ['I want something to track my breathing while I sleep',': Sleep tracking'],
 ['I suddenly started getting knee pain last week','Knees: Joint discomfort'],
 ['she is hard of hearing in one ear','Head: Hearing accessibility'],
 // Areas and activities that are ruled out
 ["I don’t have any wrist pain, it's my elbow that hurts",'Elbows: Joint discomfort'],
 ["I don't have any wrist or hand pain, it's my hip",'Hips: Hip discomfort'],
 ['my knee is fine but my ankle hurts','Ankles: Joint discomfort'],
 ['I have no trouble sleeping but my ankle keeps rolling','Ankles: Stability concerns'],
 ["I can't walk without my knee hurting",'Knees: Joint discomfort, Walking difficulty'],
 // Context isn't a separate need
 ['my shoulder hurts when I sleep on it','Shoulders: Joint discomfort'],
 ['I want something to wear on my wrist to count my steps',': Activity tracking'],
 ['the back of my knee is sore','Knees: Joint discomfort'],
 // More than one need
 ["my knee pain is so bad I can't sleep",'Knees: Joint discomfort, Sleep tracking'],
 ['my knee hurts and my neck is stiff','Knees: Joint discomfort','Neck: Neck discomfort'],
 ['my wrist hurts when I write','Wrists: Joint discomfort','Hands: Writing'],
 ["since my stroke two years ago I can't hold a cup",'Hands: Holding objects, Physical rehabilitation']
]){
 const result=await interpret(text)
 assert.deepEqual(result.selections?.map(show),expected,text)
 for(const {region,concerns,heard} of result.selections){
  assert(heard.length&&heard.every(words=>text.includes(words)),'Quotes should be the original words: '+text)
  // Whatever is understood must be something the finder can answer.
  if(region||!concerns.includes('Joint discomfort'))assert((await match([region,...concerns].filter(Boolean).join(', '),{region,concerns})).items?.length,text)
 }
}
assert.match((await interpret('my joints ache in the morning')).question,/Which joint/)
assert.match((await interpret('everything hurts')).question,/Which body area/)
assert.match((await interpret('I have a headache')).question,/no products listed for head pain/)
for(const text of ['hello there','',' ','x'.repeat(601),null,{}])assert((await interpret(text)).question)
for(const text of [
 'my chest feels tight and my arm is numb',"I can't breathe",'I want to end my life','I want to die','I think my dad is having a stroke',
 'she had a stroke two years ago and just now her face is drooping',"I suddenly can't see and my foot is numb",'sudden weakness in my hand and foot',
 'sudden pain in my shoulder',"track my breathing because I can't breathe",'the left side of my body is numb'
]){
 // A translator must never see, or answer, an emergency.
 const result=await interpret(text,{translate:()=>assert.fail('Translated an emergency')})
 assert(result.alert&&!result.selections,text)
 assert((await match(text)).alert,text)
}

// The translator is asked only when the rules find nothing, and its reply is checked.
let asked=0
const reply=value=>({translate:async(text,{regions:r,goals:g})=>{asked++;assert(r.length&&g.length);return value}})
await interpret('my knee hurts',reply({}))
assert.equal(asked,0)
const vague='everyday stuff is getting tricky'
assert.deepEqual(await interpret(vague,reply({selections:[
 {region:'Hands',concerns:['Limited grip','Limited grip','Invented','constructor'],heard:['tricky',7],items:[{name:'Fake'}]},
 {region:'Tail',concerns:['Writing']},null,{region:'',concerns:'Sleep tracking'}
]})),{selections:[{region:'Hands',concerns:['Limited grip'],heard:['tricky']}]})
assert.equal(asked,1)
for(const bad of [undefined,null,'text',{selections:'x'},{selections:[]}])assert((await interpret(vague,reply(bad))).question)
assert((await interpret(vague,{translate:async()=>{throw Error('down')}})).question)
const slow=setTimeout(()=>{},2000)
assert((await interpret(vague,{translate:()=>new Promise(()=>{}),timeout:30})).question)
clearTimeout(slow)
assert(common.every(goal=>Object.hasOwn(goals,goal)))

assert.equal(joinResults(['my knee ',' hurts on stairs']),'my knee hurts on stairs')
assert.equal(joinResults(['my','my knee','My knee hurts']),'My knee hurts')

// Stands in for the browser's recogniser. Tests drive it through window.speech.
function fakeSpeech(){
 window.SpeechRecognition=class{
  static async available(){return 'available'}
  start(){window.speech=this;this.running=true}
  stop(){if(this.running){this.running=false;setTimeout(()=>this.onend())}}
  abort(){this.stop()}
  say(...parts){this.onresult({results:parts.map(transcript=>[{transcript}])})}
  fail(error){this.onerror({error});this.stop()}
 }
}
await mkdir('.cache',{recursive:true})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const home='http://127.0.0.1:'+server.address().port
const errors=[]
let browser
async function open(options,setup=fakeSpeech){
 const page=await browser.newPage(options)
 page.setDefaultTimeout(5000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(setup)
 await page.goto(home+'/#finder')
 await page.waitForSelector('#diagram[data-live],#diagram[data-still]',{timeout:15000})
 return page
}
const picked=page=>page.locator('.options [aria-pressed=true]').allInnerTexts()
const status=(page,text)=>page.locator('#voiceStatus',{hasText:text}).waitFor()
const listen=async page=>{await page.click('#mic');await page.waitForFunction(()=>window.speech?.running)}
const fits=page=>page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth)

async function checkSpeaking(){
 const page=await open({viewport:{width:1280,height:800}})
 await listen(page)
 assert.equal(await page.getAttribute('#mic','aria-pressed'),'true')
 assert.equal(await page.evaluate(()=>window.speech.processLocally),true)
 await page.evaluate(()=>window.speech.say('I keep dropping my fork'))
 assert.equal(await page.inputValue('#say'),'I keep dropping my fork')
 // A pause ends the turn and opens the matches without another click.
 await status(page,'Filled in Hands: limited grip, eating')
 assert.equal(await page.getAttribute('#mic','aria-pressed'),'false')
 assert.equal(await page.inputValue('#area'),'Hands')
 assert.deepEqual(await picked(page),['Limited grip','Eating'])
 assert.equal(await page.locator('.tag[aria-pressed=true]').innerText(),'Hands')
 await page.locator('#heading:focus').waitFor()
 assert.match(await page.innerText('.result-head'),/for hands\s+Limited grip, Eating\s+Edit/)
 await page.waitForTimeout(1200)
 await page.screenshot({path:'.cache/voice1280.png'})
 await page.locator('[data-pick="Eating"]').click()
 await page.click('#voiceNext button')
 await page.locator('#heading:focus').waitFor()
 assert.match(await page.innerText('.result-head'),/for hands\s+Limited grip\s+Edit/)
 // The next turn replaces the last one. A second click finishes early.
 await listen(page)
 assert.equal(await page.inputValue('#say'),'')
 await page.evaluate(()=>window.speech.say('my knee hurts','and my neck is stiff'))
 await page.click('#mic')
 await status(page,'Filled in Knees')
 await page.locator('#heading:focus',{hasText:'for knees'}).waitFor()
 await page.getByRole('button',{name:'Switch to neck'}).click()
 assert.equal(await page.inputValue('#area'),'Neck')
 assert.deepEqual(await picked(page),['Neck discomfort'])
 assert.equal(await page.locator(':focus').innerText(),'Show matches')
 // Escape, and typing, both discard what was being heard.
 for(const interrupt of [()=>page.keyboard.press('Escape'),()=>page.locator('#say').pressSequentially('x')]){
  await listen(page)
  await page.evaluate(()=>window.speech.say('my elbow hurts'))
  await interrupt()
  assert.equal(await page.getAttribute('#mic','aria-pressed'),'false')
  await page.waitForTimeout(100)
  assert.equal(await page.inputValue('#area'),'Neck')
 }
 for(const [error,message] of [['not-allowed','Microphone access is blocked'],['no-speech','Nothing was heard'],['network','couldn’t connect']]){
  await listen(page)
  await page.evaluate(e=>window.speech.fail(e),error)
  await status(page,message)
  assert.equal(await page.getAttribute('#mic','aria-pressed'),'false')
 }
 // Without a joint, or in a possible emergency, there are no matches to open.
 await listen(page)
 await page.evaluate(()=>window.speech.say('my joints ache'))
 await page.locator('#joint:focus').waitFor()
 assert(await page.isHidden('.results'))
 await listen(page)
 await page.evaluate(()=>window.speech.say('my chest hurts'))
 await page.locator('#voiceStatus.urgent:focus').waitFor()
 assert(await page.isHidden('.results'))
 await page.close()
}
async function checkTyping(){
 const page=await open({viewport:{width:320,height:640},hasTouch:true,isMobile:true})
 const type=async text=>{await page.fill('#say',text);await page.press('#say','Enter')}
 await fits(page)
 await type('my joints ache')
 await status(page,'Which joint is it?')
 await page.tap('#voiceNext button')
 assert.match(await page.innerText('#jointNotice'),/Choose a joint/)
 assert(await page.locator('#joint:focus').count())
 // A concern that isn't usually listed for an area still appears, so it can be removed.
 await type("my knee pain is so bad I can't sleep")
 await status(page,'Filled in Knees')
 assert.deepEqual(await picked(page),['Joint discomfort','Sleep tracking'])
 assert(await page.isHidden('.results'))
 await fits(page)
 await page.locator('#finder').scrollIntoViewIfNeeded()
 await page.screenshot({path:'.cache/voice320.png'})
 await page.tap('#voiceNext button')
 await page.getByRole('button',{name:'Search sleep tracking separately'}).waitFor()
 await type('my chest hurts')
 await page.locator('#voiceStatus.urgent:focus').waitFor()
 assert.match(await page.innerText('#voiceStatus'),/Call 911/)
 assert.equal(await page.locator('#voiceNext button').count(),0)
 await page.route('**/api/interpret',r=>r.abort(),{times:1})
 await type('my hip hurts')
 await status(page,'Unable to reach')
 assert.equal(await page.inputValue('#say'),'my hip hurts')
 await page.tap('#understand')
 await status(page,'Filled in Hips')
 // Replies and quoted words are shown as text, never run as markup.
 const markup='<img src=x onerror="window.injected=1">'
 await page.route('**/api/interpret',r=>r.fulfill({json:{selections:[{region:'Knees',concerns:[],heard:[markup]}]}}))
 await type(markup)
 await status(page,markup)
 assert.equal(await page.evaluate(()=>window.injected),undefined)
 // Enlarged text shouldn't widen the page.
 await page.evaluate(()=>document.documentElement.style.fontSize='200%')
 await fits(page)
 await page.close()
}
async function checkUnsupported(){
 const page=await open({viewport:{width:390,height:800}},()=>{delete window.SpeechRecognition;delete window.webkitSpeechRecognition})
 assert(await page.isHidden('#mic'))
 assert.match(await page.innerText('#voice label'),/^Type it/)
 await page.click('#understand')
 await status(page,'Type what you need')
 await page.fill('#say','trouble gripping a pen')
 await page.click('#understand')
 await status(page,'Filled in Hands')
 await page.close()
}
async function checkApi(){
 const post=(body,type='application/json')=>fetch(home+'/api/interpret',{method:'POST',headers:{'Content-Type':type},body})
 const good=await post(JSON.stringify({text:'my knee hurts'}))
 assert.equal(good.headers.get('cache-control'),'no-store')
 assert.equal((await good.json()).selections[0].region,'Knees')
 assert.equal((await post('{')).status,400)
 assert.equal((await post('null')).status,400)
 assert.equal((await post(JSON.stringify({text:'x'}),'text/plain')).status,400)
 assert.equal((await fetch(home+'/api/interpret')).status,400)
 for(const path of ['/interpret.mjs','/safety.mjs','/api.mjs'])assert.equal((await fetch(home+path)).status,404,path)
}
try{
 const args=process.platform==='darwin'?['--use-angle=metal','--ignore-gpu-blocklist']:[]
 browser=await chromium.launch({channel:'msedge',headless:true,args}).catch(()=>chromium.launch({args}))
 await Promise.all([checkSpeaking(),checkTyping(),checkUnsupported(),checkApi()])
 assert.deepEqual(errors,[])
 console.log('Passed interpretation, emergencies, translator checks, speaking, typing and unsupported browsers')
}finally{await browser?.close();server.close()}

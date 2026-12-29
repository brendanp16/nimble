// Wraps the browser's speech recognition. Knows nothing about the finder.
const Recognition=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition
export const speechSupported=!!Recognition
const silence=2500,patience=8000
const problems={
 'not-allowed':'Microphone access is blocked. Allow it in your browser’s settings, or type instead.',
 'service-not-allowed':'Speech recognition is turned off in this browser. Type instead.',
 'audio-capture':'No microphone was found. Type instead.',
 network:'Speech recognition couldn’t connect. Try again, or type instead.'
}
const unheard='Nothing was heard. Try again, or type instead.'

// Some phones repeat the whole phrase in each new result, so keep the longest version.
export function joinResults(parts){
 const kept=[]
 for(const part of parts.map(x=>x.trim()).filter(Boolean)){
  const last=kept.at(-1)
  if(last&&part.toLowerCase().startsWith(last.toLowerCase()))kept[kept.length-1]=part
  else kept.push(part)
 }
 return kept.join(' ')
}

// Handlers: onText(text) as words arrive, onEnd(text) once, or onProblem(message) once.
export function createListener({onText,onEnd,onProblem}){
 let session
 async function start(){
  if(session)return
  const mine=session=new Recognition()
  let text='',problem='',timer
  // The matching rules are in English.
  mine.lang=/^en\b/i.test(navigator.language)?navigator.language:'en-US'
  mine.continuous=mine.interimResults=true
  const wait=ms=>{clearTimeout(timer);timer=setTimeout(()=>mine.stop(),ms)}
  mine.onresult=e=>{
   text=joinResults([...e.results].map(r=>r[0].transcript))
   if(session===mine)onText(text)
   wait(silence)
  }
  mine.onerror=e=>{if(e.error!=='no-speech')problem=problems[e.error]||unheard}
  mine.onend=()=>{
   clearTimeout(timer)
   if(session!==mine)return
   session=undefined
   if(text)onEnd(text)
   else onProblem(problem||unheard)
  }
  // Keep the audio on this device when the browser already can.
  try{
   if(await Recognition.available?.({langs:[mine.lang],processLocally:true})==='available')mine.processLocally=true
  }catch{}
  if(session!==mine)return
  try{
   mine.start()
   wait(patience)
  }catch{
   session=undefined
   onProblem(unheard)
  }
 }
 return {
  start,
  // Finish with what has been heard so far.
  stop:()=>session?.stop(),
  // Throw away what has been heard.
  cancel(){
   const old=session
   session=undefined
   old?.abort()
  }
 }
}

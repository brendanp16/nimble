import {match} from './engine.mjs'
import {interpret} from './interpret.mjs'

// Shared by the Next.js routes and the standalone server.
const endpoint=answer=>async req=>{
 const headers={'Cache-Control':'no-store'}
 try{
  if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))throw Error()
  const body=await req.text()
  if(body.length>12000)throw Error()
  return Response.json(await answer(JSON.parse(body)),{headers})
 }catch{return Response.json({question:'Please check your input.'},{status:400,headers})}
}

export const handleMatch=endpoint(({input,region='',concerns})=>{
 if(concerns===undefined)return match(input)
 if(typeof region!=='string'||!Array.isArray(concerns)||concerns.some(x=>typeof x!=='string'))throw Error()
 return match([region,...concerns].filter(Boolean).join(', '),{region,concerns})
})

// To add an AI translator, pass it here: interpret(text,{translate}).
export const handleInterpret=endpoint(({text})=>interpret(text))

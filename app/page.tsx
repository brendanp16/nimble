import {readFile} from 'node:fs/promises'
import {renderHome} from '../home.mjs'
import Script from 'next/script'

export default async function Home(){
 // Both entry points render the same static, project-owned markup.
 const markup=renderHome(await readFile('home.html','utf8'))
 return <>
  <div className="welcome" dangerouslySetInnerHTML={{__html:markup}}/>
  <Script type="module" src="/home.js"/>
 </>
}

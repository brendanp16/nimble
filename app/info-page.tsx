import Script from 'next/script'
import {renderInfoPage} from '../site-pages.mjs'

export default function InfoPage({path}:{path:string}){
 return <>
  <div className="welcome info-page" dangerouslySetInnerHTML={{__html:renderInfoPage(path)}}/>
  <Script type="module" src={path==='/how-it-works'?'/walkthrough.js':'/site-nav.js'}/>
 </>
}

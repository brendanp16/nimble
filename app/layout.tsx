import './globals.css'
export const metadata={title:'nimble',icons:{icon:'/nimble.svg'}}
export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="en"><body>{children}</body></html>
}

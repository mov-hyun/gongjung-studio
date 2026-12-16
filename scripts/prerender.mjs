import {readFile,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {createElement} from 'react'
import {renderToString} from 'react-dom/server'

// Render only the public, anonymous homepage. Each browser loads its private route after startup.
const server=await createServer({configFile:false,mode:'production',server:{middlewareMode:true,watch:null,hmr:false,ws:false},appType:'custom',optimizeDeps:{noDiscovery:true}})
try {
  const {App}=await server.ssrLoadModule('/src/main.tsx')
  const content=renderToString(createElement(App)).replace(/<link[^>]+\/>/g,'')
  const path='dist/index.html'
  const html=await readFile(path,'utf8')
  const slot='<div id="root"></div>'
  if(!html.includes(slot)||!content.includes('사건 접수하기')||!html.includes('/assets/app.js')||!html.includes('/assets/app.css'))throw Error('Homepage build is incomplete')
  await writeFile(path,html.replace(slot,()=>'<div id="root">'+content+'</div>'))
  console.log('Static homepage prepared.')
}finally{await server.close()}

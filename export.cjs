const puppeteer=require('puppeteer-core'),fs=require('fs')
;(async()=>{
 const browser=await puppeteer.launch({executablePath:require('./browser-path.cjs'),args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage()
 const src=require('esbuild').buildSync({stdin:{resolveDir:process.cwd(),contents:`
 import {makeJet} from './airframe.js'
 import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
 window.pack=async(id)=>{
 let {jet,fires,doors,flaps,stores}=makeJet(null,id)
 jet.name='CF-0'+(id+1)
 fires.forEach(o=>jet.remove(o))
 for(let i=0;i<2;i++){
  let side=i?'R':'L'
  for(let [o,name] of [[stores[i],'Store'],[doors[i],'Door']]) o.name=name+'_'+side
  stores[i].position.y=-1.07
 }
 flaps.forEach((o,i)=>o.name='Flap_'+(i<flaps.length/2?'L':'R')+(i%(flaps.length/2)))
 const data=await new GLTFExporter().parseAsync(jet,{binary:true})
 let bytes=new Uint8Array(data),s=''
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(s)
 }`},bundle:true,write:false}).outputFiles[0].text
 await page.addScriptTag({content:src})
 for(let id=0;id<4;id++){
 const data=Buffer.from(await page.evaluate(id=>pack(id),id),'base64')
 const json=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
 console.log(data.toString('ascii',0,4),data.length,json.meshes.length,json.images.length)
 fs.writeFileSync(['苍蛙','薄荷','涟漪','双生'][id]+'-CF0'+(id+1)+'.glb',data)
 }
 }finally{await browser.close()}
})()

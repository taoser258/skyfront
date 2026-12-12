
const p=require('puppeteer-core'),assert=require('node:assert/strict'),fs=require('fs')
;(async()=>{
 const b=await p.launch({executablePath:require('./browser-path.cjs'),args:['--enable-unsafe-swiftshader']})
 try{
 const t=await b.newPage(),errors=[]
 t.on('console',m=>{console.log(m.text());if(m.type()==='error')errors.push(m.text())})
 t.on('pageerror',e=>errors.push(e.message))
 await t.setViewport({width:1280,height:720})
 const src=require('esbuild').buildSync({stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {buildIslands} from './islands.js'
 let r=new T.WebGLRenderer({antialias:true}),cam=new T.PerspectiveCamera(61,16/9,.1,9500),s=new T.Scene()
 document.body.style.margin='0'
 document.body.appendChild(r.domElement)
 r.setSize(1280,720);r.setClearColor(0xb7d7df)
 const sun=new T.DirectionalLight(0xfff4de,2.5);sun.position.set(-6,12,-5)
 s.add(sun,new T.HemisphereLight(0xe9f3ff,0x90aaca,1.98))
 let start=performance.now(),land=buildIslands(r)
 s.add(land.root)
 console.log('generated',performance.now()-start)
 window.view=(x,y,z,tx,ty,tz)=>{
  cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);land.update(14,cam);r.render(s,cam)
  console.log('target',tx,tz,land.elevation(tx,tz),'calls',r.info.render.calls,'tris',r.info.render.triangles)
 }
 `},bundle:true,write:false}).outputFiles[0].text
 await t.addScriptTag({content:src})
 for(const [i,v] of [[0,485,0,0,0,-1350],[246,262,-1760,509,70,-2580],[1330,435,-2760,1620,120,-3920],[-80,510,-3810,360,125,-5110],[-680,350,-5150,-860,10,-6110]].entries()){
  await t.evaluate(args=>view(...args),v)
  await t.screenshot({path:'previews/island'+i+'.jpg',quality:95})
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()


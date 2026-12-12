
const p=require('puppeteer-core'),assert=require('node:assert/strict'),fs=require('fs'),{pathToFileURL}=require('url')
const {PNG}=require('pngjs')
;(async()=>{
 const browser=await p.launch({executablePath:require('./browser-path.cjs'),args:['--enable-unsafe-swiftshader']})
 try{
 const t=await browser.newPage(),errors=[]
 t.on('pageerror',e=>errors.push(e.message))
 t.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await t.setOfflineMode(true);await t.setViewport({width:1366,height:768})
 await t.evaluateOnNewDocument(()=>{
  let next,now=0
  window.requestAnimationFrame=f=>next=f
  HTMLAnchorElement.prototype.click=function(){window.photo=this.href.split(',')[1]}
  window.tick=(n)=>{
   const gl=document.querySelector('#view').getContext('webgl2')
   const draw=gl.drawElements,arrays=gl.drawArrays,inst=gl.drawElementsInstanced
   const unlessCapture=fn=>function(...args){if(gl.canvas.width===640)return fn.apply(gl,args)}
   gl.drawElements=unlessCapture(draw);gl.drawArrays=unlessCapture(arrays);gl.drawElementsInstanced=unlessCapture(inst)
   now=Math.max(now,performance.now())
   for(let i=0;i<n;i++){
    if(i===n-1){delete gl.drawElements;delete gl.drawArrays;delete gl.drawElementsInstanced}
    next(now+=50)
   }
  }
 })
 const hd=process.argv[2]==='hd',suffix=hd?'-hd':''
 await t.goto(pathToFileURL(hd?'苍穹前线-高清版.html':'苍穹前线.html').href)
 const run=(sel,n=1)=>t.evaluate(([sel,n])=>{if(sel)document.querySelector(sel).click();tick(n)},[sel,n])
 const shot=name=>t.screenshot({path:'previews/'+name+suffix+'.jpg',quality:94})
 await run('#next')
 await shot('islands-menu')
 for(let i=0;i<3;i++){
  await run('#plane'+(hd?3-i:i))
  if(hd)await t.waitForFunction(()=>document.querySelector('#detail').textContent==='HD 高清',{polling:100,timeout:7000})
  await run('#islandRoutes button:nth-child('+(1+i)+')')
  await run('#start')
  await t.keyboard.down('t')
  await run(null,12);await shot('voyage-start'+i)
  if(!i){
   await run(null,170);await shot('voyage-bridge')
   await run('#pause')
   await run('#panel button:nth-of-type(2)');await run('#savePic')
   await run('#photoBack');await run('#panel button');await t.keyboard.up('t');await t.keyboard.down('t')
  }
  await run(null,2700)
  await t.keyboard.up('t')
  await shot('voyage-finish'+i)
  const result=await t.$eval('#panel',el=>el.innerText)
  console.log(i,result.split('\n').slice(0,5),errors)
  assert.match(result,/全部收录/)
  assert.equal(await t.$$eval('#panel figure',els=>els.length),i?3:5)
  await run('#panel button')
  const bytes=Buffer.from(await t.evaluate(()=>window.photo),'base64')
  const img=PNG.sync.read(bytes)
  assert.equal(img.width,1500);assert.equal(img.height,1040)
  fs.writeFileSync('previews/voyage'+i+suffix+'.png',bytes)
  await run('#panel button:last-child')
 }
 await run('#records')
 const journal=await t.$eval('#panel',el=>el.innerText)
 assert.match(journal,/晴岚全景/)
 assert.equal(await t.$$eval('.journal-locations .seen',els=>els.length),5)
 assert.ok(await t.$$eval('.badge.earned',els=>els.length)>=3)
 await shot('flight-journal')
 await t.reload();await run('#records')
 assert.equal(await t.$$eval('.journal-locations .seen',els=>els.length),5)
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()


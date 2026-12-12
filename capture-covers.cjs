
const p=require('puppeteer-core'),fs=require('fs'),{pathToFileURL}=require('url')
;(async()=>{
 const browser=await p.launch({executablePath:require('./browser-path.cjs'),args:['--enable-unsafe-swiftshader']})
 try{
 const t=await browser.newPage()
 t.on('pageerror',console.error)
 await t.setOfflineMode(true);await t.setViewport({width:640,height:360})
 await t.evaluateOnNewDocument(()=>{
  let next,now=0
  window.requestAnimationFrame=f=>next=f
  window.tick=(frames)=>{
   const gl=document.querySelector('canvas').getContext('webgl2')
   gl.drawElements=gl.drawArrays=gl.drawElementsInstanced=()=>{}
   now=Math.max(now,performance.now())
   for(let i=0;i<frames;i++){
    if(i===frames-1){delete gl.drawElements;delete gl.drawArrays;delete gl.drawElementsInstanced}
    next(now+=50)
   }
   return gl.canvas.toDataURL('image/webp',.88).split(',')[1]
  }
 })
 await t.goto(pathToFileURL('苍穹前线-高清版.html').href)
 const run=(sel,n=1)=>t.evaluate(([sel,n])=>{if(sel)document.querySelector(sel).click();return tick(n)},[sel,n])
 const photo=async(dx,dy,zoom)=>{
  await run('#pause')
  await run('#panel button:nth-of-type(2)')
  await t.mouse.move(330,120);await t.mouse.down()
  await t.mouse.move(330+dx,120+dy);await t.mouse.up()
  await t.mouse.wheel({deltaY:zoom})
  const frame=await run()
  await run('#photoBack')
  return frame
 }
 fs.mkdirSync('covers',{recursive:true})
 for(let [idx,model] of [[0,0],[4,1],[5,2],[3,3],[1,2],[2,0]]){
  if(process.argv[2]!==undefined&&Number(process.argv[2])!==idx)continue
  await run('#missions');await run('[data-mode="'+idx+'"]')
  await run('#plane'+model)
  await t.waitForFunction(()=>document.querySelector('#detail').textContent==='HD 高清',{polling:50})
  await run('#start')
  let buffer
  if(idx===5){
   await t.keyboard.down('t');buffer=await run(null,414);await t.keyboard.up('t')
  }else if(idx===4){
   await t.keyboard.down('t');buffer=await run(null,16);await t.keyboard.up('t')
  }else if(idx===3){
   buffer=await run(null,26)
  }else if(idx===1){
   await t.keyboard.down('Shift');await run(null,16)
   buffer=await photo(-138,-34,-126)
   await t.keyboard.up('Shift')
  }else if(idx===0){
   await t.keyboard.down('e');await run(null,3);await t.keyboard.up('e');await run(null,8)
   buffer=await photo(-8,5,-80)
  }else{
   await run(null,24);buffer=await photo(277,18,26)
  }
  fs.writeFileSync('covers/mode'+idx+'.webp',Buffer.from(buffer,'base64'))
  if(idx>=3)await run('#pause')
  await run('#panel button:last-child')
  await run('#panel button:last-child')

 }
 }finally{await browser.close()}
})()


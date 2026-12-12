
const p=require('puppeteer-core'),assert=require('node:assert/strict'),{pathToFileURL}=require('url')
;(async()=>{
 const b=await p.launch({executablePath:require('./browser-path.cjs'),args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
 try{
 const t=await b.newPage(),errors=[]
 t.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 t.on('console',m=>{if(m.type()==='error'){console.log(m.text());errors.push(m.text())}})
 await t.setOfflineMode(true)
 await t.setViewport({width:1366,height:768})
 await t.evaluateOnNewDocument(()=>{
 let cb,now=0
 window.requestAnimationFrame=f=>cb=f
 window.tick=(n=1)=>{now=Math.max(now,performance.now());for(let i=0;i<n;i++)cb(now+=50)}
 const original=GainNode.prototype.connect
 GainNode.prototype.connect=function(dest,...args){
  if(dest===this.context.destination&&!window.analyser){
   window.analyser=this.context.createAnalyser()
   original.call(this,window.analyser)
  }
  return original.call(this,dest,...args)
 }
 window.db=()=>{const x=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(x);return Math.max(...x.map(Math.abs))}
 })
 await t.goto(pathToFileURL(process.argv[2]||'苍穹前线-高清版.html').href)
 const run=async(id,n=1)=>t.evaluate(({id,n})=>{if(id)document.querySelector(id).click();tick(n)},{id,n})
 const snap=async id=>t.screenshot({path:'previews/'+id+'.jpg',quality:95})
 await run('#sound')
 for(let i=0;i<4;i++){
  await run('#plane'+i)
  await t.waitForFunction(()=>document.querySelector('#detail').textContent==='HD 高清',{polling:100,timeout:8000})
  await run();await snap('hd'+i)
  if(i===0){
   await run('#bay',8);assert.equal(await t.$eval('#detail',el=>el.textContent),'结构预览')
   await run('#reset');await run('#detail');await snap('classic');await run('#detail')
  }
  await run('#start')
  await t.keyboard.down('Shift');await run(null,10);await snap('burn'+i)
  await new Promise(r=>setTimeout(r,300));console.log(i,'audio peak',await t.evaluate(()=>db()))
  await t.keyboard.up('Shift')
  await run('#pause');await run('#panel button:nth-of-type(2)')
  await t.mouse.move(690,350);await t.mouse.down();await t.mouse.move(568,340);await t.mouse.up();await run();await snap('side'+i)
  await new Promise(r=>setTimeout(r,250));console.log('paused',await t.evaluate(()=>db()))
  await run('#photoBack');await run('#panel button:last-child');await run('#panel button:last-child')
 }
 assert.deepEqual(errors,[]);console.log('HD ok')
 }finally{await b.close()}
})()


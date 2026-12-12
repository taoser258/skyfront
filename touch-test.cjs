
const p=require('puppeteer-core'),assert=require('node:assert/strict'),{pathToFileURL}=require('url')
;(async()=>{
 const b=await p.launch({executablePath:require('./browser-path.cjs'),args:['--enable-unsafe-swiftshader']})
 try{
 const page=await b.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message));await page.setOfflineMode(true)
 await page.evaluateOnNewDocument(()=>{
  let cb,now=0,speed,alt
  window.requestAnimationFrame=f=>cb=f
  const out=CanvasRenderingContext2D.prototype.fillText
  CanvasRenderingContext2D.prototype.fillText=function(msg,x,y,...rest){
   if(this.canvas.id==='hud'&&y===innerHeight/2+15){
    if(x<innerWidth/2)speed=+msg;else alt=+msg
   }
   out.call(this,msg,x,y,...rest)
  }
  window.step=n=>{
   now=Math.max(now,performance.now())
   const gl=document.querySelector('#view').getContext('webgl2')
   gl.drawElements=gl.drawArrays=()=>{}
   for(let i=0;i<n;i++){
    if(i===n-1){delete gl.drawArrays;delete gl.drawElements}
    cb(now+=50)
   }
   return {speed,alt}
  }
 })
 const cd=await page.createCDPSession()
 const touch=(type,...touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints})
 const sim=n=>page.evaluate(n=>step(n),n)
 for(const [width,height] of [[390,844],[844,390]]){
  await page.setViewport({width,height,isMobile:true,hasTouch:true})
  await page.goto(pathToFileURL('苍穹前线.html').href)
  await sim(2)
  await page.tap('#prev');await page.tap('#start')
  await sim(6)
  const btn=await page.$eval('#boost',el=>{const b=el.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,id:2}})
  const a={x:65,y:Math.round(height*.64),id:1},up={...a,y:a.y-48}
  await touch('touchStart',a)
  await touch('touchMove',up)
  await touch('touchStart',up,btn)
  const boosted=await sim(14)
  assert.ok(boosted.alt>2410&&boosted.speed>480,JSON.stringify(boosted))
  await touch('touchEnd',up)
  await touch('touchEnd')
  await page.tap('#touchLevel')
  await sim(40)
  const h1=await sim(5),h2=await sim(30)
  assert.ok(Math.abs(h1.alt-h2.alt)<2&&h2.speed<380)
  await page.tap('#touchCamera')
  assert.equal(await page.$eval('#touchCamera',el=>el.innerText),'外观')
  await sim(2)
  await page.screenshot({path:'previews/touch'+width+'.jpg',quality:93})
  await page.tap('#pause')
  assert.ok(await page.$eval('#panel',el=>el.innerText.includes('继续飞行')))
  console.log(width,boosted,h2)
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()


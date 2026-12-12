const p=require('puppeteer-core'),assert=require('node:assert/strict'),{pathToFileURL}=require('url')
;(async()=>{
 const b=await p.launch({executablePath:require('./browser-path.cjs'),args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
 const t=await b.newPage(),errors=[]
 t.on('pageerror',e=>errors.push(e.message))
 await t.setViewport({width:1280,height:800})
 await t.evaluateOnNewDocument(()=>{
 let next,now=performance.now(),fields={}
 const draw=CanvasRenderingContext2D.prototype.fillText
 CanvasRenderingContext2D.prototype.fillText=function(msg,x,y,...args){
 if(this.canvas.id==='hud')fields[x+','+y]=String(msg)
 return draw.call(this,msg,x,y,...args)
 }
 window.requestAnimationFrame=f=>next=f
 window.sync=()=>now=performance.now();window.step=(n,fps)=>{
 for(let i=0;i<n;i++)next(now+=1000/fps)
 return [fields['640,38'],fields['400,415'],fields['880,415'],!!document.pointerLockElement]
 }
 })
 const frame=(n,f)=>t.evaluate((n,f)=>step(n,f),n,f)
 for(let fps of [30,60,120]){
 await t.goto(pathToFileURL('苍穹前线.html').href)
 await t.evaluate(()=>{step(1,60);const gl=document.querySelector('canvas').getContext('webgl2');gl.drawElements=gl.drawArrays=()=>{}})
 await t.click('#prev')
 await t.click('#start')
 await new Promise(r=>setTimeout(r,120))
 await t.evaluate(()=>sync());await frame(3,fps)
 await t.keyboard.down('w')
 await t.evaluate(()=>document.querySelector('#view').dispatchEvent(new MouseEvent('mousemove',{movementX:100,movementY:100})))
 const data=await frame(fps,fps)
 console.log(fps,data)
 assert.match(data[0],/010°/)
 assert.ok(+data[1]>420&&+data[2]>2410)
 await t.keyboard.up('w')
 await t.keyboard.down('d')
 await t.keyboard.down('q')
 await t.mouse.move(680,440,{steps:4})
 const turned=await frame(fps/2,fps)
 console.log('combined',turned)
 assert.notEqual(data[0],turned[0])
 await t.keyboard.up('d');await t.keyboard.up('q')
 await t.keyboard.press('p')
 assert.ok(await t.evaluate(()=>!document.querySelector('#overlay').hidden))
 await t.click('#panel button')
 await new Promise(r=>setTimeout(r,100))
 console.log('resume',await frame(2,fps))
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()



const p=require('puppeteer-core'),assert=require('node:assert/strict'),{pathToFileURL}=require('url')
;(async()=>{
 const b=await p.launch({executablePath:require('./browser-path.cjs'),args:['--enable-unsafe-swiftshader']})
 try {
 const t=await b.newPage(),errors=[]
 t.on('pageerror',e=>errors.push(e.message))
 await t.setOfflineMode(true);await t.setViewport({width:1280,height:800})
 await t.evaluateOnNewDocument(()=>{
  let cb,now=0,bank,alt,look
  window.requestAnimationFrame=f=>cb=f
  const print=CanvasRenderingContext2D.prototype.fillText
  CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...r){
   if(String(text).startsWith('坡度 '))bank=parseInt(text.slice(3))
   if(String(text).startsWith('自由观察'))look=true
   if(x===880&&y===415)alt=+text
   print.call(this,text,x,y,...r)
  }
  window.sim=(n)=>{
   const gl=document.querySelector('#view').getContext('webgl2')
   now=Math.max(now,performance.now())
   gl.drawElements=gl.drawArrays=()=>{}
   for(let i=0;i<n;i++){
    if(i===n-1){delete gl.drawElements;delete gl.drawArrays}
    bank=0;look=false;cb(now+=50)
   }
   return {bank,alt,look}
  }
 })
 const k=t.keyboard,sim=n=>t.evaluate(n=>sim(n),n)
 const move=(x,y)=>t.evaluate(([x,y])=>document.querySelector('#view').dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y})),[x,y])
 for(let hd of [false,true]){
  await t.goto(pathToFileURL(hd?'苍穹前线-高清版.html':'苍穹前线.html').href)
  await t.evaluate(()=>{document.querySelector('#plane3').click();document.querySelector('#prev').click()})
  if(hd)await t.waitForFunction(()=>document.querySelector('#detail').textContent==='HD 高清',{polling:100})
  await t.evaluate(()=>document.querySelector('#start').click())
  await sim(2)
  await k.down('q');await sim(6);await k.up('q')
  let a=await sim(20),b=await sim(120)
  console.log({hd,a,b});assert.ok(a.bank>45&&a.bank===b.bank)
  await k.press('c');await move(320,-110)
  assert.ok((await sim(80)).look)
  await k.press('c');assert.equal((await sim(30)).bank,a.bank)
  await move(40,55);let held=await sim(25);assert.ok(held.bank>45);assert.equal((await sim(120)).bank,held.bank)
  await k.down('x');assert.equal((await sim(40)).bank,0);await k.up('x')
  await k.down('ArrowUp');await sim(27);await k.up('ArrowUp')
  let upper=await sim(920);console.log('ceiling',upper);assert.equal(upper.alt,5600)
  await k.down('ArrowUp');await sim(15);await k.up('ArrowUp')
  assert.ok(Math.abs((await sim(60)).bank)>165)
  await k.down('x');await sim(40);await k.up('x')
  await k.down('ArrowDown');await sim(26);await k.up('ArrowDown')
  let lower=await sim(1500);console.log('lower',lower);assert.equal(lower.alt,50)
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()


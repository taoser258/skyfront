const p=require('puppeteer-core'),assert=require('node:assert/strict'),{pathToFileURL}=require('url')
;(async()=>{
 const b=await p.launch({executablePath:require('./browser-path.cjs'),args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
 const t=await b.newPage(),errors=[]
 t.on('pageerror',e=>errors.push(e.message))
 await t.setViewport({width:1280,height:800})
 await t.evaluateOnNewDocument(()=>{
 let next,now=performance.now()
 window.requestAnimationFrame=f=>next=f
 window.tick=(n=1)=>{now=Math.max(now,performance.now());for(let j=0;j<n;j++)next(now+=50)}
 })
 await t.goto(pathToFileURL('苍穹前线.html').href)
 await t.evaluate(()=>tick())
 const run=async (s)=>t.evaluate(s)
 await run(()=>{document.querySelectorAll('.card')[1].click();document.querySelector('#start').click();tick(2)})
 await t.keyboard.down('t');await t.keyboard.down('f');await t.keyboard.down('j')
 await run(()=>{const gl=document.querySelector('canvas').getContext('webgl2');gl.drawElements=gl.drawArrays=()=>{};tick(1200)})
 let results=await run(()=>document.querySelector('#panel').innerText)
 console.log(results,errors)
 assert.ok(results.includes('空域已清空'))
 await run(()=>{document.querySelector('#panel button:last-child').click();document.querySelector('#prev').click();document.querySelector('#start').click()})
 await t.keyboard.up('t');await t.keyboard.down('t')
 await run(()=>{tick(400);document.querySelector('#pause').click();document.querySelector('#panel button:last-child').click()})
 const survey=await run(()=>document.querySelector('#panel').innerText)
 console.log(survey)
 assert.match(survey,/穿越飞行环\s+[1-9]/)
 await run(()=>{document.querySelector('#panel button:last-child').click();document.querySelector('#prev').click();document.querySelector('#start').click();tick(1300)})
 const survival=await run(()=>document.querySelector('#panel').innerText)
 console.log(survival,errors)
 assert.match(survival,/战机受损/)
 assert.equal(errors.length,0)
 }finally{await b.close()}
})()

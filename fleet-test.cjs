
const p=require('puppeteer-core'),assert=require('node:assert/strict'),{pathToFileURL}=require('url')
;(async()=>{
 const b=await p.launch({executablePath:require('./browser-path.cjs'),args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
 const t=await b.newPage(),errors=[]
 t.on('pageerror',e=>errors.push(e.message))
 t.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await t.setViewport({width:1366,height:768})
 await t.evaluateOnNewDocument(()=>{
 let cb,now=0
 window.requestAnimationFrame=f=>cb=f
 window.tick=(n=1)=>{now=Math.max(now,performance.now());for(let i=0;i<n;i++)cb(now+=40)}
 })
 await t.goto(pathToFileURL('苍穹前线.html').href)
 const shot=async(name,n=1)=>{
 await t.evaluate(n=>tick(n),n);await t.screenshot({path:'previews/'+name+'.jpg',quality:95})
 }
 await t.evaluate(()=>document.querySelector('#sound').click())
 for(let i of [0,1,2,3]){
 await t.evaluate(i=>document.querySelector('#plane'+i).click(),i)
 await shot('fleet'+i)
 await t.evaluate(()=>document.querySelector('#start').click())
 await shot('flight'+i,3)
 if(i===3){
 await t.keyboard.down('t');await t.keyboard.down('f')
 await shot('launch',7);await t.keyboard.up('f')
 await shot('flight-smoke',8);await shot('hit',15)
 await t.keyboard.down('j');await shot('tracer',7);await t.keyboard.up('j');await t.keyboard.up('t')
 }
 await t.keyboard.press('p')
 await t.evaluate(()=>{document.querySelector('#panel button:last-child').click();document.querySelector('#panel button:last-child').click()})
 }
 assert.deepEqual(errors,[]);console.log('fleet ok')
 }finally{await b.close()}
})()



const p=require('puppeteer-core'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await p.launch({executablePath:require('./browser-path.cjs'),args:['--enable-unsafe-swiftshader']})
 try{
  const t=await browser.newPage(),errors=[]
  t.on('pageerror',e=>{errors.push(e.message);console.log(e)})
  t.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(-350))}})
  await t.setOfflineMode(true)
  await t.setViewport({width:1366,height:768})
  await t.evaluateOnNewDocument(()=>{
   let frame,now=0
   window.requestAnimationFrame=f=>frame=f
   window.step=()=>{now=Math.max(now,performance.now());frame(now+=50)}
  })
  const run=(sel)=>t.evaluate(sel=>{if(sel)document.querySelector(sel).click();step()},sel)
  const shot=id=>t.screenshot({path:'previews/'+id+'.jpg',quality:95})
  for(const hd of [false,true]){
   const target=pathToFileURL(hd?'苍穹前线-高清版.html':'苍穹前线.html').href
   await t.goto(target);await run('#paint')
   for(const i of [0,1,2,3]){
    await run('#plane'+i)
    if(hd)await t.waitForFunction(()=>document.querySelector('#detail').textContent==='HD 高清',{polling:100,timeout:7000})
    for(const k of i===3?[0,1,2,3,4,5]:[i+1]){
     await run('#palette button:nth-child('+(k+1)+')')
     await shot((hd?'lacquer':'paint')+i+'-'+k)
    }
   }
   await run('#paintDone')
   assert.equal(await t.$eval('footer',el=>el.hidden),false)
   await t.reload()
   await run('#paint')
   assert.equal(await t.$eval('#palette button[aria-pressed=true]',el=>el.textContent),'丹顶')
   await run('#plane3')
   assert.equal(await t.$eval('#palette button[aria-pressed=true]',el=>el.textContent),'星轨')
   await t.keyboard.press('Escape')
   assert.equal(await t.$eval('#paintBar',el=>el.hidden),true)
   console.log(hd?'HD':'Lite','palette, persistence OK')
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()


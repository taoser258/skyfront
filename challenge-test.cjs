
const fs=require('node:fs'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const p=require('puppeteer-core')
const {PNG}=require('pngjs')

;(async()=>{
 const {packCard,unpackCard,validTrace}=await import('./challenge.mjs')
 // PNG produced by race-test.cjs in another browser profile.
 const coastal=process.argv.includes('--coast')
 const card=coastal?'previews/coast-record.png':'previews/record.png'
 const file=fs.readFileSync(card)
 const record=unpackCard(file)
 const decoded=PNG.sync.read(file)
 assert.equal(decoded.width,1200)
 assert.equal(record.hits,12)
 const plain=PNG.sync.write(decoded)
 assert.throws(()=>unpackCard(plain),/没有挑战轨迹/)
 assert.throws(()=>unpackCard(file.subarray(0,file.length-21)),/损坏/)
 const corrupt=file.slice().map((v,i)=>i===file.length-20?v^32:v)
 assert.throws(()=>unpackCard(corrupt),/损坏/)
 for(const prop of [{model:4},{total:0},{splits:[]},{hits:0},{samples:[[0]]},{samples:record.samples.map((a,i)=>i===5?[1,1,1,1,1,0,0,0]:a)}]){
  assert.throws(()=>packCard(plain,{...record,...prop}))
 }
 assert(!validTrace({total:52,model:-1,splits:[...record.splits],samples:record.samples}))
 const browser=await p.launch({executablePath:require('./browser-path.cjs'),args:['--enable-unsafe-swiftshader']})
 try{
  for(const hd of [false,true]){
   const page=await browser.newPage(),errors=[]
   await page.setViewport({width:1366,height:768})
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await page.evaluateOnNewDocument(()=>{
    let frame,now=0
    window.requestAnimationFrame=f=>frame=f
    window.framesForTest=(count=1)=>{
     now=Math.max(now,performance.now())
     const gl=document.querySelector('canvas').getContext('webgl2')
     gl.drawElements=gl.drawArrays=gl.drawElementsInstanced=()=>{}
     for(let i=0;i<count;i++){
      if(i===count-1){delete gl.drawArrays;delete gl.drawElements;delete gl.drawElementsInstanced}
      frame(now+=50)
     }
    }
   })
   await page.setOfflineMode(true)
   await page.goto(pathToFileURL(hd?'苍穹前线-高清版.html':'苍穹前线.html').href)
   const run=async(sel,n=1)=>page.evaluate(([sel,n])=>{if(sel)document.querySelector(sel).click();framesForTest(n)},[sel,n])
   const shot=async name=>page.screenshot({path:'previews/'+(coastal?'coast-':'')+name+(hd?'-hd':'')+'.jpg',quality:94})
   const wait=txt=>page.waitForFunction(s=>document.querySelector('#panel').innerText.includes(s),{polling:60,timeout:4000},txt)
   await run('#raceLink')
   await run('#duel')
   await page.$eval('#cardFile',el=>{
    const data=new DataTransfer()
    data.items.add(new File(['123'],'fake.png'))
    el.files=data.files
    el.dispatchEvent(new Event('change'))
   })
   await wait('没有挑战轨迹')
   await run('#panel button:last-child')
   await run('#plane1')
   if(hd)await page.waitForFunction(()=>document.querySelector('#detail').textContent==='HD 高清',{polling:50})
   await run('#duel')
   const picker=await page.$('#cardFile')
   await picker.uploadFile(card)
   await wait('选择这条航线')
   await shot('challenge-import')
   await run('#panel button')
   assert.match(await page.$eval('#start',el=>el.innerText),/迎战好友/)
   assert.equal(await page.$eval('#mode',el=>el.textContent),coastal?'群岛竞速':'落日竞速')
   await shot('challenge-ready')
   await run('#start')
   await page.keyboard.down('s')
   await run(null,60)
   await shot('challenge-live')
   await page.keyboard.up('s')
   await page.keyboard.down('t')
   await run(null,1450)
   await wait('练习完赛')
   assert.match(await page.$eval('#panel',el=>el.innerText),/对手 · 苍蛙/)
   assert.equal(await page.evaluate(idx=>localStorage.getItem('skyRace-v1-'+idx),record.course),null)
   await run('#panel button:last-child')
   await run('#duel')
   await run('#panel button:nth-of-type(3)')
   assert.match(await page.$eval('#start',el=>el.innerText),/开始竞速/)
   assert.deepEqual(errors,[])
   await page.close()
   console.log(hd?'HD':'Lite','offline import, challenge, practice and removal OK')
  }
 }finally{await browser.close()}
})()


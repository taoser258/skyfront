
const {readFileSync}=require('node:fs')
const p=require('puppeteer-core'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await p.launch({executablePath:require('./browser-path.cjs'),args:['--enable-unsafe-swiftshader']})
 try{
  for(let i=0;i<2;i++){
   const page=await browser.newPage(),errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.setOfflineMode(true)
   await page.setViewport(i?{width:1366,height:768}:{width:390,height:844,isMobile:true,hasTouch:true})
   await page.evaluateOnNewDocument(()=>{
    let cb,now=0
    window.requestAnimationFrame=f=>cb=f
    window.advance=()=>{now=Math.max(now,performance.now());cb(now+=50)}
   })
   const file=process.argv[2+i]||['苍穹前线.html','苍穹前线-高清版.html'][i]
   await page.goto(pathToFileURL(file).href)
   if(i)await page.waitForFunction(()=>document.querySelector('#detail').textContent==='HD 高清',{polling:90})
   const play=async sel=>page.evaluate(s=>{if(s)document.querySelector(s).click();advance()},sel)
   await play('#missions')
   await page.screenshot({path:'previews/board-final'+i+'.jpg',quality:94})
   await play('[data-mode="5"]')
   await page.screenshot({path:'previews/coast-menu'+i+'.jpg',quality:94})
   // All three original PNGs are passed through real drag events, no host paths exposed.
   for(let j=0;j<3;j++){
    const data=readFileSync('previews/coast-record'+(j||'')+'.png').toString('base64')
    await page.evaluate(raw=>{
     const transfer=new DataTransfer()
     transfer.items.add(new File([Uint8Array.from(atob(raw),c=>c.charCodeAt(0))],'friend.png',{type:'image/png'}))
     window.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer}))
    },data)
    await page.waitForFunction(()=>!document.querySelector('#overlay').hidden,{polling:40,timeout:4000})
    await play('#panel button')
    assert.equal(await page.$eval('#routes .active b',el=>el.innerText),['双塔海峡','追风山脊','星湾俯冲'][j])
    assert.match(await page.$eval('#start',el=>el.innerText),/迎战好友/)
   }
   await play('#start')
   await page.screenshot({path:'previews/coast-open'+i+'.jpg',quality:96})
   await play('#pause')
   assert.match(await page.$eval('#panel',el=>el.innerText),/星湾俯冲/)
   assert.deepEqual(errors,[])
   await page.close()
   console.log(i?'HD':'Lite','all 3 challenge drops OK')
  }
 }finally{await browser.close()}
})()

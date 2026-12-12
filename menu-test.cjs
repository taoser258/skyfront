
const p=require('puppeteer-core'),assert=require('node:assert/strict'),{pathToFileURL}=require('url')
;(async()=>{
 const b=await p.launch({executablePath:require('./browser-path.cjs'),args:['--enable-unsafe-swiftshader']})
 try{
  const t=await b.newPage(),errors=[]
  t.on('pageerror',e=>errors.push(e.message))
  await t.setOfflineMode(true)
  await t.evaluateOnNewDocument(()=>{window.requestAnimationFrame=()=>0})
  for(const [width,height] of [[1366,768],[844,390],[390,844],[360,740],[1024,768]]){
   await t.setViewport({width,height})
   await t.goto(pathToFileURL('苍穹前线.html').href)
   await t.click('#missions')
   await t.waitForSelector('.route-option')
   const titles=await t.$$eval('.route-option',els=>els.map(e=>e.dataset.mode))
   assert.deepEqual(titles,['0','4','5','3','1','2'])
   assert.equal(await t.evaluate(async()=>{
    const images=Array.from(document.querySelectorAll('.route-option img'))
    await Promise.all(images.map(img=>img.decode()))
    return images.every(img=>img.naturalWidth===640)
   }),true)
   await t.click('[data-mode="4"]')
   assert.equal(await t.$eval('#mode',el=>el.textContent),'海岛巡礼')
   const modes=[]
   for(let i=0;i<6;i++){
    modes.push(await t.$eval('#mode',el=>el.textContent))
    await t.click('#next')
   }
   assert.equal(new Set(modes).size,6)
   assert.equal(await t.$eval('#mode',el=>el.textContent),modes[0])
   for(const id of ['start','mode','prev','next','plane0','plane3','missions','records','guide','raceLink']){
    const hit=await t.$eval('#'+id,el=>{
     const box=el.getBoundingClientRect()
     return el.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))
    })
    assert.ok(hit,width+'x'+height+' clipped '+id)
   }
   console.log(width,height,'OK')
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()


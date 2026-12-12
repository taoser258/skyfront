
const p=require('puppeteer-core'),fs=require('fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('url')
;(async()=>{
 const coastal=process.argv.includes('--coast')
 const b=await p.launch({executablePath:require('./browser-path.cjs'),args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
 const t=await b.newPage(),errors=[]
 t.on('console',m=>console.log(m.text()));t.on('pageerror',e=>errors.push(e.message))
 await t.setOfflineMode(true)
 await t.setViewport({width:1366,height:768})
 await t.evaluateOnNewDocument(()=>{
 let cb,now=0
 window.requestAnimationFrame=f=>cb=f
 window.tick=(n=1)=>{
  now=Math.max(now,performance.now())
  const gl=document.querySelector('canvas').getContext('webgl2')
  if(n>10)gl.drawElements=gl.drawArrays=gl.drawElementsInstanced=()=>{}
  for(let i=0;i<n;i++)cb(now+=50)
  delete gl.drawElements;delete gl.drawArrays;delete gl.drawElementsInstanced
 }
 // When a gate is outside the camera, steer using the same edge arrow a pilot sees.
 const turn=CanvasRenderingContext2D.prototype.rotate
 CanvasRenderingContext2D.prototype.rotate=function(a){
  if(this.canvas.id==='hud'&&Math.abs(this.getTransform().e-683)>0.01)window.aim=[485*Math.cos(a),300*Math.sin(a),400]
  return turn.call(this,a)
 }
 const original=CanvasRenderingContext2D.prototype.fillText
 CanvasRenderingContext2D.prototype.fillText=function(v,x,y,...args){
  if(this.canvas.id==='hud'&&/^\d+ m$/.test(v)){
   const d=parseInt(v)
   window.aim=[x-683,y-384-Math.min(63,Math.max(18,9400/(d+22)))-18,d]
  }
  return original.call(this,v,x,y,...args)
 }
 window.flyRoute=()=>{
  const gl=document.querySelector('canvas').getContext('webgl2')
  gl.drawElements=gl.drawArrays=gl.drawElementsInstanced=()=>{}
  for(let i=0;i<1550&&document.querySelector('#overlay').hidden;i++){
   const [x,y,d]=window.aim||[0,0,0]
   if(d>105)document.querySelector('#view').dispatchEvent(new MouseEvent('mousemove',{movementX:Math.round(x*.16),movementY:Math.round((3450/(d+26)-y)*.2)}))
   cb(now+=50)
  }
  delete gl.drawElements;delete gl.drawArrays;delete gl.drawElementsInstanced
  return document.querySelector('#panel').innerText
 }
 HTMLAnchorElement.prototype.click=function(){window.pic=this.href.split(',')[1]}
 })
 await t.goto(pathToFileURL(process.argv[2]||'苍穹前线.html').href)
 await t.evaluate(coast=>{tick();if(coast){document.querySelector('#missions').click();document.querySelector('[data-mode="5"]').click()}else document.querySelector('#raceLink').click()},coastal)
 const act=async(sel,n=1)=>t.evaluate((sel,n)=>{if(sel)document.querySelector(sel).click();tick(n);return document.querySelector('#panel').innerText},sel,n)
 const snap=name=>t.screenshot({path:'previews/'+(coastal?'coast-':'')+name+'.jpg',quality:95})
 const save=async name=>fs.writeFileSync('previews/'+(coastal?'coast-':'')+name+'.png',Buffer.from(await t.evaluate(()=>window.pic),'base64'))
 await snap('race-menu')
 await act('#start',4);await snap('race')
 await act('#pause');await act('#panel button:nth-of-type(2)');await act('#savePic');await save('photo')
 await act('#photoBack');await act('#panel button')
 for(let j=0;j<3;j++){
  if(j){await act('#routes button:nth-child('+(j+1)+')');await act('#start')}
  const result=await t.evaluate(()=>flyRoute());console.log(result.slice(0,86))
  assert.match(result,/个人纪录/)
  assert.equal(await t.$$eval('.gates svg',a=>a.length),12)
  assert.equal(await t.$$eval('.sections div',a=>a.length),3)
  if(!j)await snap('result')
  assert.match(result,/穿环 \/ 完美穿心\s+12 \/ /)
  if(!j||coastal){await act('#panel button:nth-of-type(2)');await save(j?'record'+j:'record')}
  await act('#panel button',95)
  await act(null)
  if(!j)await snap('ghost')
  await t.keyboard.down('t')
  if(coastal&&j===0){
   await act(null,320);await act(null);await snap('bridge')
  }
  const practice=await act(null,1600)
  console.log(practice)
  assert.match(practice,/练习完赛/)
  await t.keyboard.up('t')
  await act('#panel button:last-child')
 }
 if(coastal){
  await act('#routes button:first-child')
  const stored=await t.evaluate(()=>localStorage.getItem('skyRace-v1-3'))
  await act('#start')
  await t.keyboard.down('ArrowDown')
  // Release after pitching down. Holding this key indefinitely flies a full loop.
  await act(null,24)
  await t.keyboard.up('ArrowDown')
  const impact=await act(null,80)
  assert.equal(await t.$eval('#overlay',el=>el.hidden),false)
  assert.match(impact,/净空不足/)
  assert.doesNotMatch(impact,/保存好友挑战卡/)
  assert.equal(await t.evaluate(()=>localStorage.getItem('skyRace-v1-3')),stored)
  await act('#panel button:last-child')
 }
 await act('#records')
 assert.equal(await t.$$eval('.journal-courses strong',els=>els.filter(e=>e.innerText!=='暂无纪录').length),3)
 assert.equal(await t.evaluate(()=>JSON.parse(localStorage['skyJournal-1']).clean),3)
 assert.deepEqual(errors,[]);console.log('race ok')
 }finally{await b.close()}
})()


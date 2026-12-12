
const p=require('puppeteer-core'),assert=require('node:assert/strict')
;(async()=>{
let b=await p.launch({executablePath:require('./browser-path.cjs'),args:['--enable-unsafe-swiftshader']})
try{let t=await b.newPage(),errors=[]
t.on('pageerror',e=>errors.push(e.message));t.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await t.setOfflineMode(true);await t.setViewport({width:1366,height:768})
await t.goto(require('url').pathToFileURL('苍穹前线-高清版.html').href)
await t.click('#plane3');await t.waitForFunction(()=>document.querySelector('#detail').textContent==='HD 高清')
await t.click('#cockpit')
for(let key of ['hd','lite']){
 if(key==='lite'){await t.click('#detail');await t.click('#reset');await t.click('#cockpit')}
 for(let i=0;i<2;i++){
 if(i){await t.mouse.move(700,300);await t.mouse.down();await t.mouse.move(720,412);await t.mouse.up()}
 await new Promise(r=>setTimeout(r,340))
 await t.screenshot({path:'previews/'+process.argv[2]+key+i+'.jpg',quality:96,clip:{x:310,y:100,width:816,height:415}})
 }
}
assert.deepEqual(errors,[])
}finally{await b.close()}
})()


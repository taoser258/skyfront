const p=require('puppeteer-core')
;(async()=>{
let b=await p.launch({executablePath:require('./browser-path.cjs'),args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{let t=await b.newPage()
t.on('pageerror',console.error);t.on('console',m=>console.log(m.text()))
await t.setViewport({width:1366,height:768})
await t.goto(require('url').pathToFileURL('苍穹前线.html').href)
let shot=async k=>{await new Promise(r=>setTimeout(r,1100));await t.screenshot({path:k+'.jpg',quality:94})}
await shot('home')
for(let id of process.argv.slice(2)){
 if(id==='portrait')await t.setViewport({width:390,height:844,isMobile:true,hasTouch:true})
 else if(id==='seat')await t.keyboard.press('v')
 else if(id==='boosting')await t.keyboard.down('Shift')
 else await t.click('#'+id)
 await shot(id)
}
}finally{await b.close()}
})()


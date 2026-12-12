
const fs=require("fs")
const sky='data:image/jpeg;base64,'+fs.readFileSync('sky.jpg').toString('base64')
const covers=Array.from({length:6},(_,i)=>"data:image/webp;base64,"+fs.readFileSync("covers/mode"+i+".webp").toString("base64"))
const html=fs.readFileSync('index.html','utf8').replaceAll('\r\n','\n').replace('sky.jpg',sky)
const read=file=>fs.readFileSync(file,'utf8').replaceAll('\r\n','\n')
for(const hd of [false,true]){
 const js=require('esbuild').buildSync({entryPoints:['main.js'],bundle:true,write:false,minify:true,define:{COVERS:JSON.stringify(covers),SKY:JSON.stringify(sky),HD:String(hd)}}).outputFiles[0].text
 if(!hd)fs.writeFileSync('bundle.js',js)
 const assets=hd?[...'abcd'].map((id,i)=>'<script type="application/octet-stream" id="body-'+i+'">'+fs.readFileSync('reuse/jets/jet-'+id+'.glb').toString('base64')+'</script>').join(''):''
 const licenses=read('NOTICE.md')+'\n'+read('LICENSE')+'\n'+read('node_modules/three/LICENSE')+(hd?read('reuse/meshoptimizer-LICENSE.md'):'')
 const page=html.replace('<script src="bundle.js"></script>',()=>assets+'<!--\n'+licenses+'\n--><script>'+js.replaceAll('</script','<\\/script')+'</script>')
 fs.writeFileSync(hd?'苍穹前线-高清版.html':'苍穹前线.html',page)
 fs.mkdirSync('play',{recursive:true})
 fs.writeFileSync(hd?'play/skyfront-hd.html':'play/skyfront.html',page)
}


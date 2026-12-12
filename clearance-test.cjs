
const assert=require('node:assert/strict')
const entry="export * from './islands.js'; export * from './coast-race.js'"
const src=require('esbuild').buildSync({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,write:false,format:'cjs',platform:'node'}).outputFiles[0].text
const mod={}
new Function('module','require',src)(mod,require)
const {buildIslands,tracks,surface}=mod.exports,land=buildIslands()
for(let t of tracks){
 const a=[t.origin,...t.path]
 let smallest=Infinity
 for(let i=0;i<t.path.length;i++){
  const [x,y]=t.path[i]
  for(let j=0;j<=160;j++){
   const u=j/160,tx=a[i][0]*(1-u)+u*x,ty=a[i][1]*(1-u)+u*y,tz=t.origin[2]-(i+u)*395
   smallest=Math.min(smallest,ty-surface(land,tx,tz))
  }
 }
 console.log(t.name,'clearance',smallest)
 assert.ok(smallest>t.radius+8,t.name)
}

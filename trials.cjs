
const fs=require('node:fs')
const path=require('node:path')
const {PNG}=require('pngjs')
const assert=require('node:assert/strict')
;(async()=>{
 const {unpackCard}=await import('./challenge.mjs')
 const root=path.join(__dirname,'试飞挑战卡')
 fs.mkdirSync(root,{recursive:true})
 const list=['# 群岛试飞挑战','','把下列 PNG 原文件拖进本版机库，选择对应航线后开始竞速。也可以点「任务 → 群岛竞速 → 好友挑战」选择文件。','','这些是自动测试根据画面提示模拟鼠标操作生成的基准航迹。没有使用 T 跟随。成绩用于练习比较。','','| 航线 | 用时 | 穿环 | 穿心 |','| --- | --- | --- | --- |']
 for(const [i,name] of ['双塔海峡','追风山脊','星湾俯冲'].entries()){
  const bytes=fs.readFileSync(path.join(__dirname,'previews','coast-record'+(i||'')+'.png'))
  const record=unpackCard(bytes)
  const decoded=PNG.sync.read(bytes)
  assert.equal(decoded.width,1200)
  assert.equal(decoded.height,675)
  assert.equal(record.course,3+i)
  assert.equal(record.hits,12)
  const out='0'+(i+1)+'-'+name+'.png'
  fs.writeFileSync(path.join(root,out),bytes)
  list.push('| ['+name+']('+out+') | '+record.total.toFixed(2)+' 秒 | '+record.hits+' | '+record.perfect+' |')
 }
 fs.writeFileSync(path.join(root,'挑战说明.md'),list.join('\n')+'\n')
 console.log(list.slice(-3).join('\n'))
})()

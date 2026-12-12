
import {landmarks} from './landmarks.js'

const storageKey='skyJournal-1'
const safe=n=>Number.isSafeInteger(n)&&n>=0&&n<1e10?n:0
const flags=(n,len)=>Array.from({length:len},(_,i)=>(safe(n)>>i)&1)
function load(){
 let raw={}
 try{raw=JSON.parse(localStorage[storageKey]||'{}')||{}}catch{}
 const state={planes:0,places:0,sorties:0,meters:0,seconds:0,peak:0,clean:0,duels:0,perfect:0,shots:0,visits:0}
 for(const k in state)state[k]=safe(raw[k])
 return state
}
const data=load()
const badges=[
 ['试飞员','累计飞行 60 秒','M3 14 10 9 12 2 14 9 21 14 21 17 14 15 12 22 10 15 3 17Z'],
 ['四翼齐飞','四款机型分别飞满 15 秒','M5 2 9 6 5 10 1 6ZM19 2 23 6 19 10 15 6ZM5 14 9 18 5 22 1 18ZM19 14 23 18 19 22 15 18Z'],
 ['云间旅人','累计飞行 50 公里','M2 17H19C24 16 22 10 19 10C18 3 8 2 7 10C1 9 0 17 4 17M6 21H16'],
 ['光影猎手','保存一张飞行照片','M3 7H7L9 4H15L17 7H21V20H3ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13'],
 ['晴岚全景','收集 5 处海岛地标','M2 18 8 8 12 14 16 7 22 18ZM3 21H21M11 4A2 2 0 1 1 7 4A2 2 0 1 1 11 4'],
 ['无痕穿越','手动竞速单局 12 环全中','M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M7 12 11 16 17 8'],
 ['逐日者','三条落日赛道都留下个人纪录','M2 18H22M5 15A7 7 0 0 1 19 15M12 2V5M2 6L4 8M22 6L20 8M7 22H17'],
 ['同场追影','与好友影子完成一次手动达标竞速','M7 6 2 14 7 12 12 14ZM17 10 12 18 17 16 22 18ZM7 2V4M17 6V8']
]
const tiers=['飞行学员','见习飞行员','独立飞行员','领航员','首席试飞员']
function status(times){
 const progress=[
  [Math.min(60,data.seconds),60],
  [flags(data.planes,4).reduce((a,b)=>a+b,0),4],
  [Math.min(50,Math.floor(data.meters/1000)),50],
  [Math.min(1,data.shots),1],
  [flags(data.places,5).reduce((a,b)=>a+b,0),5],
  [Math.min(1,data.clean),1],
  [times.slice(0,3).filter(Boolean).length,3],
  [Math.min(1,data.duels),1]
 ]
 return badges.map(([title,description,path],i)=>{
  const [current,goal]=progress[i]
  return {title,description,path,current,goal,done:current>=goal}
 })
}
let before=[],storageOkay=true
export function beginLog(times){before=status(times).map(b=>b.done)}
export function shotTaken(){data.shots++;store()}
export function placeVisited(i){data.places|=1<<i;store()}
function store(){
 try{localStorage.setItem(storageKey,JSON.stringify(data));storageOkay=true}
 catch{storageOkay=false}
}
export function logFlight(g,model,race,voyage,times){
 if(g.t>=15)data.planes|=1<<model
 if(g.t>=1)data.sorties++
 data.seconds+=Math.round(g.t)
 data.meters+=Math.round(g.distance||0)
 data.peak=Math.max(data.peak,Math.round(g.peak||0))
 if(race?.trace){
  if(race.misses===0)data.clean++
  if(race.opponent)data.duels++
  data.perfect=Math.max(data.perfect,race.perfect)
 }
 if(voyage?.done)data.visits++
 store()
 const unlocked=status(times).filter((b,i)=>b.done&&!before[i])
 const summary=unlocked.map(b=>b.title).join(' · ')
 return (summary?'<div class="unlocked">★　新纪念章　'+summary+'</div>':'')+(storageOkay?'':'<div class="note hint-error">本浏览器未允许存储，飞行日志仅在本次打开时保留。</div>')
}

export function journal(stats,courses,times,format){
 const list=status(times),n=list.filter(b=>b.done).length
 const facts=[['出航',data.sorties+' 次'],['航程',(data.meters/1000).toFixed(1)+' km'],['飞行',Math.floor(data.seconds/60)+' 分 '+data.seconds%60+' 秒'],['极速',data.peak+' km/h']]
 const ribbons=list.map(b=>'<article class="badge '+(b.done?'earned':'')+'"><svg viewBox="0 0 24 24"><path d="'+b.path+'"/></svg><div><strong>'+b.title+'</strong><small>'+b.description+'</small></div><span>'+(b.done?'✓':b.current+'/'+b.goal)+'</span></article>').join('')
 const counts=[['最高得分',safe(stats.score)],['累计击破',safe(stats.kills)],['遭遇战胜利',safe(stats.wins)],['自由穿环',safe(stats.rings)]]
 const chips=arr=>arr.map(([a,v])=>'<div><small>'+a+'</small><strong>'+v+'</strong></div>').join('')
 const archipelago=landmarks.map(([name],i)=>'<span class="'+(data.places&(1<<i)?'seen':'')+'">'+name+'</span>').join('')
 return '<div class="journal-head"><div><small>飞行等级　/　'+n+' 枚纪念章</small><strong>'+tiers[Math.floor(n/2)]+'</strong></div><div class="wings">'+[1,2,3,4].map(i=>'<i class="'+(n>=i*2?'earned':'')+'"></i>').join('')+'</div></div>'+
  '<div class="journal-metrics">'+chips(facts)+'</div>'+
  '<div class="journal-badges">'+ribbons+'</div>'+
  '<div class="journal-locations">'+archipelago+'</div>'+
  '<div class="journal-metrics">'+chips(counts)+'</div>'+
  '<div class="journal-courses">'+chips(courses.map(([name],i)=>[name,times[i]?format(times[i].total):'暂无纪录']))+'</div>'
}


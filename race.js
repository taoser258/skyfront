
import * as T from 'three'
import {coastCourses,tracks} from './coast-race.js'
import {validTrace} from './challenge.mjs'
export const courses=[
 ['金色海岸','初级',[[0,0],[42,10],[132,24],[210,30],[241,20],[218,6],[125,-10],[5,-26],[-112,-16],[-190,10],[-177,28],[-86,22]]],
 ['云端折返','中级',[[0,0],[-97,48],[-268,94],[-323,65],[-177,10],[46,-43],[182,-94],[153,-70],[-30,0],[-196,83],[-168,89],[-14,11]]],
 ['暮光俯冲','高级',[[0,0],[167,72],[384,182],[349,138],[135,6],[-148,-130],[-295,-210],[-154,-140],[159,2],[305,118],[121,176],[-155,32]]],
 ...coastCourses
]
const storage=i=>'skyRace-v1-'+i
export function best(i){
 try{
  const entry=JSON.parse(localStorage.getItem(storage(i)))
  if(validTrace(entry))return entry
 }catch{}
 return null
}
export function time(t){const cs=Math.round(t*100);return String(Math.floor(cs/6000)).padStart(2,'0')+':'+(cs%6000/100).toFixed(2).padStart(5,'0')}
const V=(...a)=>new T.Vector3(...a)
const hoop=new T.TorusGeometry(1,.027,10,96),rim=new T.TorusGeometry(1.065,.009,6,96)
const warm=new T.MeshBasicMaterial({color:0xffbd43}),ice=new T.MeshBasicMaterial({color:0xc6f5ff,transparent:true,opacity:.59}),white=new T.MeshBasicMaterial({color:0xfff6d9})
const ghostMat=new T.MeshBasicMaterial({color:0x78f0ff,transparent:true,depthWrite:false,opacity:.26,side:T.DoubleSide})
const opponentMat=new T.MeshBasicMaterial({color:0x74e6ff,transparent:true,depthWrite:false,opacity:.54,side:T.DoubleSide})
export function debrief(race){
 const gates=race.gates
 if(!gates.length)return ''
 let start=0,previous=0
 const sections=[]
 for(let i=3;i<gates.length;i+=4){
  const elapsed=gates[i].time-start
  start=gates[i].time
  let delta=''
  if(race.previous){
   const target=race.previous.splits[i]
   const gap=Math.round((elapsed-(target-previous))*100)/100
   previous=target
   delta='<em class="'+(gap<=0?'ahead':'behind')+'">'+(gap>0?'+':'')+gap.toFixed(2)+'s</em>'
  }
  sections.push('<div><small>第 '+(i-2)+'–'+(i+1)+' 环</small><strong>'+elapsed.toFixed(2)+'s</strong>'+delta+'</div>')
 }
 const icons=Array.from({length:12},(_,i)=>{
  const gate=gates[i]
  if(!gate)return '<span>·</span>'
  const offset=Math.max(gate.distance,gate.radius)
  const dx=gate.x/offset*10,dy=-gate.y/offset*10
  const color=gate.distance>gate.radius?'#ff987b':gate.distance<gate.radius*.36?'#ffdf74':'#92eadc'
  return '<svg viewBox="-14 -14 28 28" style="color:'+color+'"><circle r="10.5" opacity=".7"/><circle cx="'+dx+'" cy="'+dy+'" r="3" fill="currentColor"/></svg>'
 }).join('')
 let note='金色为穿心，青色为通过，橙色为漏环。'
 const miss=gates.find(g=>g.distance>g.radius)
 if(miss){
  const vertical=Math.abs(miss.y)>Math.abs(miss.x)
  note='第 '+(gates.indexOf(miss)+1)+' 环偏'+(vertical?(miss.y>0?'高':'低'):(miss.x>0?'右':'左'))+'，距离环心 '+Math.round(miss.distance)+' 米。'
 }else if(gates.length===12&&race.perfect===12)note='全程穿心 · 12 / 12'
 return '<section class="splits"><div class="gates">'+icons+'</div><small>'+note+'</small><div class="sections">'+sections.join('')+'</div></section>'
}

export function makeRace(course,world,rings,airframe,opponent=null){
 const [title,,path]=courses[course],radius=[64,55,46][course]??tracks[course-3].radius,interval=395
 const personal=best(course),previous=opponent||personal,samples=[[0,0,0,0,0,0,0,1]],splits=[],pos=V()
 const ghost=new T.Group()
 if(previous){
  for(const mesh of airframe(previous.model).children)if(mesh.isMesh&&!mesh.customDepthMaterial&&!mesh.material.transparent&&mesh.geometry.attributes.position.count>150){
   const part=new T.Mesh(mesh.geometry,opponent?opponentMat:ghostMat)
   part.position.copy(mesh.position);part.scale.copy(mesh.scale);part.quaternion.copy(mesh.quaternion);ghost.add(part)
  }
  world.add(ghost)
 }
 for(let [i,[x,y]] of path.entries()){
  const gate=new T.Mesh(hoop,i?ice:warm)
  gate.scale.setScalar(radius)
  gate.position.set(x,y,-(i+1)*interval)
  gate.add(new T.Mesh(rim,white))
  world.add(gate);rings.push(gate)
 }
 const race={gates:[],title,previous,opponent,ghost,personal,penalty:0,misses:0,perfect:0,assisted:false,split:'',record:false}
 const at=(i)=>new T.Vector3().fromArray(previous.samples[i],1)
 let cursor=0
 race.advance=(dt,shift,jet,g,notice,tone)=>{
  pos.sub(shift)
  if(samples.length<2400&&(!samples.length||g.t-samples.at(-1)[0]>=.09))
   samples.push([g.t,...pos.toArray(),...jet.quaternion.toArray()].map(v=>+v.toFixed(3)))
  if(previous){
   let arr=previous.samples
   while(cursor+1<arr.length&&arr[cursor+1][0]<=g.t)cursor++
   ghost.visible=cursor+1<arr.length
   if(ghost.visible){
    const a=arr[cursor],b=arr[cursor+1],t=T.MathUtils.clamp((g.t-a[0])/(b[0]-a[0]),0,1)
    ghost.position.lerpVectors(at(cursor),at(cursor+1),t).sub(pos)
    ghost.quaternion.fromArray(a,4).normalize().slerp(new T.Quaternion().fromArray(b,4).normalize(),t)
    ghost.visible=ghost.position.length()>12
   }
  }
  const gate=rings[0],p=gate.position
  if(p.z<0)return false
  const u=shift.z?T.MathUtils.clamp(p.z/shift.z,0,1):0
  const distance=Math.hypot(p.x-shift.x*u,p.y-shift.y*u)
  // Store in-plane offsets, independent of aircraft roll and camera angle.
  race.gates.push({x:-(p.x-shift.x*u),y:-(p.y-shift.y*u),radius,distance})
  if(distance<=radius){
   const center=distance<radius*.36
   if(center)race.perfect++
   g.rings++;g.boost=Math.min(100,g.boost+(center?32:13))
   notice(center?'完美穿心   +32 加力':'穿环成功   +13 加力',1)
   tone(center?720:460,1280,.27)
  }else{
   race.penalty+=4;race.misses++;notice('漏环   +4 秒',1.25);tone(220,74,.35)
  }
  race.total=g.t-dt*u+race.penalty
  race.gates.at(-1).time=race.total
  if(previous){
   const diff=race.total-previous.splits[splits.length]
   race.split=(diff>0?'+':'')+diff.toFixed(2)+' 秒'
  }
  splits.push(race.total)
  world.remove(rings.shift())
  if(!rings.length){
   const finishTime=g.t-dt*u
   const endpoint=pos.clone().addScaledVector(shift,u)
   const final=[finishTime,...endpoint.toArray(),...jet.quaternion.toArray()].map(v=>+v.toFixed(3))
   if(samples.at(-1)[0]>=final[0])samples.pop()
   samples.push(final)
   return true
  }
  rings[0].material=warm
  return false
 }
 race.save=(model)=>{
  if(race.assisted||race.total>=240||race.misses>4||splits.length!==12)return
  race.trace={course,model,total:race.total,samples,splits,hits:12-race.misses,perfect:race.perfect}
  if(personal&&personal.total<=race.total)return
  try{
   localStorage.setItem(storage(course),JSON.stringify(race.trace))
   race.record=true
  }catch{race.storageError=true}
 }
 return race
}


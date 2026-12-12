
import * as T from 'three'
import {buildIslands} from './islands.js'

export const voyages=[
 {title:'全岛巡礼',desc:'全程 · 5 处',route:[0,1,2,3,4],start:[0,435,50],icon:'M5 41 Q18 4 39 28 T79 10 M16 25 L20 10 31 19 M60 22 L67 39 80 31'},
 {title:'东岸追风',desc:'短途 · 3 处',route:[1,2,3],start:[290,345,-1310],icon:'M4 16 H67 A6 6 0 1 0 61 9 M12 25 H76 A6 6 0 1 1 70 32 M21 34 H47 A6 6 0 1 1 41 42'},
 {title:'归航南湾',desc:'返程 · 3 处',route:[4,1,0],start:[-920,427,-7390],icon:'M28 13 H58 L66 41 H20 Z M24 31 H62 M15 41 Q24 48 31 42 T47 42 T63 42 T79 42 M29 13 L43 4 57 13'}
]
const V=(...a)=>new T.Vector3(...a)
const seats=[94,244,163,85,79]
const widths=[205,1110,1180,365,530]
let chart
export function islandChart(renderer){
 chart??=buildIslands(renderer)
 chart.reset()
 return chart
}
function obstacles(terrain,x,z){
 // Lift the position over ridges and structures. The aircraft's attitude is untouched.
 let floor=50
 for(let i=0;i<terrain.marks.length;i++){
  const m=terrain.marks[i]
  const delta=Math.hypot(x-m.x,z-m.z)
  const span=[55,558,745,133,272][i]
  const top=[230,260,288,438,134][i]
  if(delta<span+340)floor=Math.max(floor,top-Math.max(0,delta-span)*.72)
 }
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
  floor=Math.max(floor,terrain.elevation(x+i*30,z+j*30)+48-Math.hypot(i,j)*5)
 }
 return floor
}

export function beginVoyage(id,world,g,renderer){
 islandChart(renderer)
 const plan=voyages[id],{root,marks}=chart
 const [x,y,z]=plan.start
 root.position.set(-x,-y,-z)
 g.alt=y
 const route=plan.route.map(i=>marks[i])
 const target={position:V()},photos=[]
 const view={plan,root,target,photos,focus:0,current:route[0],done:false,queued:null,terrain:chart}
 world.add(root)
 if(id===2)g.q.setFromAxisAngle(V(0,1,0),Math.PI)
 function aim(){
  let m=view.current
  target.position.set(m.x,m.y,m.z).add(root.position)
 }
 aim()
 view.floor=shift=>obstacles(chart,-root.position.x-shift.x,-root.position.z-shift.z)
 view.advance=(dt,cam)=>{
  chart.update(g.t,cam);aim()
  if(view.done||view.queued!==null)return
  const p=target.position,projection=p.clone().project(cam)
  const framed=Math.abs(projection.x)<.76&&Math.abs(projection.y)<.73&&projection.z<1
  let unobstructed=true
  if(framed&&p.length()<970){
   const m=view.current
   for(let i=.05;i<.97;i+=.05){
    const tx=m.x-p.x*i,tz=m.z-p.z*i
    if(chart.elevation(tx,tz)>m.y-p.y*i+4){unobstructed=false;break}
   }
  }
  view.distance=p.length()
  view.status=!framed?'转向地标':view.distance>=970?'飞近至 970 m':!unobstructed?'提高高度越过山脊':'取景中'
  const filling=view.status==='取景中'
  view.focus=T.MathUtils.clamp(view.focus+(filling?dt/1.25:-dt*.67),0,1)
  if(view.focus>=.9999)view.queued=plan.route[photos.length]
 }
 view.capture=(renderer,scene,cam,jet)=>{
  if(view.queued===null)return null
  const i=view.queued,m=view.current,thumb=document.createElement('canvas')
  thumb.width=640;thumb.height=360
  const camera=new T.PerspectiveCamera(40,16/9,.25,11000)
  camera.position.set(0,seats[i],0)
  const at=target.position.clone()
  at.y-=i===0?27:10
  camera.lookAt(at)
  camera.fov=T.MathUtils.clamp(2*Math.atan(widths[i]/(camera.position.distanceTo(at)*3.35))*180/Math.PI,11,62)
  camera.updateProjectionMatrix()
  const old=jet.visible,sz=renderer.getSize(new T.Vector2())
  try{
   jet.visible=false;renderer.setSize(640,360,false)
   chart.update(g.t,camera);renderer.render(scene,camera)
   thumb.getContext('2d').drawImage(renderer.domElement,0,0,640,360)
  }finally{
   jet.visible=old;renderer.setSize(sz.x,sz.y,false);chart.update(g.t,cam)
  }
  photos.push({image:thumb,title:m.title,story:m.story})
  g.score+=500
  view.queued=null;view.focus=0;view.done=photos.length===route.length
  if(!view.done){view.current=route[photos.length];aim()}
  return m.title
 }
 return view
}

export function postcard(view,modelName){
 const card=document.createElement('canvas'),c=card.getContext('2d')
 card.width=1500;card.height=1040
 c.fillStyle='#f5f2ea';c.fillRect(0,0,1500,1040)
 const ink='#0f2f44',sky='#007c84'
 function text(label,x,y,size,color=ink,font='Microsoft YaHei'){
  c.fillStyle=color;c.font='bold '+size+'px '+font;c.fillText(label,x,y)
 }
 text('晴 岚 群 岛',51,94,57);text('SKYFRONT     /     ISLAND JOURNAL',57,143,22,sky,'Arial')
 text(view.plan.title+'   ·   '+modelName,1084,98,30)
 text('航拍手记     '+view.photos.length+' / '+view.plan.route.length,1085,143,22,sky)
 c.fillStyle=ink;c.fillRect(54,166,1392,3)
 const n=view.photos.length
 const layouts=[
  [[54,206,1392,748]],
  [[54,206,682,688],[759,206,687,688]],
  [[54,206,810,702],[884,206,562,337],[884,570,562,338]],
  [[54,206,684,347],[761,206,685,347],[54,576,684,346],[761,576,685,346]],
  [[54,206,685,351],[759,206,687,351],[54,577,451,347],[525,577,450,347],[995,577,451,347]]
 ]
 for(let j=0;j<n;j++){
  const [x,y,w,h]=layouts[n-1][j],{image,title}=view.photos[j],s=Math.max(w/image.width,h/image.height)
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip()
  c.drawImage(image,x+(w-image.width*s)/2,y+(h-image.height*s)/2,image.width*s,image.height*s)
  const tint=c.createLinearGradient(x,y+h-97,x,y+h)
  tint.addColorStop(0,'#061e3400');tint.addColorStop(1,'#061e34db')
  c.fillStyle=tint;c.fillRect(x,y+h-97,w,97)
  text('0'+(j+1)+'   '+title,x+22,y+h-22,24,'white')
  c.restore()
 }
 text('沿 着 海 风   ·   记 下 飞 过 的 每 一 座 岛',54,996,22,sky)
 text('CF     /     AERIAL SURVEY',1180,996,19,ink,'Arial')
 return card
}


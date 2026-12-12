
import * as T from 'three'
import {turbineSites} from './landmarks.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// [launch x, altitude, z], then absolute horizontal and vertical gate centres.
// 395 m between gate planes keeps the same timing and replay units as Sunset.
export const tracks=[
 {name:'双塔海峡',level:'初级',radius:55,origin:[335,192,-230],
  path:[[335,192],[211,151],[121,126],[212,103],[384,135],[489,162],[614,134],[708,117],[635,126],[533,169],[647,231],[824,220]]},
 {name:'追风山脊',level:'中级',radius:48,origin:[399,164,-1810],
  path:[[399,164],[509,151],[766,186],[1105,285],[1440,337],[1620,314],[1500,212],[1263,119],[960,125],[784,119],[680,98],[447,154]]},
 {name:'星湾俯冲',level:'高级',radius:42,origin:[845,167,-2995],
  path:[[845,167],[896,122],[770,116],[578,295],[417,534],[179,345],[-153,151],[-357,178],[-218,197],[86,119],[68,155],[-202,222]]}
]
export function isCoastal(id){return id>=3&&id<3+tracks.length}
export const coastCourses=tracks.map(({name,level,origin,path})=>[name,level,path.map(([x,y])=>[x-origin[0],y-origin[1]])])

export function surface(chart,x,z){
 let h=chart.elevation(x,z)
 h=h>0?h+19:0
 // Account for the bridge deck and its two high piers independently.
 if(Math.abs(z+2600)<30&&Math.abs(x-490)<569){
  h=Math.max(h,84)
  if(Math.abs(Math.abs(x-490)-268)<25)h=Math.max(h,236)
 }
 if(Math.abs(x+302)<28&&Math.abs(z+1040)<28)h=Math.max(h,chart.marks[0].y+24)
 for(const [tx,tz] of turbineSites){
  if(Math.abs(x-tx)<69&&Math.abs(z-tz)<33)h=Math.max(h,chart.elevation(tx,tz)+145)
 }
 if(Math.abs(x-412)<128&&Math.abs(z+5070)<69)h=Math.max(h,chart.marks[3].y+42)
 if(Math.abs(x+453)<237&&Math.abs(z+6020)<159)h=Math.max(h,90)
 return h
}

const bar=new T.BoxGeometry(1,1,1)
const white=new T.MeshBasicMaterial({color:0xfffbda})
const cyan=new T.MeshBasicMaterial({color:0x38e6ef})
const orange=new T.MeshBasicMaterial({color:0xff7730})
const dark=new T.MeshBasicMaterial({color:0x13384b})
function box(parent,x,y,z,w,h,l,material){
 const o=new T.Mesh(bar,material);o.position.set(x,y,z);o.scale.set(w,h,l);parent.add(o)
 return o
}

const markers=[]
function marker(last){
  const ring=new T.Group()
  for(const sign of [-1,1]){
   const x=sign*1.12
   box(ring,x,0,0,.084,1.82,.082,dark)
   for(let j=-2;j<=2;j++)box(ring,x,.36*j,0,.106,.21,.106,last?white:cyan)
   for(const dir of [-1,1]){
    const flag=box(ring,sign*1.41,.104*dir,0,.28,.085,.11,last?white:orange)
    flag.rotation.z=sign*dir*.81
   }
  }
  if(last)for(let j=0;j<16;j++)for(let k=0;k<2;k++)
   box(ring,-1.05+j*.14,1.19+k*.14,0,.14,.14,.05,(j+k)%2?white:dark)
 const geometries=ring.children.map(o=>{
  o.updateMatrix()
  const geo=bar.clone().applyMatrix4(o.matrix)
  const color=new Float32Array(geo.attributes.position.count*3)
  for(let j=0;j<color.length;j+=3)o.material.color.toArray(color,j)
  geo.setAttribute('color',new T.BufferAttribute(color,3))
  return geo
 })
 return new T.Mesh(mergeGeometries(geometries),new T.MeshBasicMaterial({vertexColors:true}))
}
function markCourse(rings){
 if(!markers.length)markers.push(marker(false),marker(true))
 rings.forEach((gate,i)=>{
  const flags=markers[Number(i===rings.length-1)].clone()
  gate.add(flags);gate.userData.flags=flags
 })
}
export function setupCoast(chart,id,world,g,rings){
 const track=tracks[id-3]
 const [x,y,z]=track.origin
 chart.root.position.set(-x,-y,-z)
 world.add(chart.root)
 g.alt=y
 markCourse(rings)
 const info={chart,track,clearance:y,warning:false,impact:false}
 info.advance=(cam,shift)=>{
  chart.update(g.t,cam)
  for(let i=0;i<rings.length;i++){
   const gate=rings[i]
   gate.visible=i<3
   gate.userData.flags.visible=i===0
  }
  const p=chart.root.position
  info.clearance=-p.y-surface(chart,-p.x,-p.z)
  info.warning=info.clearance<45
  if(shift.lengthSq()>0){
   const ahead=shift.clone().normalize()
   for(let i=1;i<=7;i++){
    const d=i*23
    if(-p.y-ahead.y*d-surface(chart,-p.x-ahead.x*d,-p.z-ahead.z*d)<28)info.warning=true
   }
  }
  info.impact=info.clearance<8
 }
 return info
}

// Elevation profile projected along the competition axis, independent of camera pan.
export function drawProfile(c,coast,w,h,left,rings,cam){
 if(!left&&!coast.warning&&rings.length>1&&rings[0].position.length()<290){
  const delta=rings[1].position.clone().sub(rings[0].position).applyQuaternion(cam.quaternion.clone().invert())
  const yaw=Math.atan2(delta.x,-delta.z)*180/Math.PI
  const pitch=Math.atan2(delta.y,Math.hypot(delta.x,delta.z))*180/Math.PI
  const turn=Math.abs(yaw)>12?(yaw>0?'右转':'左转'):''
  const climb=Math.abs(pitch)>10?(pitch>0?'上升':'下降'):''
  const msg='穿环后  '+(turn+climb||'保持方向')
  const y=h<500?h*.29:h*.23
  c.save();c.fillStyle='#031b30cc';c.beginPath()
  c.roundRect(w/2-83,y-20,166,32,16);c.fill()
  c.fillStyle='#fff2c0';c.font='bold 14px "Microsoft YaHei"';c.textAlign='center'
  c.fillText(msg,w/2,y+1);c.restore()
 }
 const {track,chart}=coast
 const width=Math.min(228,w*.24),height=78,x=w-width-22,y=77
 if(w<780||h<510||left)return
 const z=chart.root.position.z+track.origin[2]
 const progress=Math.min(1,Math.max(0,z/4740))
 const project=alt=>y+height-11-Math.min(1,Math.max(0,alt/540))*(height-21)
 c.save();c.shadowBlur=0;c.fillStyle='#031a31bb';c.beginPath();c.roundRect(x,y,width,height,8);c.fill()
 c.fillStyle='#ebfaff';c.font='bold 11px Arial,Microsoft YaHei';c.textAlign='left';c.fillText('航线高度',x+10,y+16)
 c.textAlign='right';c.fillText(Math.round(progress*100)+'%',x+width-10,y+16)
 const dx=(width-22)/12
 const a=[track.origin,...track.path]
 c.beginPath();c.strokeStyle='#a3d9e3';c.lineWidth=1.4
 a.forEach((p,i)=>c.lineTo(x+11+i*dx,project(p[1])))
 c.stroke()
 for(let i=1;i<a.length;i++){
  c.fillStyle=i===13-rings.length?'#ffdc66':i<13-rings.length?'#75f0d5':'#96b4cb'
  c.beginPath();c.arc(x+11+i*dx,project(a[i][1]),2.4,0,Math.PI*2);c.fill()
 }
 c.fillStyle='#fff';c.strokeStyle='#001932';c.beginPath()
 c.arc(x+11+progress*dx*12,project(-chart.root.position.y),4.2,0,Math.PI*2);c.fill();c.stroke()
 c.restore()
}

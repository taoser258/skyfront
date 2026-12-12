
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=(...args)=>new T.Vector3(...args)
const white=0xf5f3e8,coal=0x23343e,red=0xd3492a,blue=0x236484,steel=0x58717c,yellow=0xe8ad35
const pi=Math.PI
// Individual landmark batches share one vertex-colour material. Fog is applied
// in view space, so menu photos and the flying camera have the same contrast.
function coastalPaint(){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,side:T.DoubleSide})
 m.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float r=length(vViewPosition);
    outgoingLight=mix(outgoingLight,vec3(.473,.68,.738),min(1.,1.-exp(-pow(r*.000226,1.74))+smoothstep(6200.,8100.,r)*.2));
    #include <opaque_fragment>
  `)
 }
 return m
}
function batch(root,material){
 const parts=[]
 function add(geo,color,x,y,z){
  const g=geo.index?geo.toNonIndexed():geo
  const shade=new T.Color(color),a=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<a.length;i+=3)shade.toArray(a,i)
  g.setAttribute('color',new T.BufferAttribute(a,3))
  g.deleteAttribute('uv')
  g.translate(x,y,z);parts.push(g)
 }
 return {
  box(x,y,z,sx,sy,sz,c,rot=0){add(new T.BoxGeometry(sx,sy,sz).rotateY(rot),c,x,y,z)},
  tower(x,y,z,r1,r2,h,c,n=20){add(new T.CylinderGeometry(r2,r1,h,n),c,x,y+h*.5,z)},
  line(start,end,r,c,n=6){
   const a=V(...start),b=V(...end),d=b.clone().sub(a),mid=a.lerp(b,.5)
   const g=new T.CylinderGeometry(r,r,d.length(),n).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()))
   add(g,c,...mid.toArray())
  },
  add,
  finish(){
   const mesh=new T.Mesh(mergeGeometries(parts),material)
   root.add(mesh);parts.length=0
   return mesh
  }
 }
}

export const turbineSites=[[1000,-3820],[1180,-3780],[1380,-3745],[1570,-3826],[1770,-3900],[1980,-4000],[2190,-4100]]
export const landmarks=[
 ['晨岬灯塔','海风从白色灯室穿过，远航的船在这里校准归途。',-302,-1040,76],
 ['朱鹭大桥','双塔之间悬着一道弧线，连接东岸的山路和南湾。',490,-2600,130],
 ['风车山脊','来自海峡的季风，沿山脊依次拨动雪白的叶片。',1570,-3826,74],
 ['星湾观测站','圆顶下的天文台每晚记录群岛上空的流星。',412,-5070,28],
 ['琥珀港','装满岛上物产的货轮，正准备赶在落日前离港。',-405,-6020,26]
]
export function buildLandmarks(root,height,rng){
 const paint=coastalPaint(),b=batch(root,paint),rotors=[],ships=[]
 const marks=landmarks.map(([title,story,x,z,dy])=>({title,story,x,z,y:height(x,z)+dy}))
 const [beacon,bridge,wind,observatory,port]=marks
 const houses=(x,z,w,h,l,c)=>{
  const y=height(x,z)
  b.box(x,y-6+h*.5,z,w,h+12,l,white)
  b.box(x,y+h,z,w+1,1.7,l+1,c)
  for(let k=-1;k<=1;k++)b.box(x+w*.29*k,y+h*.64,z+l*.5,2.4,2,.35,blue)
 }
 {
  const {x,z}=beacon,y=height(x,z)
  b.tower(x,y-21,z,25,21,23,0x989486)
  b.tower(x,y+2,z,16,14,9,white)
  for(let j=0;j<5;j++){
   b.tower(x,y+11+j*11,z,13-j,12-j,11,j%2===0?red:white)
   for(let k=0;k<3;k++){
    const a=k*2*pi/3
    b.box(x+Math.sin(a)*(12.56-j),y+17+j*11,z+Math.cos(a)*(12.56-j),2.5,4.8,1,coal,a)
   }
  }
  b.tower(x,y+66,z,8,13,4,white)
  b.tower(x,y+70,z,13,13,2,coal)
  for(let j=0;j<14;j++){
   let a=j*2*pi/14
   b.tower(x+Math.sin(a)*11.8,y+72,z+Math.cos(a)*11.8,.28,.28,3,coal,5)
   b.line([x+Math.sin(a)*7,y+72,z+Math.cos(a)*7],[x+Math.sin(a)*7,y+83,z+Math.cos(a)*7],.4,coal)
  }
  b.tower(x,y+72,z,6.9,6.9,11,0xffd477)
  b.tower(x,y+83,z,9,1.3,6,red);b.tower(x,y+89,z,.5,.5,5,coal)
  for(let j=0;j<16;j++){
   const a=j*pi/8,q=(j+1)*pi/8
   b.line([x+11.8*Math.sin(a),y+75,z+11.8*Math.cos(a)],[x+11.8*Math.sin(q),y+75,z+11.8*Math.cos(q)],.36,coal)
  }
  houses(x+41,z,27,12,16,red);houses(x+76,z+15,24,9,17,red)
  b.finish()
 }
 {
  const {z}=bridge,deck=66
  b.box(490,deck-3,z,1130,7,33,steel)
  b.box(490,deck+1,z,1130,2,31,coal)
  for(let x=-50;x<1035;x+=26)b.box(x,deck+2.1,z,15,.3,1.1,white)
  for(let s of [-1,1]){
   const zz=z+s*15.8
   b.box(490,deck,z+s*16,1130,4.5,1.4,red)
   b.box(490,deck+3,z+s*15,1130,1.6,1,white)
   for(let x of [222,758]){
    b.tower(x,-6,z,34,31,22,0x999892)
    b.box(x,122,zz,19,221,12,red)
    b.box(x,228,zz,21,5,14,white)
    for(let y of [54,114,172,212])b.box(x,y,z,16,11,35,red)
   }
   let last
   for(let j=-21;j<=21;j++){
    const x=490+j*26.8
    const y=Math.abs(j)<=10?82+139*(j/10)**2:221-146*(Math.abs(j)-10)/11
    if(last)b.line(last,[x,y,zz],2.3,red)
    if(j%10!==0)b.line([x,y,zz],[x,deck,zz],.85,white)
    last=[x,y,zz]
   }
  }
  for(let s of [-1,1]){
   for(let x=71;x<964;x+=22)b.box(x,deck+2.05,z+s*9,10,.22,.55,white)
   for(let x=168;x<905;x+=61){
    const lip=z+s*14
    b.line([x,deck,lip],[x,deck+13,lip],.48,steel)
    b.line([x,deck+13,lip],[x,deck+14,lip-s*5],.55,white)
   }
  }
  for(let j=0;j<20;j++){
   const x=90+rng()*830,coord=z+(j%2?-6:6)
   const c=[white,red,blue,coal,yellow][j%5]
   b.box(x,deck+4,coord,j%3===1?13:7,3,3.4,c)
   b.box(x+1,deck+5.4,coord,4,1.7,3,coal)
  }
  for(let x of [14,120,861,968])b.box(x,30,z,18,65,24,0x939ca0)
  b.finish()
 }
 {
  for(let [i,[x,z]] of turbineSites.entries()){
   const y=height(x,z)
   b.tower(x,y-7,z,10,8,10,steel)
   b.tower(x,y,z,5.2,2.7,86,white)
   b.box(x,y+86,z,8,7,15,white)
   b.box(x,y+90,z,8,1.3,9,red)
   const rotor=batch(root,paint)
   for(let j=0;j<3;j++){
    const a=j*2*pi/3
    const tip=(d,w=0)=>[Math.sin(a)*d-Math.cos(a)*w,Math.cos(a)*d+Math.sin(a)*w,0]
    const edge=[tip(2,-1),tip(13,-4),tip(57,1),tip(56,2.5),tip(16,2),tip(2,1)]
    const points=new T.BufferGeometry()
    points.setAttribute('position',new T.Float32BufferAttribute(edge.flat(),3))
    points.setIndex([0,1,2,0,2,3,0,3,4,0,4,5]);points.computeVertexNormals()
    rotor.add(points,white,0,0,0)
    rotor.line(tip(52,1.4),tip(57,1.7),1.22,red)
   }
   rotor.add(new T.SphereGeometry(4.7,12,8),white,0,0,0)
   const mesh=rotor.finish();mesh.position.set(x,y+86,z+9)
   mesh.userData.dynamic=true;mesh.rotation.z=i*1.7
   rotors.push(mesh)
  }
  b.finish()
 }
 {
  const {x,z}=observatory,y=height(x,z)
  b.tower(x,y-69,z,56,49,71,0x7f8587)
  b.tower(x,y,z,40,40,29,white)
  b.tower(x,y+22,z,41,41,6,blue)
  b.add(new T.SphereGeometry(39,32,16,0,pi*2,0,pi*.5),white,x,y+29,z)
  for(let j=0;j<24;j++){
   let a=j*pi/24,q=(j+1)*pi/24
   b.line([x,y+29+Math.sin(a)*39,z+Math.cos(a)*39],[x,y+29+Math.sin(q)*39,z+Math.cos(q)*39],3.8,coal)
  }
  for(let dx of [-90,89]){
   let yy=height(x+dx,z)
   b.tower(x+dx,yy-24,z,20,20,37,white)
   b.add(new T.SphereGeometry(19,20,12),0xdbe8f0,x+dx,yy+13,z)
  }
  b.finish()
 }
 {
  const {x,z}=port
  b.box(x-95,1,z,313,10,286,0x898c89)
  for(let j=0;j<17;j++){b.box(x+61,2,z-127+j*16,4,9,5,coal);b.box(x+60,7,z-127+j*16,4,1.3,5,yellow)}
  for(let j=0;j<12;j++)b.box(x-13,6.3,z-119+j*21,1.4,.2,11,white)
  for(let k=0;k<8;k++)for(let l=0;l<5;l++){
   const a=x-160+l*33,q=z-96+k*23
   const h=1+Math.floor(rng()*3)
   for(let j=0;j<h;j++)b.box(a,10+j*8,q,29,7.9,13,[red,steel,0x419491,blue,yellow][Math.floor(rng()*5)])
  }
  for(let dz of [90,0,-90]){
   const p=z+dz
   for(let xx of [x+8,x+46])b.box(xx,34,p,6,57,7,yellow)
   b.box(x+53,62,p,150,8,10,yellow)
   b.box(x+10,74,p,9,26,8,yellow)
   b.line([x+10,86,p],[x+123,64,p],1.2,coal)
   b.line([x+96,62,p],[x+96,19,p],.62,coal)
   b.box(x+96,19,p,13,3,6,coal)
  }
  b.finish()
 }
 function boat(x,z,scale,distance=0){
  const ship=batch(root,paint)
  ship.box(0,1,0,32,12,137,0x223949);ship.box(0,1,0,33,3,138,red)
  ship.box(0,15,44,27,20,18,white);ship.box(0,23,44,28,5,20,blue)
  ship.box(0,30,46,6,12,8,red)
  for(let dz=-50;dz<24;dz+=17)for(let dx=-9;dx<10;dx+=9)
   ship.box(dx,12,dz,8,12,16,[red,white,blue,yellow][Math.floor(rng()*4)])
  const boat=ship.finish();boat.position.set(x,0,z);boat.scale.setScalar(scale)
  if(distance){boat.userData.dynamic=true;ships.push({boat,x,z,scale,distance})}
 }
 boat(-286,-6020,1.45);boat(585,-2050,.82,309);boat(686,-3100,.6,295);boat(-530,-3390,.92,178)
 return {marks,animate(seconds,wakes){
  for(const [i,{boat,x,z,distance,scale}] of ships.entries()){
   const t=seconds*.019+i*1.69
   boat.position.z=z-Math.sin(t)*distance;boat.position.x=x+Math.cos(t)*76
   boat.rotation.y=Math.atan2(76*Math.sin(t),Math.cos(t)*distance)
   wakes[i].set(boat.position.x,boat.position.z,boat.rotation.y,scale)
  }
  rotors.forEach((o,i)=>{o.rotation.z=seconds*(.84+.012*i)+i*1.7})}}
}


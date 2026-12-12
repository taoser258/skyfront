
import * as T from 'three'
import {bakeSun,sunGLSL} from './coastal-light.js'
import {buildLandmarks} from './landmarks.js'

const V=(...args)=>new T.Vector3(...args)
const sat=v=>Math.max(0,Math.min(1,v))
const blend=(a,b,k)=>a+(b-a)*k
const ease=x=>x*x*(3-2*x)
const rand=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
const f=rand(5034), field=Float32Array.from({length:256*256},()=>f()-.5)
function noise(x,z){
 const i=Math.floor(x),j=Math.floor(z),a=ease(x-i),b=ease(z-j),k=(i&255)+(j&255)*256
 return blend(blend(field[k],field[(k+1)&65535],a),blend(field[(k+256)&65535],field[(k+257)&65535],a),b)
}

// Bay coordinates are fixed in metres. The scene node follows the floating origin.
const islands=[
 // x, z, radii, summit, rotation
 [-446,-1180,617,431,148,-.35],
 [-1200,-1580,448,262,228,.6],
 [830,-610,570,268,195,-.64],
 [1750,-840,390,250,144,.16],
 [-235,-2600,380,775,267,.33],
 [1270,-2560,395,653,256,-.45],
 [1620,-3920,953,464,144,.48],
 [2460,-4570,553,314,215,-.11],
 [360,-5110,464,360,390,.14],
 [35,-4580,294,438,336,.23],
 [-950,-4060,570,490,290,-.84],
 [-1480,-5900,920,461,233,.29],
 [1600,-6100,655,508,328,.72],
 [-470,-6650,813,419,133,-.24],
 [-1780,-7460,676,334,269,.06],
 [-2810,-2560,840,1600,496,.17],
 [3510,-3090,1000,760,490,-.56],
 [2800,-7370,1950,590,401,.2],
 [-3100,-5270,720,1500,540,.12],
 [650,-8100,1450,534,514,.07]
]
const size=1024, spacing=11, half=size/2, zCenter=-3350
const idx=(x,z)=>x+z*size
const toX=x=>(x-half)*spacing,toZ=z=>(z-half)*spacing+zCenter
const horizon=new T.Color(0xb7d7df)

function landData(){
 const grid=new Float32Array(size*size).fill(-115)
 for(const [cx,cz,w,h,peak,a] of islands){
  const s=Math.sin(a),c=Math.cos(a),mx=half+cx/spacing,mz=half+(cz-zCenter)/spacing
  const rx=Math.ceil(1.34*(Math.abs(w*c)+Math.abs(h*s))/spacing),rz=Math.ceil(1.34*(Math.abs(h*c)+Math.abs(w*s))/spacing)
  for(let z=Math.max(0,Math.floor(mz-rz));z<=Math.min(size-1,mz+rz);z++){
   for(let x=Math.max(0,Math.floor(mx-rx));x<=Math.min(size-1,mx+rx);x++){
    const dx=toX(x)-cx,dz=toZ(z)-cz
    const u=(dx*c-dz*s)/w,v=(dz*c+dx*s)/h,r=Math.sqrt(u*u+v*v)
    if(r>1.35)continue
    let t=1-r+.36*noise(.061*x,.061*z)+.18*noise(.19*x,.19*z)+.08*noise(.41*x,.41*z)
    let rock=Math.abs(noise(.072*x,.072*z))*1.25+Math.abs(noise(.19*x,.19*z))*.34
    const y=t<0?t*185-ease(sat((r-1.06)/.285))*102:peak*(t**1.26)*(.99-rock*.65)+sat(t*6)*(noise(x*.52,z*.52)*10+noise(x*.14,z*.14)*16)
    grid[idx(x,z)]=Math.max(grid[idx(x,z)],y)
   }
  }
 }
 function elevation(x,z){
  x=x/spacing+half;z=(z-zCenter)/spacing+half
  const i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j
  if(i<0||j<0||i>=size-1||j>=size-1)return 0
  const k=idx(i,j)
  return Math.max(0,blend(blend(grid[k],grid[k+1],a),blend(grid[k+size],grid[k+size+1],a),b))
 }
 const bytes=new Uint8Array(grid.length)
 for(let i=0;i<grid.length;i++)bytes[i]=Math.round(sat((grid[i]+95)/127)*255)
 const depth=new T.DataTexture(bytes,size,size,T.RedFormat)
 depth.minFilter=depth.magFilter=T.LinearFilter;depth.needsUpdate=true
 return {grid,depth,elevation}
}

const landVert=`
varying vec3 xyz, nrm, vColor;
attribute vec3 shade;
void main(){
 xyz=position;nrm=normal;vColor=shade;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fogGLSL=sunGLSL+`
uniform vec3 fogTint;
uniform vec3 eye;
float haze(vec3 p){
 float d=distance(eye,p);
 return min(1.,1.-exp(-pow(d*.000226,1.74))+smoothstep(6200.,8100.,d)*.2);
}`
const landFrag=fogGLSL+`
varying vec3 xyz,nrm,vColor;
uniform sampler2D micro;
void main(){
 vec3 N=normalize(nrm);
 vec2 uv=xyz.xz+vec2(.45,.17)*xyz.y;
 float m1=texture2D(micro,uv*.004).r-.5;
 float m2=texture2D(micro,uv*.031).r-.5;
 float m3=texture2D(micro,uv*.0012).g-.5;
 float bands=sin(xyz.y*.73+3.*m1+uv.x*.046)*.07;
 vec3 rock=mix(vec3(.145,.117,.089),vec3(.265,.238,.215),.55+m3*1.25+bands);
 vec3 cover=mix(rock,vColor,smoothstep(.67,.985,N.y+m1*.3+m2*.2));
 cover=mix(vec3(.73,.60,.38),cover,smoothstep(1.,11.,xyz.y+m1*6.));
 float light=.49+.86*max(0.,dot(N,normalize(vec3(-.72,.85,-.37))));
 vec3 c=cover*light*(1.+m1*.59+m2*.47+m3*.6);
 c*=lit(xyz);
 c=mix(c,fogTint,haze(xyz));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`
function landMesh(grid,uniforms){
 // Compact away submerged cells. Split the archipelago for frustum culling.
 const group=new T.Group(),material=new T.ShaderMaterial({uniforms,vertexShader:landVert,fragmentShader:landFrag})
 const c1=new T.Color(0x124639),c2=new T.Color(0x70923d),col=new T.Color()
 const normal=V()
 for(let l=0;l<size-1;l+=128)for(let k=0;k<size-1;k+=128){
  const pos=[],norm=[],indices=[],shade=[],cache=new Map()
  function index(x,z){
   let key=idx(x,z)
   if(cache.has(key))return cache.get(key)
   const n=pos.length/3,y=grid[key]
   pos.push(toX(x),y,toZ(z))
   normal.set((grid[key-1]??y)-(grid[key+1]??y),2*spacing,(grid[key-size]??y)-(grid[key+size]??y)).normalize()
   norm.push(normal.x,normal.y,normal.z)
   col.copy(c1).lerp(c2,sat(.25+noise(x*.046,z*.046)+noise(x*.183,z*.183)*.33+.25*sat(y/220)))
   shade.push(col.r,col.g,col.b)
   cache.set(key,n)
   return n
  }
  for(let z=l;z<Math.min(l+128,size-1);z++)for(let x=k;x<Math.min(k+128,size-1);x++){
   let i=idx(x,z)
   if(Math.max(grid[i],grid[i+1],grid[i+size],grid[i+size+1])<-1)continue
   const a=index(x,z),b=index(x+1,z),c=index(x,z+1),d=index(x+1,z+1)
   indices.push(a,c,d,d,b,a)
  }
  if(!indices.length)continue
  const geo=new T.BufferGeometry()
  geo.setIndex(indices)
  for(const [name,data] of [['position',pos],['normal',norm],['shade',shade]])geo.setAttribute(name,new T.Float32BufferAttribute(data,3))
  const mesh=new T.Mesh(geo,material)
  mesh.geometry.computeBoundingSphere()
  // Collapse only interior grid points. Adjacent chunks retain shared borders.
  const remap=new Uint32Array(pos.length/3)
  for(const [key,n] of cache){
   const ix=key%size,iz=Math.floor(key/size)
   const boundary=ix===k||ix===k+128||iz===l||iz===l+128
   remap[n]=boundary?n:cache.get(idx(ix-ix%2,iz-iz%2))??n
  }
  const low=[]
  for(let j=0;j<indices.length;j+=3){
   let a=remap[indices[j]],b=remap[indices[j+1]],d=remap[indices[j+2]]
   if(a!==b&&a!==d&&b!==d)low.push(a,b,d)
  }
  mesh.userData.high=geo.index
  mesh.userData.low=new T.Uint16BufferAttribute(low,1)
  group.add(mesh)
 }
 return group
}

function noiseMap(){
 const arr=new Uint8Array(256*256*4),random=rand(173)
 for(let i=0;i<256*256;i++){
  const x=i%256,z=i>>8
  arr[i*4]=Math.floor(255*random())
  arr[i*4+1]=Math.floor(255*(.5+noise(x/4,z/4)*.73+noise(x/2,z/2)*.27))
  arr[i*4+2]=Math.floor(255*random())
  arr[i*4+3]=255
 }
 const m=new T.DataTexture(arr,256,256)
 m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipmapLinearFilter
 m.wrapS=m.wrapT=T.RepeatWrapping;m.generateMipmaps=true;m.needsUpdate=true
 return m
}

function ocean(uniforms){
 const mat=new T.ShaderMaterial({uniforms,vertexShader:`
 varying vec3 xyz;
 void main(){
  xyz=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,fragmentShader:fogGLSL+`
 varying vec3 xyz;
 uniform sampler2D micro;
 uniform sampler2D floorMap;
 uniform vec4 boats[3];
 uniform float seconds;
 void main(){
  vec2 p=xyz.xz;
  vec2 uv=(p-vec2(0.,-3350.))/11264.+vec2(.500488);
  float bed=texture2D(floorMap,uv).r*127.-95.;
  float t=seconds*.0095;
  vec3 v=normalize(eye-xyz);
  vec3 n1=texture2D(micro,p*vec2(.0019,.0047)+vec2(t,-t*.61)).rgb-.5;
  vec3 n2=texture2D(micro,p.yx*vec2(.007,.0016)+vec2(-t,t*.78)).rgb-.5;
  vec3 n3=texture2D(micro,p*vec2(.00021,.00035)).rgb-.5;
  vec3 N=normalize(vec3((n1.r+n2.b)*.19+n3.y*.075,1.,(n1.g+n2.g)*.18+n3.x*.052));
  float f=pow(1.-max(0.,dot(N,v)),4.);
  vec3 c=mix(vec3(.008,.074,.125),vec3(.005,.257,.298),smoothstep(-85.,-23.,bed+n3.g*24.));
  c=mix(c,vec3(.157,.59,.49),smoothstep(-26.,2.,bed+n1.g*8.));
  c*=1.+n3.g*.44+n1.g*.18;
  float glint=max(0.,dot(reflect(-v,N),normalize(vec3(-.62,.42,-1.))));
  c=mix(c,vec3(.35,.65,.76),f*.65);
  c+=vec3(1.,.914,.68)*(pow(glint,132.)*.42+pow(glint,1450.)*2.3);
  float wave=sin(bed*1.04+seconds*2.5+n1.g*4.+n2.b*2.);
  float foam=smoothstep(-9.,.2,bed+wave*1.6+n1.g*6.);
  c=mix(c,vec3(.8,.95,.97),foam*(.55+.32*wave)+smoothstep(.39,.58,n1.r+n2.g*.36)*.22);
  for(int i=0;i<3;i++){
   vec4 boat=boats[i];
   vec2 d=(p-boat.xy)/boat.w;
   float sa=sin(boat.z),ca=cos(boat.z);
   float x=abs(dot(d,vec2(ca,-sa)));
   float z=dot(d,vec2(sa,ca));
   float shade=(1.-smoothstep(13.,28.,x))*(1.-smoothstep(65.,91.,abs(z)));
   float wake=smoothstep(-80.,-38.,z)*(1.-smoothstep(70.,309.,z));
   float streak=abs(x-(.175*(z+60.)+11.));
   c*=1.-.65*shade;
   c=mix(c,vec3(.66,.89,.89),wake*clamp(.55+n2.r+n1.g,0.,1.)*(1.-smoothstep(0.,13.,streak)));
  }
  c*=lit(xyz);
  gl_FragColor=vec4(mix(c,fogTint,haze(xyz)),1.);
  #include <colorspace_fragment>
 }`})
 const mesh=new T.Mesh(new T.PlaneGeometry(64000,64000).rotateX(-Math.PI/2),mat)
 mesh.position.y=.02
 return mesh
}

function forest(root,elevation,seed,marks){
 const trees=[],random=rand(seed)
 for(const [x,z,w,h] of islands.slice(0,14)){
  for(let j=0;j<4200;j++){
   const u=x+(random()*2-1)*w,v=z+(random()*2-1)*h,y=elevation(u,v)
   if(y<9||y>285||Math.abs(elevation(u+5,v)-y)>2.8||Math.abs(elevation(u,v-6)-y)>3.2)continue
   if(noise(u*.007,v*.007)+random()*.42<.24)continue
   if(marks.some(m=>Math.hypot(u-m.x,v-m.z)<66))continue
   trees.push([u,y-2,v,random()*10+7,random()])
  }
 }
 const geometry=new T.IcosahedronGeometry(1,0).scale(.48,.61,.48).translate(0,.46,0)
 const mat=new T.MeshLambertMaterial({color:0xffffff})
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying float vDist;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvDist=length(mvPosition.xyz);')
  s.fragmentShader='varying float vDist;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   if(vDist>3600.)discard;
   outgoingLight=mix(outgoingLight,vec3(.473,.68,.738),1.-exp(-pow(vDist*.000226,1.74)));
   #include <opaque_fragment>
  `)
 }
 const groves=new T.Group(),point=new T.Object3D(),color=new T.Color(),cells=new Map()
 for(const tree of trees){
  const key=Math.floor(tree[0]/1050)+':'+Math.floor(tree[2]/1050)
  if(!cells.has(key))cells.set(key,[])
  cells.get(key).push(tree)
 }
 for(const cluster of cells.values()){
  const stand=new T.InstancedMesh(geometry,mat,cluster.length)
  cluster.forEach(([x,y,z,h,r],i)=>{
   point.position.set(x,y,z);point.scale.set(h*.93,h,h*.93);point.rotation.y=r*6
   point.updateMatrix();stand.setMatrixAt(i,point.matrix)
   stand.setColorAt(i,color.setHSL(.24+r*.12,.33+r*.27,.15+.135*r,T.SRGBColorSpace))
  })
  stand.computeBoundingSphere()
  groves.add(stand)
 }
 root.add(groves)
 return groves
}
export function buildIslands(renderer){
 const terrain=landData(),root=new T.Group()
 const uniforms={boats:{value:[new T.Vector4(),new T.Vector4(),new T.Vector4()]},sunMatrix:{value:new T.Matrix4()},sunStep:{value:0},sunDepth:{value:null},eye:{value:V()},micro:{value:noiseMap()},floorMap:{value:terrain.depth},fogTint:{value:horizon},seconds:{value:0}}
 const water=ocean(uniforms),tiles=landMesh(terrain.grid,uniforms)
 root.add(water,tiles)
 const sites=buildLandmarks(root,terrain.elevation,rand(245))
 const groves=forest(root,terrain.elevation,999,sites.marks)
 let shadow=renderer?bakeSun(root,water,renderer,uniforms):null
 renderer?.domElement.addEventListener('webglcontextrestored',()=>{shadow?.dispose();shadow=null})
 return {root,marks:sites.marks,elevation:terrain.elevation,reset(){
  root.position.set(0,-485,0)
 },update(t,camera){
  if(renderer&&!shadow)shadow=bakeSun(root,water,renderer,uniforms)
  sites.animate(t,uniforms.boats.value)
  uniforms.seconds.value=t
  const eye=uniforms.eye.value.copy(camera.position).sub(root.position)
  for(const stand of groves.children)stand.visible=stand.boundingSphere.distanceToPoint(eye)<(renderer?.getPixelRatio()<.9?2050:3600)
  for(const tile of tiles.children){
   const geo=tile.geometry,d=geo.boundingSphere.center.distanceTo(eye)
   const limit=(renderer?.getPixelRatio()<.9?1200:2050)+geo.boundingSphere.radius*.66
   geo.setIndex(d<limit?tile.userData.high:tile.userData.low)
  }
 }}
}

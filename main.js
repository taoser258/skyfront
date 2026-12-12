import * as T from 'three'
import {createEffects,transient} from './effects.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {fileLimit,cardUrl,unpackCard} from './challenge.mjs'
import {setupCoast,isCoastal,drawProfile} from './coast-race.js'
import {beginVoyage,postcard,voyages,islandChart} from './voyage.js'
import {courses,makeRace,best,time,debrief} from './race.js'
import {addPlume,engineSound} from './propulsion.js'
import {attitude,followCamera} from './attitude.js'
import {beginLog,logFlight,placeVisited,shotTaken,journal} from './journal.js'
import {paintSurface,paintKit,paints} from './livery.js'
import {makeJet} from './airframe.js'
const $=id=>document.getElementById(id),click=(id,f)=>$(id).onclick=f
const paths={
 jet:"M12 2Q10 3 10 9L2 15V17L10 15V19L7 21V22L12 21 17 22V21L14 19V15L22 17V15L14 9Q14 3 12 2Z",
 medal:"M5 3H19V9A7 7 0 0 1 5 9ZM5 5H2Q2 12 6 12M19 5H22Q22 12 18 12M12 16V21M7 21H17",
 book:"M12 6Q8 3 2 4V19Q8 18 12 21Q16 18 22 19V4Q16 3 12 6V21",
 mute:"M3 9H7L12 5V19L7 15H3ZM16 10L21 15M21 10L16 15",
 audio:"M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18",
 gear:"M10 2H14L15 5 17 6 20 6 22 10 20 12 20 14 21 16 18 20 15 19 14 22H10L9 19 6 20 3 16 4 14 4 12 2 10 4 6 7 6 9 5ZM15.5 12A3.5 3.5 0 1 1 8.5 12A3.5 3.5 0 1 1 15.5 12",
 full:"M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15",
 rotate:"M5 18C-4 14 4 9 12 9S26 14 20 17Q16 20 9 19L12 16M9 19L12 22M12 4V13",
 pilot:"M4 14V11A8 8 0 0 1 20 11V14L17 20H7ZM4 11L12 10 20 11 17 15H7ZM9 20V17H15V20",
 bay:"M3 7L12 2 21 7V17L12 22 3 17ZM3 7L12 12 21 7M12 12V22M7 5L17 10",
 reset:"M4 4V10H10M4 10A8.5 8.5 0 1 1 5 17",
 mouse:"M5 9A7 7 0 1 1 19 9V15A7 7 0 1 1 5 15ZM12 6V10",
 stack:"M2 7L12 2 22 7 12 12ZM2 12L12 17 22 12M2 17L12 22 22 17",
 left:"M15 6L9 12 15 18",right:"M9 6L15 12 9 18",
 take:"M2 18H22M3 11L6 14 20 8Q24 5 20 5L14 7 7 3 5 4 10 9 6 11 3 9Z",pause:"M8 6V18M16 6V18"
}
const icon=k=>'<svg viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.i)))
const configs=[
 ['均衡型',6,300,8,8,7],['重火力型',10,480,6,6,10],['轻装型',4,180,10,10,5]
]
const modes=['空域遭遇战','无尽生存','自由飞行','落日竞速','海岛巡礼','群岛竞速']
const fleet=[
 ['苍蛙','双发隐身战斗机',0,0,'12 0 14 5 15 11 22 18 22 20 16 19 16 23 8 23 8 19 2 20 2 18 9 11 10 5'],
 ['薄荷','单发飞翼战斗机',-1,2,'12 1 16 10 24 18 24 20 20 19 12 23 4 19 0 20 0 18 8 10'],
 ['涟漪','双发宽翼战斗机',1,-1,'12 0 14 6 15 10 24 16 24 18 16 19 17 22 12 24 7 22 8 19 0 18 0 16 9 10 10 6'],
 ['双生','单发双座战斗机',0,1,'12 0 14 6 15 12 21 18 21 19 15 20 16 23 12 22 8 23 9 20 3 19 3 18 9 12 10 6']
]
let coast=null
const lastTrack=[0,3]
let load=0,mode=0,model=0,course=0,race=null,photo=null,friend=null
const rating=i=>Math.min(10,configs[load][i]+(i<5?fleet[model][i-1]:0))
function choose(k){
 load=k
 $('spec').innerHTML=['速度','机动','火力'].map((v,i)=>'<div class="stat">'+v+'<div class="track"><i style="width:'+rating(3+i)*10+'%"></i></div></div>').join('')
 const glyph='<path d="M1 0L12 4H49L57 0H61L60 5H65V10H60L61 15H57L49 11H12L1 15 4 9H0V6H4Z"/>'
 $('loads').innerHTML=configs.map(([name,m,g],i)=>'<button class="card '+(i===k?'active':'')+'"><svg viewBox="0 0 86 56"><g transform="rotate(-26 43 28)">'+[2,3,1].slice(i,i+1).map(n=>Array.from({length:n},(_,j)=>'<g transform="translate('+(11+(j-(n-1)/2)*5)+' '+(21+(j-(n-1)/2)*18)+')">'+glyph+'</g>').join('')).join('')+'</g></svg><div><b>'+name+'</b><small>导弹 × '+m+'　机炮 × '+g+'</small></div></button>').join('')
 ;[...$('loads').children].forEach((el,i)=>el.onclick=()=>choose(i))
}
choose(0)
function route(i){
 course=i
 const group=Number(isCoastal(i)),base=group*3
 lastTrack[group]=i
 const hasFriend=friend?.course===i
 $('duelTitle').textContent=hasFriend?'对手 '+time(friend.total):friend?'返回好友挑战':'好友挑战'
 $('duel').dataset.active=hasFriend
 $('start').lastChild.textContent=hasFriend?'迎战好友':'开始竞速'
 $('routes').innerHTML=courses.slice(base,base+3).map(([name,level,points],local)=>{
  const j=base+local
  const pb=best(j)
  return '<button class="card '+(j===i?'active':'')+'"><svg viewBox="0 0 90 56"><polyline points="'+points.map(([x,y],k)=>[5+7*k,28+(group?.018:.053)*x+y*.019].join(',')).join(' ')+'"/></svg><div><b>'+name+'</b><small>'+level+' · '+(pb?time(pb.total):'12 环')+'</small></div></button>'
 }).join('')
 Array.from($('routes').children).forEach((b,k)=>b.onclick=()=>route(k+base))
}
let voyage=null,trip=0
function chooseTrip(k){
 trip=k
 $('islandRoutes').innerHTML=voyages.map(({title,icon,desc},i)=>'<button class="card '+(i===trip?'active':'')+'"><svg viewBox="0 0 90 56"><path d="'+icon+'"/></svg><div><b>'+title+'</b><small>'+desc+'</small></div></button>').join('')
 Array.from($('islandRoutes').children).forEach((b,i)=>b.onclick=()=>chooseTrip(i))
}
const order=[0,4,5,3,1,2]
function mission(d){
 if(!$('paintBar').hidden)openPaint(false)
 mode=order[(order.indexOf(mode)+d+order.length)%order.length]
 const racing=mode===3||mode===5
 $('mode').textContent=modes[mode]
 $('duel').hidden=!racing
 $('raceLink').classList.toggle('active',mode===3)
 $('islandRoutes').hidden=mode!==4
 if(mode===4)chooseTrip(trip)
 $('loads').hidden=racing||mode===4;$('routes').hidden=!racing
 $('loadTitle').textContent=mode===4?'群岛航线':racing?'竞速航线':'作战挂载'
 $('start').lastChild.textContent=mode===4?'出发航拍':racing?'开始竞速':'起飞出击'
 $('spec').style.visibility=(racing||mode===4)?'hidden':''
 if(racing)route(lastTrack[Number(mode===5)])
}
mission(0);click('next',()=>mission(1));click('prev',()=>mission(-1))
const missionCopy=[
 ['三波挑战','击破三波无人机，迎战领队机。'],
 ['生存挑战','连续迎接新一波对手，挑战最高分。'],
 ['自由练习','在云海穿环，熟悉操控和自由视角。'],
 ['计时挑战','选择三条航线之一，导出好友挑战卡。'],
 ['航拍探索','飞越晴岚群岛，收集五处地标的明信片。'],
 ['低空竞速','飞越跨海大桥和山脊，留意净空与下一环高度。']
]
function openMissions(){
 const cards=order.map(i=>{
  const [tag,desc]=missionCopy[i]
  return '<button class="route-option" data-mode="'+i+'" aria-pressed="'+(mode===i)+'"><img alt="" src="'+COVERS[i]+'"><span>'+modes[i]+'<small>'+desc+'</small></span><em>'+(mode===i?'当前任务':tag)+'</em></button>'
 }).join('')
 $('panel').className='panel board'
 $('panel').innerHTML='<div class="board-top"><h2>选择任务</h2><button id="closeBoard" aria-label="返回机库">×</button></div><div class="board-grid">'+cards+'</div>'
 $('overlay').hidden=false
 click('closeBoard',closePanel)
 $('panel').querySelectorAll('[data-mode]').forEach(option=>option.onclick=()=>{
  mode=Number(option.dataset.mode);mission(0);closePanel()
  $('start').focus({preventScroll:true})
 })
}
click('missions',openMissions);click('mode',openMissions)
click('raceLink',()=>{mode=mode===3?0:3;mission(0)})
const renderer=new T.WebGLRenderer({canvas:$('view'),alpha:true,antialias:true})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.08,12000)
const env=new T.TextureLoader().load(SKY)
env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace
const models=[makeJet(env)]
const liveries=[0,0,0,0]
try{
 const saved=JSON.parse(localStorage.skyLiveries||'[]')
 liveries.forEach((_,i)=>{if(Number.isInteger(saved?.[i])&&paints[saved[i]])liveries[i]=saved[i]})
}catch{}
function syncPaint(){
 const scheme=liveries[model]
 models[model].paint.set(scheme)
 $('paintLabel').textContent=fleet[model][0]+' / '+paints[scheme][0]
 Array.from($('palette').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===scheme))
}
function openPaint(show){
 $('paintBar').hidden=!show
 document.querySelector('footer').hidden=show
 $('paint').classList.toggle('on',show)
 $('paint').setAttribute('aria-pressed',show)
 if(show)syncPaint()
}
paints.forEach(([name,base,stripe,trim],i)=>{
 const b=document.createElement('button')
 b.innerHTML='<i style="background:linear-gradient(119deg,'+base+' 0 48%,'+stripe+' 48% 59%,'+trim+' 59% 64%,'+base+' 64%)"></i>'+name
 b.onclick=()=>{
  liveries[model]=i;syncPaint()
  try{localStorage.skyLiveries=JSON.stringify(liveries)}catch{}
 }
 $('palette').append(b)
})
click('paint',()=>openPaint($('paintBar').hidden))
click('paintDone',()=>openPaint(false))
let {jet,flaps,doors,fires,tips,stores}=models[0]
let preferHD=HD
const hdLoader=HD?require('./detail.js').detail:null
function prepareAircraft(i){
 const a=models[i]
 if(!a.classic){
  a.classic=a.jet.children.filter(o=>!a.tips.includes(o)&&!a.fires.includes(o))
  a.originalTip=a.tips[1].position.clone()
  a.originalExhaust=a.fires.map(o=>o.position.clone())
  a.fires.forEach(addPlume)
  a.paint=paintKit(i)
  a.paintMaterials.forEach(m=>paintSurface(m,a.paint.state))
 }
 syncPaint()
 if(preferHD&&!a.pending){
  a.pending=hdLoader(i,env).then(h=>{
   a.paint.state.paintLift.value=h.lift
   paintSurface(h.body.material,a.paint.state,h.size,true)
   a.hd=h;a.jet.add(h.body)
   if(i===model)syncDetail()
  }).catch(err=>{console.error(err);a.failed=true;if(i===model)syncDetail()})
 }
 syncDetail()
}
function syncDetail(){
 const a=models[model],h=a.hd
 const cutaway=bay&&!playing&&!paused
 const using=!!(preferHD&&h&&!cutaway)
 if(HD){
  $('detail').hidden=false
  $('detail').textContent=!preferHD?'经典':a.failed?'经典 · 加载失败':cutaway?'结构预览':using?'HD 高清':'加载中'
  $('detail').classList.toggle('on',using)
 }
 a.using=using
 a.classic.forEach(o=>o.visible=!using)
 if(h)h.body.visible=using
 tips.forEach((tip,k)=>{
  tip.position.copy(a.originalTip)
  if(using)tip.position.fromArray(h.tip)
  tip.position.x*=k?1:-1
 })
 fires.forEach((o,k)=>{
  if(using)o.position.set((k?1:-1)*h.exhaust[0],0,h.exhaust[1])
  else o.position.copy(a.originalExhaust[k])
 })
}
click('detail',()=>{preferHD=!preferHD;prepareAircraft(model)})
function selectModel(i){
 if(playing)return
 scene.remove(jet)
 model=i
 models[i]??=makeJet(env,i)
 ;({jet,flaps,doors,fires,tips,stores}=models[i])
 scene.add(jet)
 prepareAircraft(i)
 document.querySelector('h1').textContent=fleet[i][0]
 document.querySelector('.sub').textContent=fleet[i][1]
 $('serial').textContent='CF-0'+(i+1)
 Array.from($('fleet').children).forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
 choose(load)
}
fleet.forEach(([name,desc,,,shape],i)=>{
 const b=document.createElement('button')
 b.id='plane'+i;b.title=desc;b.setAttribute('aria-pressed',i===0)
 b.innerHTML='<svg viewBox="0 0 24 24"><polygon points="'+shape+'"/></svg>'+name
 b.onclick=()=>selectModel(i);$('fleet').append(b)
})
const ambient=new T.HemisphereLight(0xe9f3ff,0x90aaca,1.98);scene.add(jet,ambient)
const sun=new T.DirectionalLight(0xfff4de,2.5)
sun.position.set(-6,12,-5);scene.add(sun)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.1,far:35});sun.shadow.normalBias=0;sun.shadow.bias=-.00042
let W,H,scale=1,playing=false,paused=false,spin=false,bay=false,zoom,yaw,tilt,aim,drag=null,openness=0
const clamp=T.MathUtils.clamp
function resize(){
 W=innerWidth;H=innerHeight;cam.aspect=W/H;renderer.setPixelRatio(Math.min(devicePixelRatio,1.65)*scale);renderer.setSize(W,H)
 $('hud').width=W;$('hud').height=H
}
onresize=resize;resize()
function preset(a=-.84,b=.54,z=1,target=0){
 yaw=a;tilt=b;zoom=z;aim=target;spin=false;bay=b<0
 if(models[model].classic)syncDetail()
 for(let [k,t] of [['rotate',spin],['cockpit',target!==0],['bay',bay]])$(k).classList.toggle('on',t)
}
prepareAircraft(0);preset();for(let k of ['reset','home'])click(k,()=>preset())
click('rotate',()=>{$('rotate').classList.toggle('on',spin=!spin)})
click('cockpit',()=>aim?preset():preset(1.1,.33,2.65,-4.38))
click('bay',()=>bay?preset():preset(.56,-1.17,1.42))
let canvas=$('view')
canvas.onpointerdown=e=>{if(playing&&!photo)return;canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];spin=false;$('rotate').classList.remove('on')}
canvas.onpointermove=e=>{if(!drag||playing&&!photo)return;yaw+=(e.clientX-drag[0])*.008;tilt=clamp(tilt+(e.clientY-drag[1])*.008,-1.52,1.52);drag=[e.clientX,e.clientY]}
canvas.onpointerup=canvas.onpointercancel=()=>drag=null
canvas.onwheel=e=>{if(photo){zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.45,2.8);return}if(!playing)zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.65,3)}
function hangar(dt,t){
 if(spin)yaw+=dt*.34
 let dist=Math.max(32,(W<H?40:51)*H/W)*(aim?1:[1,1.14,1.1,1][model])/zoom
 cam.position.set(Math.sin(yaw)*Math.cos(tilt)*dist,Math.sin(tilt)*dist,-Math.cos(yaw)*Math.cos(tilt)*dist+aim)
 cam.lookAt(0,aim?1:0,aim);cam.setViewOffset(W,H,-W*(W>H?.024:-.042),H*.024,W,H)
 jet.position.y=Math.sin(t*.75)*.065;jet.rotation.z=Math.sin(t*.55)*.009
}
let last=performance.now()
function loop(now){
 let dt=clamp((now-last)/1000,0,.06);last=now
 if(photo)photoView()
 else if(!playing&&!paused)hangar(dt,now*.001)
 else if(playing&&!paused)fly(dt)
 if(!paused)openness=T.MathUtils.damp(openness,bay?1:0,7,dt)
 doors.forEach((o,i)=>{o.rotation.z=(i?1:-1)*openness*1.47;stores[i].position.y=-1.07-.44*openness})
 if(voyage&&playing&&!paused&&voyage.queued!==null){
  const site=voyage.queued
  const name=voyage.capture(renderer,scene,cam,jet)
  placeVisited(site)
  tone(620,1240,.28);notice('已收录 · '+name,1.7)
  if(voyage.done)finish(true)
 }
 renderer.render(scene,cam)
 requestAnimationFrame(loop)
}
requestAnimationFrame(loop)




const V=(...a)=>new T.Vector3(...a),rand=(a,b)=>a+Math.random()*(b-a),tau=2*Math.PI
const world=new T.Group(),sky=new T.Mesh(new T.SphereGeometry(8500,48,24),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{tex:{value:env},dusk:{value:0},baySky:{value:0}},
 vertexShader:'varying vec3 dir;void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 dir;uniform sampler2D tex;uniform float dusk,baySky;
 void main(){
 vec3 d=normalize(dir);
 float u=atan(d.x,-d.z)*.55+.5;
 u=abs(fract(u*.5)*2.-1.);
 float v=.65+d.y*1.02;
 vec3 c=texture2D(tex,vec2(.01+u*.98,clamp(v,.012,.99))).rgb;
 c=mix(c,vec3(.015,.123,.305),smoothstep(.92,1.15,v));
 c=mix(c,vec3(.025,.15,.24),1.-smoothstep(-.32,.16,v));
 float lum=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(lum),c,.79);
 float halo=max(0.,dot(d,normalize(vec3(-.6,1.2,-.5))));
 c+=vec3(.6,.49,.36)*pow(halo,12.);
 if(baySky>.5){
  c=mix(vec3(.473,.68,.738),c,smoothstep(.0,.19,d.y));
  c+=vec3(1.,.91,.69)*exp(-length(d-normalize(vec3(-.62,.42,-1.)))*11.);
 }
 if(dusk>.5){
  vec3 sunset=normalize(vec3(.34,.105,-1.));
  float r=length(d-sunset);
  float horiz=exp(-abs(d.y-.03)*5.);
  vec3 high=mix(vec3(.034,.044,.14),vec3(.81,.29,.17),horiz);
  vec3 low=mix(vec3(.057,.041,.107),vec3(1.,.60,.35),pow(lum,2.8));
  c=mix(low,high+lum*.08,smoothstep(-.13,.06,d.y));
  c+=vec3(1.,.40,.072)*exp(-r*5.)+vec3(1.,.83,.5)*(1.-smoothstep(.035,.038,r));
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`
}))
sky.renderOrder=-5
scene.add(world,sky);world.visible=sky.visible=false
function lighting(dusk,island=false){
 sky.material.uniforms.baySky.value=Number(island)
 sky.material.uniforms.dusk.value=Number(dusk)
 sun.position.set(...(dusk?[5,3.4,-12]:[-6,12,-5]))
 sun.color.setHex(dusk?0xffb170:0xfff4de)
 ambient.color.setHex(dusk?0xb0bafa:0xe9f3ff)
 ambient.groundColor.setHex(dusk?0x957189:0x90aaca)
 cloudMat.color.setHex(dusk?0xfaac83:0xffffff)
}
const ctx=$('hud').getContext('2d'),keys={},mobile=matchMedia('(pointer:coarse)').matches
let stats={kills:0,score:0,wins:0,rings:0}
try{Object.assign(stats,JSON.parse(localStorage.skyRecords||'{}'))}catch{}
let ac,engine,gain,sound=false,assist=true,invert=false,first=false,stick=null
function audio(){
 if(!ac){
 ac=new AudioContext()
 gain=ac.createGain();gain.gain.value=0;gain.connect(ac.destination);engine=engineSound(ac,gain)
 }
 ac.resume()
}
function tone(f,end,dur,vol=.08,type='sine'){
 if(!sound)return
 const osc=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime
 osc.type=type;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(end,t+dur)
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur)
 osc.connect(g).connect(ac.destination);osc.start();osc.stop(t+dur)
}
function toggleSound(){audio();sound=!sound;if(!sound){gain.gain.value=0}$('sound').innerHTML=icon(sound?'audio':'mute');tone(450,920,.22)}
click('sound',toggleSound);click('full',()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
function modal(title,body,buttons){
 $('panel').className='panel'
 $('overlay').hidden=false
 $('panel').innerHTML='<h2>'+title+'</h2>'+body+buttons.map(([name],i)=>'<button class="'+(!i?'primary':'')+'">'+name+'</button>').join('')
 ;[...$('panel').querySelectorAll('button')].forEach((el,i)=>el.onclick=buttons[i][1])
}
const row=(k,v)=>'<p>'+k+'<b>'+v+'</b></p>',closePanel=()=>$('overlay').hidden=true
function duelPanel(rival=friend,error=''){
 const intro='<div class="note">让朋友把达标后的挑战卡以 PNG 原文件发给你。导入后，青色飞机会沿着朋友的轨迹飞行，每道环都会比较用时。</div>'
 const info=rival?'<div class="compare"><small>好友挑战  /  '+courses[rival.course][0]+'</small><strong>'+time(rival.total)+'</strong>'+row('飞机',fleet[rival.model][0])+row('穿环 / 完美穿心',rival.hits+' / '+rival.perfect)+row('你的最佳',best(rival.course)?time(best(rival.course).total):'尚无纪录')+'</div>':''
 const actions=[]
 if(rival)actions.push(['选择这条航线',()=>{friend=rival;course=friend.course;mode=isCoastal(course)?5:3;lastTrack[Number(mode===5)]=course;mission(0);closePanel()}])
 actions.push([rival?'更换挑战卡':'选择 PNG 挑战卡',()=>{$('cardFile').value='';$('cardFile').click()}])
 if(friend)actions.push(['移除对手',()=>{friend=null;mission(0);closePanel()}])
 actions.push(['返回机库',closePanel])
 modal('好友挑战',info+(error?'<div class="note hint-error" id="fileError"></div>':intro)+'<div class="note">也可把图片拖入机库。轨迹仅在本次打开游戏时有效，不会覆盖个人纪录。</div>',actions)
 if(error)$('fileError').textContent=error
}
let importId=0
async function readChallenge(file){
 if(!file||playing||paused)return
 const request=++importId
 try{
  if(file.size>fileLimit)throw new Error('图片过大，请选择游戏生成的挑战卡。')
  const entry=unpackCard(new Uint8Array(await file.arrayBuffer()))
  if(request===importId&&!playing&&!paused)duelPanel(entry)
 }catch(err){
  if(request===importId&&!playing&&!paused)duelPanel(friend,err.message)
 }
}
click('duel',()=>duelPanel())
$('cardFile').onchange=()=>readChallenge($('cardFile').files[0])
window.addEventListener('dragover',e=>{
 if(!e.dataTransfer.types.includes('Files'))return
 e.preventDefault()
 if(!playing&&!paused)$('dropHint').hidden=false
})
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('dropHint').hidden=true})
window.addEventListener('drop',e=>{
 e.preventDefault();$('dropHint').hidden=true
 readChallenge(e.dataTransfer.files[0])
})
const raceTimes=()=>courses.map((_,i)=>best(i))
click('records',()=>{
 modal('飞行日志',journal(stats,courses,raceTimes(),time),[['返回机库',closePanel]])
 $('panel').classList.add('logbook')
})
function guide(){modal('操作指南',row('鼠标左右 / 后拉 / 前推','微调转向 / 抬头 / 低头')+row('加速 / 减速 / 加力','W / S / 空格')+row('主转向 / 滚转','A D / Q E')+row('机炮 / 导弹','左键 / 右键')+row('跟随 / 闪避 / 改平','按住 T / R / X')+row('视角 / 暂停 / 音效','V / Esc 或 P / M')+'<p>起飞后移动鼠标即可操纵。停手保持当前姿态，按住 X 改平。按 C 自由观察，再按 C 返回驾驶。方向键也可控制机头，J 和 F 可代替左右键。触屏拖动左侧控制方向，点右上角改平或切换座舱。</p><p>遭遇战清除三波无人机即可获胜。自由飞行中穿越金环可累积得分。</p><p>海岛巡礼中，飞近地标至 970 米内并保持取景 1.25 秒即可航拍。按住 T 跟随，航程结束可导出明信片。</p><p>群岛竞速中，接近地形会提示拉升，触地结束本局。白点代表当前高度。两种竞速均限时 3 分钟，共 12 环，至少穿过 8 环才计入纪录。漏环加 4 秒，穿心补更多加力。按 T 跟随进入练习，不更新纪录。按 P 暂停可拍照。</p>',[['知道了',playing?pauseMenu:closePanel]])}
click('guide',guide)
let sensitivity=100
try{const pref=JSON.parse(localStorage.skyPilot||'{}');sensitivity=clamp(Number(pref.sensitivity)||100,25,200);invert=!!pref.invert}catch{}
function savePilot(){try{localStorage.skyPilot=JSON.stringify({sensitivity,invert})}catch{}}
function settings(){modal('飞行设置','<label>鼠标灵敏度　<b id="senseValue">'+sensitivity+'%</b><input id="sense" style="display:block;width:100%;accent-color:#ffda47;margin:14px 0" type="range" min="25" max="200" step="5" value="'+sensitivity+'"></label>'+row('画面精度',scale===1?'高清':'流畅')+row('瞄准辅助',assist?'开启':'关闭')+row('鼠标抬头方向',invert?'前推':'后拉'),[['完成',playing?pauseMenu:closePanel],['切换画面精度',()=>{scale=scale===1?.7:1;resize();settings()}],['切换瞄准辅助',()=>{assist=!assist;settings()}],['切换俯仰方向',()=>{invert=!invert;savePilot();settings()}],['音效 '+(sound?'开':'关'),()=>{toggleSound();settings()}]])
 $('sense').oninput=e=>{sensitivity=+e.target.value;$('senseValue').textContent=sensitivity+'%';savePilot()}
}
click('settings',settings)
const fx=createEffects(world)
let g,targets,bullets,clouds,rings,trail,lastShot
const trailLines=[-1,1].map(()=>{
 const geo=new T.BufferGeometry(),cols=[]
 for(let j=0;j<40;j++)cols.push(1,1,1,(1-j/39)*.84)
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(120),3))
 geo.setAttribute('color',new T.Float32BufferAttribute(cols,4))
 let o=new T.Line(geo,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
 o.frustumCulled=false
 return o
})
function wingTrails(shift,dt,visible){
 for(let pair of trail)for(let p of pair)p.add(shift)
 trail.unshift(tips.map(o=>o.position.clone().applyQuaternion(jet.quaternion)))
 if(trail.length>40)trail.pop()
 trailLines.forEach((line,i)=>{
 let geo=line.geometry,attr=geo.attributes.position
 line.material.opacity=T.MathUtils.damp(line.material.opacity,visible?1:0,4,dt)
 trail.forEach((pts,j)=>attr.setXYZ(j,...pts[i].toArray()))
 geo.setDrawRange(0,trail.length);attr.needsUpdate=true
 })
}
const temp=new T.Object3D()
const mouse={x:0,y:0}
let locked=false
function clearKeys(){
 for(let key in keys)keys[key]=false
 stick=null;mouse.x=mouse.y=0
 if(g)g.yawRate=g.pitchRate=g.rollRate=0
}
function capture(){
 if(mobile||!canvas.requestPointerLock||document.pointerLockElement||!playing||paused)return
 try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
}
function release(){if(document.pointerLockElement===canvas)document.exitPointerLock()}
document.addEventListener('pointerlockchange',()=>{
 const had=locked
 locked=document.pointerLockElement===canvas
 mouse.x=mouse.y=0
 if(locked&&(!playing||paused))release()
 else if(had&&!locked&&playing&&!paused)pauseMenu()
})
canvas.addEventListener('mousemove',e=>{
 if(!playing||paused||mobile||e.sourceCapabilities?.firesTouchEvents)return
 const factor=.00175*sensitivity/100
 if(g.view.active){
  g.view.azimuth-=e.movementX*factor*2
  g.view.elevation=clamp(g.view.elevation-e.movementY*factor*2,-1.48,1.48)
  return
 }
 mouse.x=clamp(mouse.x+e.movementX*factor,-.43,.43)
 mouse.y=clamp(mouse.y+e.movementY*factor*(invert?-1:1),-.43,.43)
})
canvas.addEventListener('mousedown',e=>{
 if(!playing||paused||mobile)return
 e.preventDefault()
 if(!locked)capture()
 if(e.button===0)keys.Mouse0=true
 if(e.button===2)keys.Mouse2=true
})
window.addEventListener('mouseup',e=>keys['Mouse'+e.button]=false)
canvas.oncontextmenu=e=>{if(playing)e.preventDefault()}
function pauseMenu(){
 if(!playing)return
 paused=true;release();clearKeys();if(gain){gain.gain.value=0}
 modal('飞行暂停',row(fleet[model][0]+' · '+modes[mode],voyage?voyage.plan.title:race?race.title:configs[load][0])+(race?row('当前用时',time(g.t+race.penalty)):row('本局得分',g.score)),[['继续飞行',resume],['拍照模式',takePhoto],['操作指南',guide],['飞行设置',settings],['结束本局',()=>finish(false)]])
}
function resume(){closePanel();paused=false;last=performance.now();capture()}
click('pause',pauseMenu)
onblur=()=>{clearKeys();if(playing&&!paused)pauseMenu()}
onkeydown=e=>{
 if(photo){if(e.code==='Escape'||e.code==='KeyP')leavePhoto();return}
 if(e.code==='KeyP'&&playing&&!paused&&!e.repeat){pauseMenu();return}
 if(e.code==='Escape'){if(e.repeat)return;if(!playing&&$('overlay').hidden&&!$('paintBar').hidden){openPaint(false);return}if(playing){if(paused)resume();else pauseMenu()}else if(paused)hangarBack();else closePanel();return}
 if(!playing||paused)return
 if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()
 keys[e.code]=true
 if(e.code==='KeyC'&&!e.repeat){
  const view=g.view
  view.active=!view.active;mouse.x=mouse.y=0
  if(!view.active){view.x=Math.atan2(Math.sin(view.x),Math.cos(view.x));view.azimuth=view.elevation=0}
 }
 if(e.code==='KeyV'&&!e.repeat)toggleView()
 if(e.code==='KeyM'&&!e.repeat)toggleSound()
}
onkeyup=e=>keys[e.code]=false
function toggleView(){
 first=!first
 $('touchCamera').textContent=first?'外观':'座舱'
}
click('touchCamera',()=>{if(playing&&!paused)toggleView()})
click('touchLevel',()=>{
 if(!playing||paused)return
 g.levelTime=1.35
 mouse.x=mouse.y=0
 notice('正在改平',.88)
})
for(let [el,key] of [['follow','KeyT'],['shoot','KeyJ'],['rocket','KeyF'],['boost','ShiftLeft']]){
 let b=$(el);b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[key]=true}
 b.onpointerup=b.onpointercancel=()=>keys[key]=false
}
canvas.addEventListener('pointerdown',e=>{if(!stick&&e.pointerType!=='mouse'&&playing&&!paused){canvas.setPointerCapture(e.pointerId);stick={id:e.pointerId,x:e.clientX,y:e.clientY,u:0,v:0}}})
canvas.addEventListener('pointermove',e=>{if(stick?.id===e.pointerId){stick.u=clamp((e.clientX-stick.x)/65,-1,1);stick.v=clamp((stick.y-e.clientY)/65,-1,1)}})
for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{if(stick?.id===e.pointerId)stick=null})
let pinch=0
canvas.addEventListener('touchmove',e=>{
 if((playing&&!photo)||e.touches.length!==2)return
 drag=null
 let [a,b]=e.touches,d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
 if(pinch)zoom=clamp(zoom*d/pinch,.65,3)
 pinch=d
})
canvas.addEventListener('touchend',()=>pinch=0)
function basic(color,props){return new T.MeshBasicMaterial({color,...props})}
const ringGeo=new T.TorusGeometry(42,1.2,8,80),gold=basic(0xffdd41)
function create(geo,m,pos,size=1,parent=world){
 let o=new T.Mesh(geo,m);o.position.copy(pos);o.scale.setScalar(size);parent.add(o);return o
}
// Flatten the airframe into two low-overhead material groups for distant traffic.
const drone=new T.Group()
const surfaces=[[],[]]
jet.updateMatrixWorld(true)
jet.traverse(o=>{
 if(!o.isMesh||o.material.transparent||tips.includes(o))return
 const copy=o.geometry.clone().applyMatrix4(o.matrixWorld)
 surfaces[o.material.color.r>.3?0:1].push(copy)
})
surfaces.forEach((list,i)=>{
 const m=new T.MeshStandardMaterial({color:i?0x242a2e:0x66717a,roughness:.56,metalness:.31,side:T.DoubleSide})
 let body=create(mergeGeometries(list),m,V(),1,drone)
 body.scale.set(1.46,1.18,1.13)
})
drone.rotation.y=Math.PI
const puff=document.createElement('canvas');puff.width=puff.height=256
let pc=puff.getContext('2d')
for(let i=0;i<90;i++){
 let x=rand(36,220),y=rand(84,180),r=rand(12,36)
 let f=pc.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,'#ffffff66');f.addColorStop(1,'#ffffff00')
 pc.fillStyle=f;pc.fillRect(0,0,256,256)
}
let cloudMat=new T.SpriteMaterial({map:new T.CanvasTexture(puff),transparent:true,opacity:.49,depthWrite:false})
function wave(){
 g.wave++;g.wait=0
 let count=mode===0?g.wave+1:Math.min(2+g.wave,8)
 for(let i=0;i<count;i++){
 let d=new T.Group();d.add(drone.clone());world.add(d)
 d.position.set(i===0?0:(i%2?1:-1)*rand(105,330),i?rand(-85,95):10,-440-i*100).applyQuaternion(g.q)
 const leader=i===count-1&&g.wave%3===0
 if(leader){
 d.scale.setScalar(2.4)
 for(let j of [-1,1]){
 let pod=drone.clone();pod.scale.setScalar(.56);pod.position.set(j*11,1,6);d.add(pod)
 }
 }
 let hp=leader?42:g.wave===1?4:7
 targets.push({o:d,hp,max:hp,leader,clock:rand(3,7),phase:rand(0,tau),speed:leader?68:rand(28,51)})
 }
 g.hp=Math.min(100,g.hp+18);notice('第 '+g.wave+' 波   /   '+count+' 架无人机',2.1)
}
function notice(msg,duration=1.3){g.msg=msg;g.timer=duration}
function gate(){
 let a=rings.length?rand(-.36,.36):0
 let p=V(a*430,rand(-58,58),-470).applyQuaternion(g.q)
 if(rings.length)p.add(rings.at(-1).position)
 let o=create(ringGeo,gold,p);o.quaternion.copy(g.q);rings.push(o)
}
function start(){
 beginLog(raceTimes())
 openPaint(false)
 document.activeElement?.blur();playing=true;resume();clearKeys();first=false;$('touchCamera').textContent='座舱';bay=false;syncDetail()
 $('hangar').hidden=true;$('pause').hidden=$('hud').hidden=false;$('touch').hidden=!mobile
 canvas.style.cursor='crosshair'
 cam.clearViewOffset();cam.fov=61;cam.updateProjectionMatrix()
 world.clear();world.visible=sky.visible=true
 jet.visible=true;jet.position.set(0,0,0)
 for(let line of trailLines){world.add(line);line.material.opacity=0}
 targets=[];bullets=[];fx.reset();clouds=[];rings=[];trail=[];lastShot=0
 g={q:new T.Quaternion(),levelTime:0,distance:0,peak:0,t:0,hp:100,speed:85,alt:2400,heading:0,pitch:0,bank:0,yawRate:0,pitchRate:0,rollRate:0,view:{active:false,x:0,y:0,azimuth:0,elevation:0},boost:100,score:0,kills:0,wave:0,missiles:configs[load][1],ammo:configs[load][2],cool:0,gun:0,reload:0,wait:0,timer:0,hit:0,roll:0,dodge:0,rings:0,combo:0,chain:0}
 for(let i=0;i<(mode>=4?15:65);i++){
 let o=new T.Sprite(cloudMat);o.scale.set(480,270,1);o.position.set(rand(-1500,1500),rand(-470,90),rand(-1500,1500));if(mode>=4)o.position.y=710+rand(0,340);clouds.push(o);world.add(o)
 }
 race=null;voyage=null;coast=null;lighting(mode===3,mode>=4)
 for(let id of ['shoot','rocket'])$(id).hidden=mode>=3
 if(mode===4){
  voyage=beginVoyage(trip,world,g,renderer)
  notice('飞近地标  ·  保持取景 1.25 秒',3)
 }else if(mode===3||mode===5){
  race=makeRace(course,world,rings,i=>(models[i]??=makeJet(env,i)).jet,friend?.course===course?friend:null)
  if(mode===5)coast=setupCoast(islandChart(renderer),course,world,g,rings)
  notice(race.title+'  ·  8 环达标  /  漏环 +4 秒',2.3)
 }else if(mode===2){for(let j=0;j<6;j++)gate();notice('穿越金色飞行环',3)}else wave()
 tone(180,720,.6)
}
click('start',start)
function hangarBack(){
 lighting(false);race=null;voyage=null;coast=null;mission(0);playing=paused=false;closePanel();clearKeys();world.visible=sky.visible=false;world.clear();preset()
 $('hangar').hidden=false;$('pause').hidden=$('hud').hidden=$('touch').hidden=true
 tips.forEach(o=>o.visible=true);jet.visible=true;jet.rotation.set(0,0,0);cam.fov=32;cam.updateProjectionMatrix();canvas.style.cursor=''
 fires.forEach(o=>o.userData.off());flaps.forEach(o=>o.rotation.x=0);models[model].hd?.flap.value.set(0,0)
}
function downloadCanvas(source,filename,trace){
 const a=document.createElement('a')
 a.href=trace?cardUrl(source,trace):source.toDataURL('image/png');a.download=filename+'.png';a.click()
}
function photoView(){
 cam.position.set(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),-Math.cos(yaw)*Math.cos(tilt)).multiplyScalar(31/zoom).applyQuaternion(g.q)
 cam.lookAt(0,0,0)
 ;(voyage?.terrain??coast?.chart)?.update(g.t,cam)
}
function takePhoto(){
 photo={cam:cam.clone(),visible:jet.visible}
 jet.visible=true;cam.fov=40;cam.updateProjectionMatrix()
 closePanel();$('photoTools').hidden=false
 $('hud').hidden=$('touch').hidden=$('pause').hidden=true
 canvas.style.cursor='grab';preset(-1.13,.33,1.02);photoView()
}
function leavePhoto(){
 cam.copy(photo.cam);(voyage?.terrain??coast?.chart)?.update(g.t,cam);jet.visible=photo.visible;photo=null;drag=null
 $('photoTools').hidden=true;$('hud').hidden=$('pause').hidden=false;$('touch').hidden=!mobile
 canvas.style.cursor='crosshair';pauseMenu()
}
click('photoBack',leavePhoto)
click('photoReset',()=>preset(-1.13,.33,1.02))
click('savePic',()=>{
 photoView();renderer.render(scene,cam)
 downloadCanvas(canvas,'苍穹前线-'+fleet[model][0]+'-'+Date.now())
 shotTaken()
})
function saveCard(){
 const card=document.createElement('canvas'),c=card.getContext('2d')
 card.width=1200;card.height=675
 const camera=new T.PerspectiveCamera(38,1200/675,.1,12000)
 camera.position.set(-19,10,-24);camera.lookAt(0,0,0);camera.setViewOffset(1200,675,-205,0,1200,675)
 const visible=jet.visible,rot=jet.quaternion.clone(),show=world.visible
 jet.visible=true;jet.quaternion.identity();world.visible=false
 const size=renderer.getSize(new T.Vector2())
 const terrain=coast?.chart,previous=terrain?.root.position.clone()
 try{
  if(terrain){
   scene.add(terrain.root)
   terrain.root.position.set(115,-320,3340)
   terrain.update(g.t,camera)
  }
  renderer.setSize(1200,675,false);renderer.render(scene,camera)
  c.drawImage(canvas,0,0,1200,675)
 }finally{
  if(terrain){world.add(terrain.root);terrain.root.position.copy(previous);terrain.update(g.t,cam)}
  renderer.setSize(size.x,size.y,false)
  world.visible=show;jet.quaternion.copy(rot);jet.visible=visible
 }
 const shade=c.createLinearGradient(0,0,900,100)
 shade.addColorStop(0,'#061528ee');shade.addColorStop(.56,'#0c1f3655');shade.addColorStop(1,'#0c1f3600')
 c.fillStyle=shade;c.fillRect(0,0,1200,675)
 function write(str,x,y,px,color='white',font='Microsoft YaHei'){
  c.font='bold '+px+'px '+font;c.fillStyle=color;c.fillText(str,x,y)
 }
 const accent='#ffdc71'
 write(coast?'苍 穹 前 线    /    群 岛 竞 速':'苍 穹 前 线    /    落 日 竞 速',60,76,24,accent)
 write(race.title,58,204,65)
 write(time(race.total),54,312,94,accent,'Arial')
 write(race.assisted?'跟随练习':g.rings<8?'未达标':race.record?'个人新纪录':'手动完赛',62,370,28)
 write('穿环 '+g.rings+' / 12     完美穿心 '+race.perfect,63,460,26)
 write('漏环罚时  +'+race.penalty+' 秒',63,507,25)
 c.fillStyle='#091728b5';c.fillRect(0,588,1200,87)
 write('CF-0'+(model+1)+'   /   '+fleet[model][0],62,643,25)
 if(race.trace)write('好友挑战    /    拖入机库与我竞速',740,643,24,accent)
 else write('SKYFRONT    •    TIME TRIAL',806,642,23,accent,'Arial')
 downloadCanvas(card,(race.trace?'好友挑战-':modes[mode]+'-')+race.title+'-'+Math.round(race.total*100),race.trace)
}
function finish(win){
 if(!playing)return
 playing=false;paused=true;release();clearKeys();if(gain){gain.gain.value=0}
 if(race&&win&&g.rings>=8)race.save(model)
 const honors=logFlight(g,model,race,voyage,raceTimes())
 if(voyage){
  const {plan,photos}=voyage
  const album='<div class="album">'+photos.map(p=>'<figure><img src="'+p.image.toDataURL('image/jpeg',.88)+'"><figcaption>'+p.title+'</figcaption></figure>').join('')+'</div>'
  const fact=photos.length?photos.at(-1).story:'飞到地标 970 米范围内，在画面中保持取景 1.25 秒，或按住 T 跟随。'
  const summary=row(plan.title,photos.length+' / '+plan.route.length+' 张')+album+'<p class="landmark">'+fact+'</p>'
  const actions=[]
  if(photos.length)actions.push(['保存航拍明信片',()=>downloadCanvas(postcard(voyage,fleet[model][0]),'晴岚群岛-'+plan.title)])
  actions.push(['再次巡航',start],['返回机库',hangarBack])
  tone(360,win?980:270,.6)
  modal(win?'航拍手记 · 全部收录':'本次航拍',honors+summary,actions);$('panel').classList.add('voyage')
  return
 }
 if(race){
  const title=coast?.impact?'净空不足 · 挑战结束':!win?'竞速未完成':race.assisted?'练习完赛':g.rings<8?'未达标 · 至少穿过 8 环':race.record?'刷新个人纪录':'竞速完赛'
  const duration=win?race.total:g.t+race.penalty
  const details=row(race.title,fleet[model][0])+row('用时（含罚秒）',time(duration))+row('穿环 / 完美穿心',g.rings+' / '+race.perfect)+row('漏环罚时','+'+race.penalty+' 秒')+row('个人最佳',best(course)?time(best(course).total):'暂无')+(race.assisted?'使用了跟随辅助，练习成绩不计入纪录。':'')
  tone(340,win?1180:180,.55)
  let duel=''
  if(win&&race.opponent){
   const diff=Math.round(duration*100)-Math.round(race.opponent.total*100)
   const verdict=diff===0?'平局':(diff<0?'领先 ':'落后 ')+(Math.abs(diff)/100).toFixed(2)+' 秒'
   duel='<div class="compare">'+row('对手 · '+fleet[race.opponent.model][0],time(race.opponent.total))+(race.trace?row('本次挑战',verdict):'')+'</div>'
  }
  const help=race.trace?'<div class="note">用文件方式分享 PNG，朋友拖入机库即可和你的影子飞机竞速。</div>':''
  const warning=race.storageError?'<div class="note hint-error">浏览器没能保存本次纪录，请先保存挑战卡。</div>':''
  modal(title,honors+duel+'<div class="results-grid">'+details+'</div>'+debrief(race)+warning+help,[['重新挑战',start],...(win?[[race.trace?'保存好友挑战卡':'保存成绩卡',saveCard]]:[]),['返回机库',hangarBack]])
  $('panel').classList.add('result')
  return
 }
 stats.kills+=g.kills;stats.score=Math.max(stats.score,g.score);stats.wins+=win?1:0;stats.rings+=g.rings
 try{localStorage.skyRecords=JSON.stringify(stats)}catch{}
 tone(win?260:300,win?940:70,.6)
 modal(win?'空域已清空':g.hp<=0?'战机受损 · 任务结束':'飞行结算',honors+row('本局得分',g.score)+row(mode===2?'穿越飞行环':'击破无人机',mode===2?g.rings:g.kills)+row('飞行时间',Math.floor(g.t)+' 秒'),[['再次出击',start],['返回机库',hangarBack]])
}
function bullet(p,v,kind,target){
 // Screen staging is independent of the arcade collision path.
 const offset=kind===2?V():V(kind?(g.missiles%2?6:-6):(g.ammo%2?1.8:-1.8),kind?1.3:.75,0).applyQuaternion(jet.quaternion)
 const o=fx.shot(p.clone().add(offset),kind)
 bullets.push({o,v,kind,target,offset,age:0,point:p.clone(),ttl:kind===2?7:kind?4:2})
}
function damage(d,n){
 d.hp-=n
 if(d.hp>0)fx.blast(d.o.position)
 if(d.hp>0){tone(220,90,.08);return}
 world.remove(d.o);targets.splice(targets.indexOf(d),1);fx.blast(d.o.position,true)
 g.kills++;if(d.leader)g.score+=500;g.combo=g.chain>0?g.combo+1:1;g.chain=5;g.score+=100*g.combo
 notice('击破   +'+100*g.combo+(g.combo>1?'   ×'+g.combo+' 连击':''));if(sound)transient(ac,2)
 if(!targets.length)g.wait=3.4
}


function fly(dt){
 fx.update(dt)
 g.t+=dt
 for(let k of ['timer','chain','hit','cool','gun','dodge','roll'])g[k]=Math.max(0,g[k]-dt)
 if(g.wait>0&&(g.wait-=dt)<=0){if(mode===0&&g.wave===3){finish(true);return}wave()}
 const cfg=configs[load],accel=keys.Space||keys.ShiftLeft||keys.ShiftRight,boost=accel&&g.boost>1&&!g.empty,brake=keys.KeyS
 g.boost=clamp(g.boost+dt*(boost?-30:15),0,100);if(g.boost<=1)g.empty=true;if(!accel||g.boost>26)g.empty=false
 if(keys.KeyR&&!g.dodge){g.roll=.75;g.dodge=3;tone(200,880,.28)}
 let smooth=(a,b,r)=>T.MathUtils.damp(a,b,r,dt)
 g.speed=smooth(g.speed,(boost?176:brake?49:keys.KeyW?134:93)*(race?1:.6+rating(3)*.05),brake?3.4:2.4)
 // Mouse travel represents an angle. Drain residual motion exponentially so
 // the same stroke has the same effect at different frame rates.
 function angle(key,target,response){
  const previous=g[key]
  g[key]=smooth(previous,target,response)
  return target*dt+(previous-g[key])/response
 }
 const take=1-Math.exp(-32*dt)
 const dx=mouse.x*take,dy=mouse.y*take
 mouse.x-=dx;mouse.y-=dy
 let turn=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+(stick?.u||0)
 let climb=(keys.ArrowUp?1:0)-(keys.ArrowDown?1:0)+(stick?.v||0)
 const rollInput=Number(!!keys.KeyQ)-Number(!!keys.KeyE)
 const bankStep=angle('rollRate',rollInput*3.6,rollInput?16:38)
 let next=voyage?.target||targets[0]?.o||rings[0]
 if(keys.KeyT&&next&&!turn&&!climb){
  if(race&&!race.assisted){race.assisted=true;notice('跟随练习 · 不计入纪录',2)}
  let p=next.position.clone().normalize().applyQuaternion(g.q.clone().invert())
  turn=clamp(Math.atan2(p.x,-p.z)*3,-1,1);climb=clamp(p.y*4,-1,1)
 }
 const agility=(race?1.408:.56+rating(4)*.106)*(boost?.8:1)
 const yawStep=angle('yawRate',clamp(turn,-1,1)*agility,turn?11:19)
 const pull=dy+angle('pitchRate',clamp(climb,-1,1)*agility*.73,climb?13:20)
 if(g.levelTime>0&&(Math.abs(turn)+Math.abs(climb)+Math.abs(rollInput)>.12||Math.abs(dx)+Math.abs(dy)>.01))g.levelTime=0
 attitude(g,yawStep+dx,pull,bankStep,dt,keys.KeyX||g.levelTime>0)
 g.levelTime=Math.max(0,g.levelTime-dt)
 turn=clamp((g.yawRate+dx/Math.max(dt,.001))/agility,-1,1)
 climb=clamp(pull/Math.max(dt,.001),-1,1)
 jet.quaternion.copy(g.q)
 if(g.roll)jet.rotateZ(tau*(1-g.roll/.75))
 let fwd=V(0,0,-1).applyQuaternion(g.q),shift=fwd.clone().multiplyScalar(-g.speed*dt)
 // Bound vertical translation only. Never rotate the pilot's attitude at a boundary.
 shift.y=clamp(shift.y,g.alt-5600,g.alt-(coast?0:voyage?voyage.floor(shift):50))
 g.alt-=shift.y;g.distance+=shift.length();g.peak=Math.max(g.peak,g.speed*3.6)
 for(let o of world.children)if(!o.isLine)o.position.add(shift)
 wingTrails(shift,dt,boost||Math.abs(g.bank)>.45||g.roll>0)
 followCamera(cam,g,first,(W/H<1?36:26)*[1,1.17,1.13,1][model],dt)
 cam.fov=smooth(cam.fov,boost?74:61,5);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 jet.visible=!first
 if(gain&&sound){gain.gain.value=.53;engine(dt,g,boost,first)}
 const frame=models[model]
 const radius=frame.using?frame.hd.exhaust[2]:fires.length===2?.58:.7
 fires.forEach(o=>o.userData.run(dt,clamp((g.speed-30)/115,0,1),boost,radius))
 flaps.forEach((f,i)=>{f.rotation.x=smooth(f.rotation.x,(brake?.48:0)+climb*.25+turn*(i<flaps.length/2?-1:1)*.24,6)})
 frame.hd?.flap.value.set(flaps[0].rotation.x,flaps.at(-1).rotation.x)
 tips.forEach(o=>o.visible=g.t%1.5<.3)
 for(let o of clouds)if(o.position.length()>2000&&!voyage&&!coast)o.position.copy(fwd).multiplyScalar(1340).add(V(rand(-870,870),rand(-540,125),rand(-870,870)))
 if(mode===2){
 let p=rings[0].position
 if(p.length()<44){
 world.remove(rings.shift());g.rings++;g.score+=100;tone(440,1320,.28);notice('穿环成功   +100');gate()
 }else if(p.length()>950){for(let o of rings)world.remove(o);rings=[];for(let i=0;i<6;i++)gate()}
 }
 if(voyage){
  voyage.advance(dt,cam)
  drawHUD(null,boost);return
 }
 if(race){
  if(coast){
   coast.advance(cam,shift)
   if(coast.impact){finish(false);return}
  }
  if(race.advance(dt,shift,jet,g,notice,tone)){finish(true);return}
  if(g.t>=180){finish(false);return}
  drawHUD(null,boost);return
 }
 let target=null,best=assist?.94:.991
 for(let d of targets){
 let p=d.o.position,r=p.length(),dir=p.clone().normalize()
 let path=V(Math.sin(g.t*.63+d.phase),.24*Math.sin(g.t+d.phase),Math.cos(d.phase+g.t*.64))
 if(r<220)path.addScaledVector(dir,2)
 if(r>500)path.addScaledVector(dir,-1.6)
 p.addScaledVector(path.normalize(),dt*d.speed)
 if(r>1100){p.copy(fwd).multiplyScalar(630).add(V(rand(-110,110),rand(-80,80),0))}
 d.o.lookAt(temp.position.copy(p).add(path));d.o.rotateZ(Math.sin(g.t+d.phase)*.6)
 let dot=dir.dot(fwd)
 if(dot>best&&r<950){target=d;best=dot}
 if((d.clock-=dt)<0&&r<680){
 d.clock=d.leader?1.95:rand(4,7);bullet(p,p.clone().normalize().multiplyScalar(-100),2)
 }
 }
 if(g.reload>0&&(g.reload-=dt)<=0)g.ammo=cfg[2]
 if(!g.cool&&g.missiles===0)g.missiles=cfg[1]
 if((keys.Mouse0||keys.KeyJ)&&!g.gun&&g.ammo){
 g.gun=.104;g.ammo--;if(!g.ammo)g.reload=2.4
 let p=V(g.ammo%2?2:-2,0,-5).applyQuaternion(g.q)
 let dir=target?target.o.position.clone().sub(p).normalize():fwd.clone()
 bullet(p,dir.multiplyScalar(620),0,target);if(sound)transient(ac,0)
 }
 if((keys.Mouse2||keys.KeyF)&&!g.cool){
 g.missiles--;g.cool=g.missiles?1.45:5;lastShot=g.t
 bullet(V(0,-1.7,0).applyQuaternion(jet.quaternion),fwd.clone().multiplyScalar(365),1,target)
 if(sound)transient(ac,1)
 }
 bay=lastShot>0&&g.t-lastShot<.7
 for(let i=bullets.length-1;i>=0;i--){
 let b=bullets[i],p=b.age?b.point.add(shift):b.point,enemy=b.kind===2,d=b.target
 b.ttl-=dt
 if(enemy){
 if(boost||g.roll)b.evaded=true
 if(!b.evaded)b.v.lerp(p.clone().normalize().multiplyScalar(-154),1-Math.exp(-dt*6))
 if(p.length()<13&&!b.evaded){g.hp=Math.max(0,g.hp-12);g.hit=.52;b.ttl=0;tone(190,42,.35,.16,'square')}
 }else if(d&&d.hp>0&&(assist||b.kind)){
 b.v.copy(d.o.position).sub(p).normalize().multiplyScalar(b.kind?380:620)
 }
 let end=p.clone().addScaledVector(b.v,dt)
 if(!enemy){
 let segment=new T.Line3(p,end)
 for(let d of targets){
 if(segment.closestPointToPoint(d.o.position,true,V()).distanceTo(d.o.position)<(d.leader?25:12)){
 damage(d,b.kind?6:1);b.ttl=0;break
 }
 }
 }
 b.age+=dt
 const picture=end.clone().addScaledVector(b.offset,Math.max(0,1-b.age/(b.kind?.95:.42)))
 fx.wake(b.o.position,picture,b.kind)
 b.o.lookAt(picture);b.o.position.copy(picture);p.copy(end)
 if(b.ttl<=0){world.remove(b.o);bullets.splice(i,1)}
 }
 if(g.hp<=0){finish(false);return}
 drawHUD(target,boost)
}
function drawHUD(target,boost){
 const c=ctx,w=W/2,h=H/2,unit=Math.min(W,H),Y='#f5d68e',A='#b4f2d6'
 c.clearRect(0,0,W,H)
 c.save()
 c.shadowColor='#001831';c.shadowBlur=3
 function line(x,y,u,v,color='white',lw=1.6){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=lw;c.strokeStyle=color;c.stroke()
 }
 function label(msg,x,y,size=15,color='white',align='center'){
 c.fillStyle=color;c.font='bold '+size+'px Arial,Microsoft YaHei';c.textAlign=align;c.lineWidth=2;c.strokeStyle='#05203a59';c.strokeText(msg,x,y);c.fillText(msg,x,y)
 }
 function arc(x,y,r,color='white',end=tau){
 c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.arc(x,y,r,-Math.PI/2,end-Math.PI/2);c.stroke()
 }
 function plate(x,y,a,b){
 c.fillStyle='#061e35aa';c.beginPath();c.roundRect(x,y,a,b,7);c.fill()
 }
 if(g.hit){let grad=c.createRadialGradient(w,h,0,w,h,Math.max(W,H)*.55);grad.addColorStop(.37,'#ff000000');grad.addColorStop(1,'rgba(255,48,0,'+g.hit+')');c.fillStyle=grad;c.fillRect(0,0,W,H)}
 if(first&&!g.view.active){
 c.lineWidth=13;c.strokeStyle='#12243b';c.beginPath();c.ellipse(w,H*.87,W*.46,H*.82,0,Math.PI,tau);c.stroke()
 c.fillStyle='#0d1d32';c.beginPath();c.moveTo(0,H);c.lineTo(w*.6,H*.83);c.lineTo(w*1.4,H*.83);c.lineTo(W,H);c.fill()
 }
 if(first&&!g.view.active&&!(mobile&&W<580)){
 // Cockpit coaming, flight display and a heading-relative arcade overview.
 c.fillStyle='#16283b';c.beginPath();c.roundRect(w-unit*.26,H*.795,unit*.52,H*.3,20);c.fill()
 plate(w-unit*.22,H*.82,unit*.44,H*.21)
 let r=unit*.074,y=H*.913
 arc(w,y,r,A);arc(w,y,r*.52,'#42767e')
 line(w-r,y,w+r,y,'#42767e');line(w,y-r,w,y+r,'#42767e')
 for(let d of targets){
 let p=d.o.position.clone().applyQuaternion(g.q.clone().invert())
 arc(w+p.x*r/1150,y+p.z*r/1150,2,Y)
 }
 for(let s of [-1,1]){
 let x=w+s*unit*.15
 label(s<0?'THR':'G',x,H*.875,12,A)
 label(s<0?Math.round(g.speed/210*100)+'%':(1+Math.abs(g.bank)*3).toFixed(1),x,H*.92,16,A)
 }
 for(let i=-3;i<=3;i++){
 let y=h+(i+g.pitch*6%1)*unit*.084
 for(let s of [-1,1])line(w+unit*.058*s,y,w+unit*.12*s,y,'#91ffd7cc',1.2)
 }
 }
 if(boost){
 c.save();c.shadowBlur=0
 for(let i=0;i<55;i++){let a=i*2.4,l=(g.t*1.4+i*.137)%1*.44+.24,x=Math.sin(a)*W,y=Math.cos(a)*H;line(w+x*l,h+y*l,w+x*(l+.1),h+y*(l+.1),'#ffffff73')}c.restore()
 }
 const compact=W<700
 plate(15,16,compact?155:224,70)
 label(voyage?voyage.current.title+'  '+(voyage.photos.length+1)+'/'+voyage.plan.route.length:race?race.title+'   '+(13-rings.length)+'/12':modes[mode]+'   /   '+(mode===2?'穿环 '+g.rings:'第 '+g.wave+' 波'),29,42,compact?13:16,Y,'left')
 label(voyage?voyage.status:race?time(g.t+race.penalty)+(race.assisted?'  练习':''):'得分  '+String(g.score).padStart(6,'0'),29,70,17,'white','left')
 if(race?.opponent){
  plate(15,91,compact?155:224,34)
  label((race.split?'分段差 ':'对手 ')+(race.split||time(race.opponent.total)),29,114,compact?13:15,A,'left')
  if(race.ghost.visible){
   const projected=race.ghost.position.clone().project(cam)
   if(Math.abs(projected.x)<.95&&Math.abs(projected.y)<.81&&projected.z<1){
    const px=w+projected.x*w,py=h-projected.y*h
    const offset=px>W-170?-1:1,tx=px+58*offset
    line(px+12*offset,py-6,tx,py-45,A,1)
    line(tx,py-45,tx+26*offset,py-45,A,1)
    label('好友 · '+fleet[race.opponent.model][0],tx,py-51,13,A,offset===1?'left':'right')
   }
  }
 }
 if(!compact){
 label('航向   '+String((Math.round(-g.heading*360/tau)%360+360)%360).padStart(3,'0')+'°',w,38)
 for(let j=-12;j<=12;j++){let x=w+14*(j+g.heading*36/tau%1);line(x,51,x,51+(j%3?5:11))}
 }
 for(let d of voyage?[{o:voyage.target}]:mode>=2?rings.slice(0,1).map(o=>({o})):targets){
 let p=d.o.position,v=p.clone().project(cam),x=w+v.x*w,y=h-v.y*h,col=d===target||mode>=2?Y:'#ee694a'
 if(v.z>1||x<26||y<32||x>W-26||y>H-36){
 let b=p.clone().sub(cam.position).applyQuaternion(cam.quaternion.clone().invert()),a=Math.atan2(-b.y,b.x)
 c.save();c.translate(w+Math.cos(a)*w*.83,h+Math.sin(a)*h*.73);c.rotate(a);c.fillStyle=col;c.beginPath();c.moveTo(11,0);c.lineTo(-9,-8);c.lineTo(-5,0);c.lineTo(-9,8);c.fill();c.restore()
 }else{
 let r=voyage?clamp(42000/(p.length()+90),28,77):clamp((d.leader?21800:9400)/(p.length()+22),18,d.leader?108:63)
 for(let s of [-1,1])for(let t of [-1,1]){
 line(x+s*r,y+t*r,x+s*(r-10),y+t*r,col,2.5);line(x+s*r,y+t*r,x+s*r,y+t*(r-10),col,2.5)
 }
 if(voyage){arc(x,y,r*.63,'#011f3973');if(voyage.focus)arc(x,y,r*.63,A,voyage.focus*tau);label(voyage.current.title,x,y-r-9,14,Y)}
 label(Math.round(p.length())+' m',x,y+r+18,13)
 if(d.leader){
 label('领队机'+(d===target?' · 已锁定':''),x,y-r-17,14,Y)
 line(x-42,y-r-7,x+42,y-r-7,'#172643',5);line(x-42,y-r-7,x-42+84*d.hp/d.max,y-r-7,Y,5)
 }else if(d===target)label('已锁定',x,y-r-9,13,Y)
 }
 }
 if(voyage&&!g.view.active){arc(w,h,2,A)}else if(!g.view.active){arc(w,h,17,A);line(w-34,h,w-9,h,A);line(w+9,h,w+34,h,A);line(w,h-28,w,h-10,A);arc(w,h,2,A)}else label('自由观察  ·  C 返回驾驶',w,H*.76,16,Y)
 for(let s of [-1,1]){
 let x=w+s*unit*.3
 label(s<0?'速度 km/h':'高度 m',x,h-11,12)
 label(Math.round(s<0?g.speed*3.6:g.alt),x,h+15,21,A)
 }
 if(coast){
  drawProfile(c,coast,W,H,g.view.active,rings,cam)
  if(coast.warning)label('净空不足  ↑  拉升',w,Math.max(112,H*.31),18,'#ff946c')
 }
 if(((!coast&&g.alt<=50)||g.alt>=5600)&&!(mobile&&g.timer>0))label(mobile?'高度边界  ·  点击改平':'已到高度边界  ·  按住 X 改平',w,H*.32,16,Y)
 if(Math.abs(g.bank)>.08&&!g.view.active)label('坡度 '+Math.round(g.bank*360/tau)+(mobile?'°  ·  点击改平':'°  ·  X 改平'),w,H*.84,14,A)
 if(g.timer>0&&(!coast||!coast.warning))label(g.msg,w,coast?(H<500?H*.4:compact?H*.32:H*.16):compact?125:Math.max(96,H*.18),mobile?16:20,Y)
 if(bullets.some(b=>b.kind===2&&!b.evaded&&b.o.position.length()<245))label('来袭！ 加力闪避',w,H*.27,18,'#ff674d')
 let base=H-(mobile?Math.min(H*.28,120):28)
 plate(15,base-65,154,79)
 for(let [i,name,val,color] of [[0,'机体',g.hp,A],[1,'加力',g.boost,Y]]){
 let y=base-39+i*31
 label(name,44,y,14);line(70,y-5,150,y-5,'#ffffff33',6);line(70,y-5,70+val*.8,y-5,color,6)
 }
 plate(W-169,base-65,154,79)
 if(voyage){
  label('晴 岚 群 岛',W-92,base-37,15,Y)
  label('已收录  '+voyage.photos.length+' / '+voyage.plan.route.length,W-92,base-8,16,A)
 }else if(race){
  label(coast?'净空  '+Math.floor(coast.clearance)+' m':'罚时 +'+race.penalty+'s   穿心 '+race.perfect,W-92,base-37,15)
  label((race.opponent?'':race.split)||(coast?'罚时 +'+race.penalty+' 秒':'已穿过 '+g.rings+' 环'),W-92,base-8,16,Y)
  if(g.t>150)label('剩余 '+Math.ceil(180-g.t)+' 秒',w,H*.28,17,Y)
  if(!compact){
   let start=w-unit*.21
   for(let i=0;i<12;i++)line(start+i*unit*.035,80,start+(i+.8)*unit*.035,80,i<12-rings.length?A:i===12-rings.length?Y:'#ffffff48',4)
  }
 }else{
 label('机炮   '+(g.ammo||g.reload.toFixed(1)+' s'),W-92,base-37,16)
 label('导弹   '+(g.cool?g.cool.toFixed(1)+' s':g.missiles),W-92,base-8,16,Y)
 }
 if(!first&&!mobile&&W>=980&&g.t<16)label(voyage?'靠近地标自动航拍   ·   T 跟随   ·   C 环视   ·   P 暂停':race?'W 加速  ·  空格加力  ·  穿心补充加力  ·  T 跟随练习  ·  P 暂停拍照':'鼠标微调 · 后拉抬头   |   W/S 变速   A/D 转向   Q/E 滚转   C 环视   X 改平   P 暂停',w,H-23,14)
 if(!mobile&&!locked&&g.t>1)label('点击画面锁定鼠标',w,H*.75,14,Y)
 if(mobile&&!stick&&g.t<8&&W>340){label('拖动转向',W*.16,H*.92,13,'white')}
 if(stick){arc(stick.x,stick.y,53);arc(stick.x+stick.u*42,stick.y-stick.v*42,19,A)}
 c.restore()
}



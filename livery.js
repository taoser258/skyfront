
import * as T from 'three'

// The design coordinates are in aircraft space, never in an atlas or screen space.
// Lit paint stays in the standard material pipeline for both mesh families.
export const paints=[
 ['原型黄','#f3ce55','#283440','#f5f7f7'],
 ['丹顶','#e9eff0','#e13733','#182d48'],
 ['碧潮','#23395d','#24dfc5','#d3f8f4'],
 ['赤霄','#b32030','#f3bc43','#fff2c7'],
 ['冰川','#889eb5','#384c68','#eaf2fc'],
 ['星轨','#1b2248','#877bed','#d7e9ff']
]
const vertex=`
varying vec3 design;
`
const fragment=`
varying vec3 design;
uniform vec3 basePaint;
uniform vec3 stripe;
uniform vec3 trimPaint;
uniform int scheme;
uniform float spanScale;
float stripeBand(float t,float lo,float hi){
 float w=max(.009,fwidth(t)*.64);
 return smoothstep(lo-w,lo+w,t)*(1.-smoothstep(hi-w,hi+w,t));
}
vec3 skinColor(vec3 p){
 float x=abs(p.x)*spanScale;
 float z=p.z;
 float tail=smoothstep(4.8,5.4,z)*smoothstep(.68,1.12,p.y);
 float outer=smoothstep(2.2,2.8,x);
 vec3 ink=basePaint;
 if(scheme==1){
  // White pearl with a folded crimson wing and a midnight pinstripe.
  float a=x*.4-z;
  ink=mix(ink,stripe,max(stripeBand(a,-.93,-.58)*outer,stripeBand(x,6.91,10.8)));
  ink=mix(ink,trimPaint,max(stripeBand(a,-1.15,-1.02)*outer,stripeBand(x,6.61,6.75)));
  float span=abs(x-4.97);
  float crest=z+span*.39;
  ink=mix(ink,stripe,(1.-smoothstep(.84,.91,span))*stripeBand(crest,4.44,4.48+.34*max(.0,1.-span)));
  ink=mix(ink,trimPaint,(1.-smoothstep(.51,.59,span))*stripeBand(crest,4.17,4.3));
  ink=mix(ink,stripe,tail*smoothstep(1.45,1.49,p.y));
  ink=mix(ink,stripe,stripeBand(x-.095*(z+6.),.79,1.01)*(1.-smoothstep(1.,3.,z)));
 }else if(scheme==2){
  float fin=abs(z*.59-x+1.8);
  ink=mix(ink,stripe,mix(.09,.66,smoothstep(1.,7.,x))*.48);
  ink=mix(ink,stripe,max(stripeBand(fin,.32,.72)*outer,stripeBand(x,7.16,11.)));
  ink=mix(ink,trimPaint,max(stripeBand(fin,.86,.96)*outer,stripeBand(x,6.94,7.03)));
  ink=mix(ink,stripe,stripeBand(x+.14*z,1.04,1.2));
  ink=mix(ink,trimPaint,stripeBand(x+.14*z,1.26,1.31));
  ink=mix(ink,stripe,tail*smoothstep(1.15,2.42,p.y));
 }else if(scheme==3){
  float diag=x*.52-z+.95;
  ink=mix(ink,stripe,stripeBand(diag,-.9,.05)*outer);
  ink=mix(ink,trimPaint,stripeBand(diag,.18,.39)*outer);
  ink=mix(ink,stripe,max(stripeBand(x-.195*z,1.43,1.61),tail*.9));
  ink=mix(ink,trimPaint,stripeBand(x-.195*z,1.69,1.75));
  ink=mix(ink,trimPaint,stripeBand(x,6.86,7.29));
 }else if(scheme==4){
  float a=sin(.87*p.x+.34*z)+sin(2.2*floor(z*1.9)*.53+floor(p.x*2.)*.74);
  ink=mix(ink,stripe,smoothstep(.29,.32,a));
  ink=mix(ink,trimPaint,1.-smoothstep(-1.08,-1.04,a));
  ink=mix(ink,stripe,tail*.54);
  ink=mix(ink,trimPaint,stripeBand(x,6.24,6.48));
 }else if(scheme==5){
  float arc=length(vec2(z*.56,p.x*.76+1.14));
  ink=mix(ink,stripe,smoothstep(.25,.97,.5+.5*sin(.67*z-.29*x))*.44);
  ink=mix(ink,stripe,max(stripeBand(arc,4.66,4.88),stripeBand(arc,3.61,3.72)));
  ink=mix(ink,trimPaint,stripeBand(arc,4.49,4.54));
  vec2 uv=p.xz*2.43;
  vec2 cell=floor(uv);
  float star=fract(sin(dot(cell,vec2(51.63,33.19)))*384.73);
  float d=length(fract(uv)-.5);
  ink=mix(ink,trimPaint,step(.72,star)*(1.-smoothstep(.024,.115,d)));
  ink=mix(ink,trimPaint,tail*.75);
 }
 return ink;
}
`

export function paintSurface(material,uniforms,scale=1,high=false){
 const original=material.onBeforeCompile
 const cacheKey=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>cacheKey+'-paint-'+scale+'-'+Number(high)
 material.onBeforeCompile=function(shader,renderer){
  original.call(this,shader,renderer)
  Object.assign(shader.uniforms,uniforms)
  const local=high?'vec3(-position.x,position.y,-position.z)*'+scale.toFixed(6)+'+vec3(0.,'+uniforms.paintLift.value.toFixed(5)+',0.)':'position'
  shader.vertexShader=vertex+shader.vertexShader.replace('#include <project_vertex>','design='+local+';\n#include <project_vertex>')
  shader.fragmentShader=fragment+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec3 stock=diffuseColor.rgb;
   if(scheme!=0){
    vec3 ink=skinColor(design);
    float lum=dot(stock,vec3(.3,.61,.09));
    float mask=smoothstep(.032,.204,min(stock.r,stock.g)-stock.b);
    mask*=smoothstep(.052,.16,lum);
    diffuseColor.rgb=mix(stock,ink*clamp(lum*1.52,.22,1.23),mask);
   }
  `)
  // HD double canopy keeps its original neutral-material selection.
  if(high)shader.fragmentShader=shader.fragmentShader.replace('vec3 base=diffuseColor.rgb;','vec3 base=stock;')
 }
}

export function paintKit(id){
 const state={scheme:{value:0},spanScale:{value:8/[8.26,10.65,9.4,7.45][id]},paintLift:{value:0},
  basePaint:{value:new T.Color()},stripe:{value:new T.Color()},trimPaint:{value:new T.Color()}}
 return {state,set(index){
  const [,a,b,c]=paints[index]
  state.scheme.value=index
  state.basePaint.value.set(a);state.stripe.value.set(b);state.trimPaint.value.set(c)
 }}
}


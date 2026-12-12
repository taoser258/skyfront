
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
// [nozzle offset, nozzle Y before recentering, rear Z, radius, wingtip xyz, hinge z, slope, root]
const fit=[
 [.976,-.91,10,.467,7.52,-.618,5.88,8.03,.37,3.45],
 [0,-.026,8.96,.685,10.14,.069,6.47,9.02,.55,1.71],
 [1.13,-1.225,9.15,.502,8.55,-.958,5.12,6.42,.215,3.99],
 [0,-1.133,9.16,.623,7.27,-.791,5.57,7.66,.392,3.43]
]
export async function detail(id,env){
 const [x,y,z,r,tx,ty,tz,hinge,slope,root]=fit[id]
 const raw=atob(document.getElementById('body-'+id).textContent)
 const bytes=new Uint8Array(raw.length)
 for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i)
 const {scene}=await loader.parseAsync(bytes.buffer,'')
 const body=scene.children[0],geo=body.geometry,m=body.material
 if(!body.isMesh||!geo.attributes.position.normalized)throw Error('Unexpected mesh layout')
 const size=10/geo.boundingBox.max.z
 body.scale.setScalar(size);body.position.set(0,-y,0);body.rotation.y=Math.PI
 body.castShadow=body.receiveShadow=true
 m.map.anisotropy=8;m.normalMap.anisotropy=4
 m.metalness=.17;m.roughness=.81;m.normalScale.setScalar(.79)
 m.envMap=env;m.envMapIntensity=.34
 const flap={value:new T.Vector2()}
 // Bend the continuous skin across a softened hinge, including its shadow.
 function bend(shader){
  shader.uniforms.deflect=flap
  shader.vertexShader='uniform vec2 deflect;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float span=abs(position.x)*${size.toFixed(6)};
   float aft=-position.z*${size.toFixed(6)};
   float delta=aft-max(${id===1?'5.64':'3.0'},${hinge.toFixed(3)}-span*${slope.toFixed(3)});
   float zone=smoothstep(${root.toFixed(3)},${(root+.31).toFixed(3)},span)*(1.-smoothstep(${(tx-.72).toFixed(3)},${(tx-.39).toFixed(3)},span));
   float angle=zone*(position.x>0.?deflect.x:deflect.y);
   transformed.y-=max(0.,delta)*sin(angle)/${size.toFixed(6)};
   transformed.z+=max(0.,delta)*(1.-cos(angle))/${size.toFixed(6)};
  `)
 }
 m.onBeforeCompile=shader=>{
  bend(shader)
  if(id!==3)return
  // The double canopy and its baked white sky occupy the same atlas as the paint.
  // Match the neutral glass in local space, leaving the gold panels untouched.
  shader.vertexShader='varying vec3 vShell;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   vShell=vec3(position.x,position.y,position.z)*${size.toFixed(6)}+vec3(0.,1.133,0.);
   #include <project_vertex>
  `)
  shader.uniforms.canopySky={value:env}
  shader.fragmentShader='uniform sampler2D canopySky; varying vec3 vShell;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float z=vShell.z;
   if(z>1.0 && z<7.4 && abs(vShell.x)<.98 && vShell.y>1.09-.102*(z-2.)){
    vec3 base=diffuseColor.rgb;
    float grey=1.-smoothstep(.06,.24,base.r-base.b);
    float Y=dot(base,vec3(.21,.72,.07));
    float tint=smoothstep(.002,.06,Y);
    vec3 viewRay=normalize(vViewPosition);
    vec3 refl=inverseTransformDirection(reflect(-viewRay,normal),viewMatrix);
    float edge=pow(1.-abs(dot(viewRay,normal)),3.);
    float horizon=smoothstep(-.32,.54,refl.y);
    vec3 smoke=mix(vec3(.009,.016,.028),vec3(.041,.085,.145),horizon);
    vec3 interior=vec3(.009,.013,.019)+min(base,vec3(.078))*.38;
    vec3 glass=smoke+vec3(.024,.047,.069)*sqrt(Y)+edge*vec3(.16,.22,.29);
    glass+=vec3(.054,.071,.089)*exp(-abs(refl.y-.12)*11.);
    vec2 reflectedUV=vec2(.5+atan(refl.z,refl.x)*.15915,.54+.5*refl.y);
    vec3 skyReflection=texture2D(canopySky,reflectedUV).rgb;
    vec3 result=mix(interior,glass,tint*.64+.15);
    result+=skyReflection*vec3(.085,.116,.144)*(.4+.6*tint);
    outgoingLight=mix(outgoingLight,result,grey);
   }
   #include <opaque_fragment>
  `)
 };m.customProgramCacheKey=()=>'shell'+id
 body.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 body.customDepthMaterial.onBeforeCompile=bend;body.customDepthMaterial.customProgramCacheKey=m.customProgramCacheKey
 return {body,flap,size,lift:-y,tip:[tx,ty-y,tz],exhaust:[x,z+.018,r]}
}


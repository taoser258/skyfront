const {PNG}=require('pngjs'),fs=require('fs'),width=1920,height=1200,p=new PNG({width,height})
let seed=44;const r=new Float32Array(128**3);for(let i=0;i<r.length;i++)r[i]=(seed=seed*16807%2147483647)/2147483647-.5
function n(x,y,z){
 let i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),a=x-i,b=y-j,c=z-k
 a*=a*(3-2*a);b*=b*(3-2*b);c*=c*(3-2*c)
 i=(i+j*128+k*16384)&2097151
 let d=1-a,e=1-b
 return ((r[i]*d+r[i+1&2097151]*a)*e+(r[i+128&2097151]*d+r[i+129&2097151]*a)*b)*(1-c)+((r[i+16384&2097151]*d+r[i+16385&2097151]*a)*e+(r[i+16512&2097151]*d+r[i+16513&2097151]*a)*b)*c
}
function density(x,y,z,detail){
 let f=.06+n(x,y,z)*1.24+n(x*2.1,y*2.1,z*2.1)*.55-Math.abs(y)*.52
 if(f<-.36)return f
 for(let i=.32;i>detail;i*=.56)f+=i*n(x=x*2.04+2,y=y*2.04+1,z=z*2.04+5)
 return f
}
const clamp=x=>Math.min(1,Math.max(0,x))
for(let j=0;j<height;j++){
for(let i=0;i<width;i++){
 let dx=(i-width/2)/1100,dy=(j-410)/1100+dx*.042,L=Math.hypot(dx,dy,1),X=dx/L,Y=dy/L,Z=1/L
 let h=clamp(1+Y*2.65),sun=clamp(1-Math.hypot(X-.53,Y+.26)),wisp=0
 if(Y<-.02){let x=X/Y,z=Z/Y;for(let k=1;k<90;k*=2)wisp+=Math.abs(n(x*k,z*k*3,7))/Math.pow(k,.58)}
 let a=clamp(wisp-.42)*.31+sun**4*.54,rr=18+155*h**2.1+a*175,gg=79+133*h**1.7+a*137,bb=155+83*h+a*90
 if(Y>0){let f=Math.exp(-Y*5);rr=20+155*f;gg=78+134*f;bb=121+119*f}
 let R=0,G=0,B=0,T=1
 if(Y>0.007)for(let t=(1.32+Math.random()*.04)/Y;t<Math.min(86,4.9/Y)&&T>.004;){
 let x=X*t+13,y=3.1-Y*t,z=Z*t+5,d=density(x,y,z,.00024*t)
 let step=Math.max(.005,t*.001,-d*.36)
 if(d>0){
 let shadow=0
 for(let s=.045;s<1.5;s*=2.35)shadow+=Math.max(0,density(x+s*.63,y+s*.86,z+s*.22,.055))*s
 let light= Math.exp(-shadow*6),v=clamp(.1+y*.25+.78*light),alpha=T*(1-Math.exp(-step*d*19)),fog=Math.exp(-t*.035)
 R+=alpha*(175+(84+v*191-175)*fog);G+=alpha*(212+(130+v*141-212)*fog);B+=alpha*(240+(179+v*89-240)*fog);T-=alpha
 }
 t+=step
 }
 let o=4*(i+j*width),grain=Math.random()*3-1.5
 p.data[o]=Math.min(255,R+rr*T+grain);p.data[o+1]=Math.min(255,G+gg*T+grain);p.data[o+2]=Math.min(255,B+bb*T+grain);p.data[o+3]=255
}
}
fs.writeFileSync('sky.png',PNG.sync.write(p))


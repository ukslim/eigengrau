#include frag
// Deep-zoom Mandelbrot by perturbation: a high-precision reference orbit (computed with BigInt in a
// worker) lives in uOrbit; pixels only iterate their tiny float32 difference from it.
uniform sampler2D uOrbit; uniform float uLen, uScale; uniform vec2 uRot; uniform float uIter; uniform float uBase;
vec2 cm(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); }
vec2 orb(int i){ return texelFetch(uOrbit,ivec2(i&1023,i>>10),0).rg; }
vec4 one(vec2 p){
  vec2 q=vec2(p.x*uRot.x-p.y*uRot.y,p.x*uRot.y+p.y*uRot.x);
  // work in units of uScale so nothing underflows: dc=q*uScale, dz stored / uScale
  vec2 d=vec2(0), z=vec2(0), dd=vec2(0); int m=0,L=int(uLen),N=int(uIter); float s=uScale; float r2=0.; int i; float tr=1e9; vec2 tz=vec2(0);
  for(i=0;i<N;i++){
    vec2 Z=orb(m); dd=2.*cm(Z+d*s,dd)+vec2(s,0);
    d=cm(2.*Z+d*s,d)+q; m++;
    z=orb(m)+d*s; r2=dot(z,z); 
    if(r2>1e4) break;
    if(i>2&&r2<tr){ tr=r2; tz=z; }
    if(r2<dot(d*s,d*s)||m>=L-1){ d=z/s; m=0; }     // Zhuoran's rebasing: no glitches, one reference
  }
  sS=.5; if(i>=N) return vec4(uKeys[0]*.15+pal(.7+tr*.5)*.05*(1.+3.*uKick),0.);
  float sn=float(i)+1.-log2(.5*log(r2)/log(2.)*.5);
  float de=sqrt(r2)*.5*log(r2)/max(length(dd),1e-20);  // distance estimate in screen units
  float e=de*uRes.y/fine(1080.)*.5; 
  sS-=.7*sat(.2*log(1.+de*50.)); // a canyon with the set along the bottom
  float t=log(max(sn-uBase,0.)+1.);
  vec3 c=pal(t*.55-uTime*.035+.08*log(tr+1e-3)*.4);
  // slope shading from the derivative direction
  vec2 g=vec2(dot(z,dd),z.y*dd.x-z.x*dd.y); g/=length(g)+1e-9; float dif=sat(.55+.55*dot(g,normalize(vec2(cos(uTime*.2),sin(uTime*.2)+.4))));
  c*=.3+1.15*dif; c+=uKeys[2]*pow(dif,14.)*.5; c*=mix(.15,1.,sat(sqrt(e)*.55)); 
  c+=pal(.65)*exp(-e*.6)*(.5+2.*uKick);
  float f=field(vec2(t*1.2,atan(z.y,z.x)/TAU)).x; c*=mix(1.,.5+f*1.1,uFieldAmt*.7);
  return vec4(c,sat(e*.1+.4));
}
vec4 render(vec2 p){ return one(p); }
#include scenefoot

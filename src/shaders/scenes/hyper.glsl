#include frag
// {p,q} tilings of the hyperbolic plane (Escher's Circle Limits), sliding forever by Mobius translation.
vec2 cm(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); }
vec2 cd(vec2 a,vec2 b){ return vec2(dot(a,b),a.y*b.x-a.x*b.y)/dot(b,b); }
vec4 render(vec2 p){
  float P=floor(mix(3.,8.,uA.x)), Q=P<3.5?7.+floor(uA.y*2.):P<4.5?5.+floor(uA.y*3.):P<5.5?4.+floor(uA.y*3.):4.+floor(uA.y*2.);
  sS=.45; vec2 z=p*mix(.98,.62,.5+.5*sin(uTime*.1)); float al=1.;
  int mdl=int(uA.z*2.99);
  if(mdl==1){ // band model: infinite horizontal strip
    vec2 w=p*mix(.7,.95,uB.x)*PI*.5; w.x+=uTime*.0; vec2 e=exp(w.x)*vec2(cos(w.y),sin(w.y)); if(abs(w.y)>PI*.5) return vec4(uKeys[0]*.2,0.); z=cd(e-vec2(1,0),e+vec2(1,0)); }
  if(mdl==2){ // half-plane
    vec2 w=vec2(p.x,p.y+1.02)*1.4; if(w.y<0.) return vec4(0); z=cd(w-vec2(0,1),w+vec2(0,1)); }
  float r0=length(z); if(r0>=1.){ // outside the universe
    vec2 u=z/(r0*r0); z=u; al=.35; if(mdl==0) z*=.999; }
  float bw=1.-dot(z,z); sS=.45-.8*bw; // the disc as a dome
  // moebius translation, walking a slow curve
  float tr=.72*sin(uTime*.13); vec2 a=tr*vec2(cos(uTime*.071+uSeed*6.),sin(uTime*.071+uSeed*6.)); z=cd(z-a,vec2(1,0)-cm(vec2(a.x,-a.y),z)); z=rot(uTime*.07)*z;
  // fundamental domain: mirror wedge + one inverting circle
  float cp=cos(PI/P),sq=sin(PI/Q),cq=cos(PI/Q),sp=sin(PI/P); float rr=1./sqrt(cq*cq/(sp*sp)-1.), cx=cq/sp*rr; vec2 m=vec2(-sp,cp);
  float n=0.; for(int i=0;i<60;i++){ bool k=true; if(z.y<0.){ z.y=-z.y; n+=1.; k=false; } float h=dot(z,m); if(h>0.){ z-=2.*h*m; n+=1.; k=false; } vec2 q=z-vec2(cx,0); float l=dot(q,q); if(l<rr*rr){ z=vec2(cx,0)+q*rr*rr/l; n+=1.; k=false; } if(k) break; }
  float dc=length(z-vec2(cx,0))-rr, dm=-dot(z,m), dy=z.y; float r=length(z);
  float px=2.5/uRes.y/max(bw,.02); 
  float par=mod(n,2.); float f=field(z*1.4+vec2(uTime*.02,.3)).x;
  float s=log(1.+r*3.); vec3 A=pal(.12+s*.5+.1*f-uTime*.03), Bc=pal(.55+s*.4-.1*f+uTime*.02);
  vec3 c=mix(A,Bc,par)*(.55+.6*f*uFieldAmt+.2);
  // ornament: petals and rings in every tile
  float ang=atan(z.y,z.x); float pet=abs(r-(.32+.13*cos(ang*P*2.+uTime*.5)))-.018; float rg=abs(r-.16-.03*uKick)-.02; float w=max(px*.5,.004);
  c=mix(c,uKeys[2]*1.1,smoothstep(w,-w,pet)*.85); c=mix(c,uKeys[3]*1.4,smoothstep(w,-w,rg)); c=mix(c,uKeys[0],smoothstep(.0,-.02,r-.12)*.8);
  float e=min(dc,min(dm,dy)*1.6); float ln=smoothstep(.022,.006,dc), g=exp(-dc*22.); c=mix(c,uKeys[0]*.4,smoothstep(.012,.0,min(dm,dy))*.6);
  c=mix(c,vec3(0),ln*.7); c+=pal(.7+uTime*.05)*(ln*.9+g*.35)*(.7+2.5*uKick);
  // bevel
  c*=.6+.9*sat(dc*7.+.25); sS-=.05*sat(dc*7.);
  c*=smoothstep(0.,.05,bw)*.6+.45; if(mdl==0) c+=uKeys[2]*exp(-abs(r0-1.)*60.)*.8;
  if(mdl==0&&r0>=1.) c*=.5*smoothstep(2.2,1.,r0);
  return vec4(c*al,sat(lum(c)*1.4)*al);
}
#include scenefoot

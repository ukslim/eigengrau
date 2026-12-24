#include frag
// Metaballs: the demoscene's oldest pet, now ray-traced in chrome, glass or soap.
vec3 B[8];
float map(vec3 p){
  float d=1e3; for(int i=0;i<8;i++) d=smin(d,length(p-B[i])-(.34+.13*sin(float(i)*2.3)+.09*uKick),.62);
  if(uA.y>.5) d+=.028*(textureLod(uField,p.xy*.25+p.z*.1,1.5).x-.4)*uFieldAmt*2.;
  return d*.9;
}
#include march
vec3 env(vec3 r){
  float a=atan(r.x,r.z); vec3 c=mix(uKeys[0]*.35,pal(.2+r.y*.18)*.55,smoothstep(-.7,.8,r.y));
  float b=smoothstep(.06,.0,abs(fract(r.y*3.+.2*sin(a*2.+uTime*.2))-.5)-.17); c+=pal(.45+a*.09+uTime*.02)*b*smoothstep(-.1,.4,r.y)*1.5;
  c+=uKeys[2]*smoothstep(.93,.97,dot(r,normalize(vec3(.6,.7,-.4))))*7.; c+=uKeys[3]*smoothstep(.9,.98,dot(r,normalize(vec3(-.8,.1,-.5))))*4.;
  vec2 g=r.xz/(abs(r.y)+.12); if(r.y<0.) { vec2 f=abs(fract(g*1.2+vec2(0,uTime*.4))-.5); float l=smoothstep(.47,.5,max(f.x,f.y)); c+=pal(.7)*l*exp(-length(g)*.35)*2.2; }
  return c;
}
vec4 render(vec2 p){
  for(int i=0;i<8;i++){ float f=float(i); vec3 s=vec3(.61+f*.083,.53+f*.071,.47+f*.093)*(.8+uA.x*.5); B[i]=vec3(sin(uTime*s.x+f*2.1),cos(uTime*s.y+f*1.3),sin(uTime*s.z+f*4.7))*vec3(1.15,.85,.8); }
  float a=uTime*.12; vec3 ro=vec3(sin(a)*3.6,.5*sin(uTime*.2),-cos(a)*3.6); mat3 cam=look(ro,vec3(0),.2*sin(uTime*.13)); eye(ro,p,cam,1.55,length(ro)-.5); vec3 rd=cam*normalize(vec3(p,1.55));
  float t=1.2,d,mn=1e3; bool hit=false; for(int i=0;i<80;i++){ d=map(ro+rd*t); mn=min(mn,d); if(d<.001*t){hit=true;break;} t+=d; if(t>7.) break; }
  vec3 bg=env(rd)*.22; vec3 col=bg; float al=0.;
  if(hit){
    ahead(t,rd,cam); vec3 q=ro+rd*t,n=normalAt(q,.002); float c=sat(dot(n,-rd)), fr=mix(.06,1.,pow(1.-c,5.)); vec3 r=reflect(rd,n);
    // one inter-reflection
    float t2=.03; bool h2=false; for(int i=0;i<30;i++){ d=map(q+r*t2); if(d<.004){h2=true;break;} t2+=d; if(t2>4.) break; }
    vec3 rc; if(h2){ vec3 q2=q+r*t2,m=normalAt(q2,.003); rc=env(reflect(r,m))*.85*mix(vec3(1),film(sat(dot(m,-r)),2.4),.6); } else rc=env(r);
    if(uA.z<.45){ col=rc*mix(vec3(.95),film(c,1.4+1.2*sin(q.y*2.+uTime*.3))*1.5,.18+.75*uA.w*.6); }
    else { // glass: march inside with per-channel index
      vec3 gc=vec3(0); for(int k=0;k<3;k++){ float ior=1./(1.28+.045*float(k)); vec3 v=refract(rd,n,ior); float s=.05; for(int i=0;i<26;i++){ d=-map(q+v*s); if(d<.003) break; s+=max(d,.01); }
          vec3 x=q+v*s, m=-normalAt(x,.003); vec3 o=refract(v,m,1./ior); if(dot(o,o)<.01) o=reflect(v,m); vec3 e=env(o)*exp(-s*(1.-pal(.4))*.9); gc[k]=e[k]; }
      col=mix(gc*1.15,rc,fr)+film(c,2.6+sin(q.x*3.+uTime))*pow(1.-c,2.)*.5; }
    al=1.;
  }
  col+=pal(.65)*exp(-mn*7.)*.12*(1.-al)*(1.+3.*uKick);
  return vec4(col,max(al,exp(-mn*9.)*.6));
}
#include scenefoot

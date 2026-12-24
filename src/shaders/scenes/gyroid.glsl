#include frag
// Inside a living minimal surface: gyroid / Schwarz-P / diamond, with veins, pulse and wet specular.
float gV; float K;
float tp(vec3 p){ 
  float g=dot(sin(p),cos(p.yzx)), s=cos(p.x)+cos(p.y)+cos(p.z), d=sin(p.x)*sin(p.y)*sin(p.z)+sin(p.x)*cos(p.y)*cos(p.z)+cos(p.x)*sin(p.y)*cos(p.z)+cos(p.x)*cos(p.y)*sin(p.z);
  float m=uA.x*3.; return m<1.5?mix(g,s,smoothstep(.9,1.5,m)):mix(s,d*1.3,smoothstep(1.7,2.4,m));
}
float map(vec3 p){
  vec3 q=p; q.xy*=rot(.12*sin(p.z*.3));
  float a=tp(q*1.35)/1.35; float w=mix(.12,.42,uA.y)+.05*sin(p.z*.8-uBeat*PI*.5)*uFieldAmt;
  float d=abs(a)-w*.4; 
  float b=dot(sin(q*5.3+uTime*.2),cos(q.yzx*5.3))/5.3, c=dot(sin(q*13.7),cos(q.zxy*13.7))/13.7;
  gV=b; d+=b*.32*uA.z+c*.22*uA.z;
  return max(d*.55,.12-length(p.xy-vec2(K)));
}
#include march
vec4 render(vec2 p){
  // travel along the gyroid's open channel
  float z=uFlow*.6+uSeed*30.; vec3 ro=vec3(.35*sin(z*.4),.35*cos(z*.33),z); K=90.;
  // step out of any wall we are in
  for(int i=0;i<6;i++){ float d=map(ro); if(d>.12) break; vec3 n=normalAt(ro,.05); ro+=n*(.16-d); }
  mat3 cam=look(ro,ro+vec3(.4*sin(uTime*.17),.35*sin(uTime*.13),1.),.6*sin(uTime*.08)); eye(ro,p,cam,.95,clamp(map(ro)*3.,.1,.8)); vec3 rd=cam*normalize(vec3(p,.95));
  float t=.02,d; int i; float gl=0.; for(i=0;i<110;i++){ d=map(ro+rd*t); if(d<.0012*t||t>14.) break; gl+=exp(-d*7.)*.012; t+=d; }
  vec3 fog=pal(.9)*.12+uKeys[1]*.22, col=fog; float al=0.;
  if(t<14.){
    ahead(t,rd,cam); vec3 q=ro+rd*t,n=normalAt(q,.003); map(q); float ve=gV; float ao=occl(q,n,.07);
    vec3 l=normalize(ro+cam*vec3(.4,.6,.5)-q); float at=1./(1.+t*t*.18); float dif=sat(dot(n,l)*.7+.3), fr=pow(1.-sat(dot(n,-rd)),3.); vec3 r=reflect(rd,n);
    // cheap subsurface: sample density just behind the surface
    float sss=sat(map(q-n*.12)*-4.+.55), th=sat(map(q+l*.18)/.18);
    vec2 u=vec2(atan(q.y,q.x)*.32,q.z*.16)+n.xy*.08; vec4 f=field(u);
    vec3 alb=mix(pal(.16+ve*1.4+q.z*.01),pal(.4),f.x*.45);
    col=alb*dif*at*2.1*ao*mix(.4,1.,th)+pal(.68)*sss*.16*ao;
    col+=(pow(sat(dot(r,l)),70.)*2.6+pow(sat(dot(r,l)),9.)*.3)*at*uKeys[2]; col+=fr*uKeys[3]*.5*ao;
    float vein=smoothstep(.035,.0,abs(ve))*.6+smoothstep(.55,.9,f.x)*uFieldAmt;
    float pulse=exp(-abs(fract(q.z*.09-uBeat*.25)-.5)*9.);
    col+=pal(.58+.1*sin(q.z*.3))*vein*(.2+2.6*pulse*(.4+uKick)+uMid*.4)*ao;
    col=mix(fog,col,exp(-t*t*.022)); al=exp(-t*.14);
  }
  col+=pal(.72)*gl*(.35+.6*uBass);
  return vec4(col,al);
}
#include scenefoot

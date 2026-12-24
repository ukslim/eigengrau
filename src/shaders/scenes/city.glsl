#include frag
// Conway's city: grid-traversed towers whose windows run the cellular automaton. Rain-wet streets mirror it.
float hgt(vec2 c){ float r=h21(c+floor(uSeed*99.)); float dn=tn(vec3(c*.13,uSeed*9.)); 
  if(abs(c.x)<.5) return .02; if(mod(c.y,7.)<.5) return .02; 
  return .35+pow(r,2.)*4.2*smoothstep(.2,.8,dn)+.6*r+spec(fract(r*7.))*1.1; }
// returns t, normal
float trace(vec3 ro,vec3 rd,out vec3 n,out vec2 id,out float H,int steps){
  vec2 c=floor(ro.xz), s=sign(rd.xz), inv=1./(abs(rd.xz)+1e-6); vec2 tn2=(s*(c-ro.xz)+.5+.5*s)*inv; float t=0.; n=vec3(0); float tg=rd.y<0.?-ro.y/rd.y:1e5;
  for(int i=0;i<steps;i++){
    H=hgt(c); float m=.11; 
    // box slab test for the tower inset in its cell
    vec3 b=vec3(.5-m,H*.5,.5-m), q=ro-vec3(c.x+.5,H*.5,c.y+.5); vec3 k=1./rd, a=k*q, z=abs(k)*b; vec3 t1=-a-z,t2=-a+z; float tN=max(max(t1.x,t1.y),t1.z),tF=min(min(t2.x,t2.y),t2.z);
    if(tN<tF&&tN>0.){ n=-sign(rd)*step(t1.yzx,t1.xyz)*step(t1.zxy,t1.xyz); id=c; return tN; }
    if(tn2.x<tn2.y){ t=tn2.x; tn2.x+=inv.x; c.x+=s.x; } else { t=tn2.y; tn2.y+=inv.y; c.y+=s.y; }
    if(t>tg) break; if(t>60.) break;
  }
  if(tg<60.){ n=vec3(0,1,0); id=vec2(-999); return tg; }
  return 1e5;
}
vec3 skyc(vec3 rd){ float h=max(rd.y,0.); vec3 c=mix(pal(.72)*.55,uKeys[0]*.5,smoothstep(0.,.45,h)); c+=pal(.6)*exp(-h*13.)*.6;
  float sc=fbm3(vec3(rd.xz/(h+.12)*.8,uTime*.05)); c+=pal(.85)*sc*sc*.22*smoothstep(.02,.25,h); return c; }
vec3 lit(vec3 q,vec3 n,vec2 id,float H,float t){
  if(id.x<-900.){ // street: lane light trails
    vec3 c=uKeys[0]*.1; float lane=abs(q.x-.5); float z=q.z*.35+(q.x>.5?uTime*1.7:-uTime*1.4); float car=smoothstep(.86,1.,tn(vec3(floor(q.x*9.)*7.,z*1.5,3.)))*step(lane,.5);
    c+=(q.x>.5?pal(.95):pal(.5))*car*4.*smoothstep(.09,.02,abs(fract(q.x*4.5)-.5)*.2); 
    float ln=smoothstep(.03,.0,abs(fract(q.z)-.5)-.2)*smoothstep(.012,.004,abs(q.x-.5)); c+=ln*.15; return c; }
  float r=h21(id*1.7+3.); if(n.y>.5){ float rim=max(abs(fract(q.x)-.5),abs(fract(q.z)-.5)); return pal(r)*smoothstep(.35,.39,rim)*(.7+3.*uKick)*step(.45,r)+uKeys[0]*.2; }
  vec2 u=abs(n.x)>.5?q.zy:q.xy; vec2 g=u*vec2(9.,11.); vec2 ci=floor(g), f=fract(g);
  float win=smoothstep(.5,.4,abs(f.x-.5)*1.25)*smoothstep(.5,.4,abs(f.y-.5)*1.3);
  float ca=texture(uField,(ci+.5)/128.+vec2(r,n.x*.37+id.y*.11)).x; float rnd=h21(ci+id*13.);
  float on=mix(step(.68,rnd),smoothstep(.35,.65,ca),uFieldAmt); 
  vec3 wc=mix(vec3(1.,.72,.42),pal(r*.7+.25),.65); vec3 c=wc*win*on*(.9+1.6*step(.93,rnd)); c*=mix(1.,.35,smoothstep(20.,40.,t));
  c+=uKeys[1]*.03*(1.+n.x);
  // vertical neon spines, bars of the spectrum
  float e=min(abs(fract(u.x)-.12),abs(fract(u.x)-.88)); float bar=smoothstep(.012,.003,e)*step(.55,r); c+=pal(r+.3)*bar*3.*(q.y/H<spec(fract(r*7.))*1.4+.15?1.5:.12);
  return c;
}
vec4 render(vec2 p){
  float z=uFlow*1.5+uSeed*70.; float y=mix(.45,2.7,smoothstep(.2,.8,.5+.5*sin(uTime*.16+uA.x*6.))); vec3 ro=vec3(.5+.18*sin(uTime*.3),y,z);
  vec3 ta=ro+vec3(.55*sin(uTime*.11+uA.y*6.),-.12-.2*(y-.4),1.); if(y>.4&&uA.w>.7) ta.x*=1.8; mat3 cam=look(ro,ta,.3*sin(uTime*.19)); eye(ro,p,cam,1.05,.65); vec3 rd=cam*normalize(vec3(p,1.05));
  vec3 n; vec2 id; float H; float t=trace(ro,rd,n,id,H,90); vec3 col=skyc(rd); float al=0.;
  vec3 fogc=pal(.72)*.32+pal(.6)*.1;
  if(t<1e4){
    ahead(t,rd,cam); vec3 q=ro+rd*t; col=lit(q,n,id,H,t); bool g=id.x<-900.;
    float fr=mix(.04,1.,pow(1.-sat(dot(n,-rd)),5.));
    vec3 nn=n; if(g){ vec2 w=(vec2(tn(vec3(q.xz*22.,uTime*2.)),tn(vec3(q.zx*22.,uTime*2.+9.)))-.5); float pud=smoothstep(.35,.65,tn(vec3(q.xz*2.3,1.))); nn=normalize(n+vec3(w.x,0,w.y)*mix(.22,.03,pud)); fr=mix(.25,.9,fr)*mix(.45,1.,pud); }
    vec3 r=reflect(rd,nn),n2; vec2 i2; float H2; float t2=trace(q+n*.002,r,n2,i2,H2,g?40:14); vec3 rc=skyc(r); if(t2<1e4){ rc=lit(q+r*t2,n2,i2,H2,t+t2); rc=mix(fogc,rc,exp(-(t+t2)*.06)); }
    col+=rc*fr*(g?1.:.7); col=mix(fogc,col,exp(-t*.055)); al=exp(-t*.05);
  }
  // rain
  for(int i=0;i<3;i++){ float k=float(i)+1.; vec2 u=sheet(p,.4*k-.8)*vec2(18.,1.3)*k*.7; u.x+=p.y*.8; u.y+=uTime*(5.+k); vec2 c=floor(u); c.y=floor(u.y+h11(c.x+k*9.)*9.); float dr=step(.93,h21(c+k*7.))*smoothstep(.12,.0,abs(fract(u.x)-.5)); col+=dr*.035*uKeys[2]; }
  return vec4(col,al);
}
#include scenefoot

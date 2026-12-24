#include frag
// Maneki-neko: left paw for customers, right paw for fortune. An infinite supply of both.
const vec2 C=vec2(1.9,1.7); vec2 cid; float M; float wv;
float cat(vec3 p,float s){
  float d=ellip(p-vec3(0,.52,0),vec3(.52,.56,.44)); d=smin(d,ellip(p-vec3(0,1.22,.03),vec3(.52,.43,.42)),.07); M=0.;
  vec3 e=p-vec3(0,1.52,.0); e.x=abs(e.x)-.31; e.xy*=rot(-.32); float er=rcone(e,.15,.025,.26); er=max(er,-(length(e-vec3(0,.09,.2))-.13)); d=smin(d,er,.04);
  vec3 f=p; f.x=abs(f.x); d=smin(d,ellip(f-vec3(.25,.1,.32),vec3(.17,.11,.2)),.05);                                       // feet
  vec3 sh=vec3(-.42,.78,.12); float a=wv; vec3 el=sh+vec3(-.17,.2,.1); vec3 h=el+.5*vec3(.05,cos(a),sin(a)); float ar=min(cap(p,sh,el,.13),cap(p,el,h,.125)); ar=smin(ar,length(p-h)-.16,.05); d=smin(d,ar,.06);  // the paw
  vec3 b=vec3(.2,.5,.42); d=smin(d,cap(p,vec3(.42,.72,.1),b,.115),.05); 
  float tl=length(vec2(length(p.xz-vec2(.15,-.45))-.16,p.y-.22))-.07; d=smin(d,tl,.04);
  float col=length(vec2(length(p.xz*vec2(.95,1.1))-.36,p.y-.92))-.055; if(col<d){d=col;M=1.;} float bl=length(p-vec3(0,.84,.42))-.1; if(bl<d){d=bl;M=2.;}
  vec3 k=p-vec3(.12,.42,.53); k.xy*=rot(.12); float co=max(length(k.xy*vec2(1.25,.8))-.25,abs(k.z)-.035)-.012; if(co<d){d=co;M=3.;} return d; }
float map(vec3 p){ cid=floor(p.xz/C); vec3 q=p; q.xz=(fract(p.xz/C)-.5)*C; q.y-=cid.y*.62; float h=h21(cid+uSeed*9.); wv=.12+.62*(.5+.5*cos(uBeat*PI*(h>.7?.5:1.)+(uA.w>.5?(cid.x+cid.y)*.6:0.))); q.xz*=rot(PI+.12*sin(uBeat*PI*.5+cid.x)); q.y/=1.+.035*sin(uBeat*TAU);
  float zz=(fract(p.z/C.y)-.5)*C.y; float bb=max(max(abs(q.x)-.78,abs(q.z)-.72),abs(q.y-1.)-1.1); float d; if(bb>.2) d=bb; else d=cat(q,1.)*.82; 
  if(q.y<d){d=q.y;M=4.;} float up=max(q.y-.62,C.y*.5-zz); if(up<d){d=up;M=5.;} return d; }
#include march
vec3 face(vec3 q,vec3 base,float h){ vec2 u=q.xy-vec2(0,1.2); float x=abs(u.x); vec3 c=base; float px=.012;
  c=mix(c,pal(.64)*1.1,smoothstep(.1,.05,length(vec2(x-.31,u.y+.1)))*.55);                                                 // blush
  float ey=abs(length(vec2(x-.2,u.y-.0))-.085)-.014; ey=max(ey,-(u.y-.02)); vec3 ink=vec3(.02,.015,.03); if(h>.45) { ey=length(vec2(x-.2,(u.y-.03)*.8))-.07; } c=mix(c,ink,smoothstep(px,-px*.3,ey)); if(h>.45) c=mix(c,vec3(1.2),smoothstep(px,-.002,length(vec2(x-.2+.02*sign(u.x),u.y-.06))-.022));
  float no=max(abs(u.x)+(u.y+.085)*-1.-.045,(u.y+.085)-.03); no=length(vec2(u.x*.9,u.y+.09))-.032; c=mix(c,pal(.66),smoothstep(px,-px*.3,no)); float mo=abs(length(vec2(x-.05,u.y+.125))-.05)-.009; mo=max(mo,u.y+.13); c=mix(c,ink,smoothstep(px,-px*.3,mo)); 
  for(int i=0;i<3;i++){ float k=float(i)-1.; vec2 w=vec2(x-.4,u.y+.1+k*.06-(x-.3)*k*-.25); c=mix(c,ink,smoothstep(px,-px*.3,max(abs(w.y)-.005,abs(w.x)-.09))); } return c; }
vec4 render(vec2 p){
  float z=uFlow*.5+uSeed*40.; float sl=.62/C.y; vec3 ro=vec3(.6*sin(uTime*.08)+uFlow*.12,z*sl+2.5+.45*sin(uTime*.1),z-.6); mat3 cam=look(ro,ro+vec3(.55*sin(uTime*.077),sl-.36+.08*sin(uTime*.11),1.),.12*sin(uTime*.12)); eye(ro,p,cam,1.2,2.); vec3 rd=cam*normalize(vec3(p,1.2));
  float r=length(p-vec2(0,.35)),an=atan(p.x,p.y-.35); vec3 bg=mix(pal(.5)*1.15,pal(.62),smoothstep(0.,1.5,r)); bg=mix(bg,pal(.42),smoothstep(-.1,.1,sin(an*16.+uTime*.3))*.6); // rising-sun rays
  float t=.1,d; bool hit=false; for(int i=0;i<120;i++){ vec3 q=ro+rd*t; d=map(q); if(d<.0012*t){hit=true;break;} vec2 k=(step(0.,rd.xz)*C-mod(q.xz,C))/rd.xz; t+=min(d,min(abs(k.x),abs(k.y))+.015); if(t>26.) break; }
  vec3 col=bg; float al=0.; if(hit){ ahead(t,rd,cam); vec3 q=ro+rd*t; float m=M; vec2 id=cid; vec3 n=normalAt(q,.003); vec3 l=q; l.xz=(fract(q.xz/C)-.5)*C; l.y-=id.y*.62; l.xz*=rot(PI+.12*sin(uBeat*PI*.5+id.x)); l.y/=1.+.035*sin(uBeat*TAU); float h=h21(id+uSeed*9.),g=h21(id+3.); vec3 L=normalize(vec3(-.5,.8,-.45)),rf=reflect(rd,n); float ao=occl(q,n,.06),sh=shade(q+n*.02,L,2.5,9.); vec3 a; float me=.0;
    if(m<.5){ bool go=g>.74; a=go?mix(pal(.42),vec3(1.,.7,.2),.5)*.9:g>.5?pal(h*.8+.1)*1.05:mix(vec3(1.),pal(.5),.35); me=go?.75:0.; if(!go&&g<.5){ float s=tn(l*2.6+h*40.); a=mix(a,h>.5?pal(.68):pal(.03)*.5+.02,smoothstep(.6,.63,s)); } if(l.y>1.42&&abs(abs(l.x)-.33)<.1&&l.z>.0) a=mix(a,pal(.65),.7); if(l.z>.12&&l.y>.85) a=face(l,a,h); } else if(m<1.5) a=pal(h*.7+.55)*.9; else if(m<2.5){ a=mix(pal(.42),vec3(1.,.72,.25),.6); me=.8; } else if(m<3.5){ a=mix(pal(.42),vec3(1.,.72,.25),.7)*1.05; me=.7; vec2 u=rot(.12)*(l.xy-vec2(.12,.42)); float s=min(abs(u.x)-.012,min(max(abs(abs(u.y)-.09)-.01,abs(u.x)-.07),max(abs(u.y)-.01,abs(u.x)-.09))); if(l.z>.5) a*=1.-.75*smoothstep(.01,-.004,s)*step(abs(u.y),.17); } else { float f=texture(uField,q.xz*.2).x; a=mix(pal(.70),pal(.86),step(.5,fract(q.x*1.05+(m>4.5?q.y:q.z)*1.17)))*.8; if(m>4.5) a=mix(pal(.42),vec3(1.,.72,.25),.5)*(.5+.4*step(.5,fract(q.x*2.1))); a+=pal(.5)*smoothstep(.6,.8,f)*uFieldAmt*.4; }
    vec3 ev=mix(uKeys[1]*.6,mix(pal(.5),vec3(1),.4)*1.3,smoothstep(-.2,.7,rf.y))+pal(.5)*smoothstep(.8,.95,sin(rf.x*7.+uTime*.4)*sin(rf.y*5.+1.))*1.6; float F=.05+.95*pow(1.-sat(dot(n,-rd)),5.); col=a*(1.-me*.6)*(sat(dot(n,L))*sh*1.05+.42*ao+.18*sat(-n.x))*mix(vec3(1),pal(.5),.4)+ev*mix(vec3(1),a,me)*max(F*.7,me)*ao*.85; col+=pal(.5)*pow(sat(dot(rf,L)),60.)*sh*1.6; if(m>1.5&&m<3.5) col*=1.+.8*uKick; col=mix(col,bg*.9,1.-exp(-max(t-4.,0.)*.075)); al=exp(-t*.04); }
  return vec4(col,al); }
#include scenefoot

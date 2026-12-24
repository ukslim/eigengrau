#include frag
// Saturday night in hyperspace. One skeleton, solved by inverse kinematics on the beat, then repeated forever.
vec3 hip,che,hed,hL,hR,fL,fR,eL,eR,kL,kR,sL,sR; float tw; const float CX=1.75,CZ=1.9;
vec3 ik(vec3 a,vec3 b,float l,vec3 pole){ vec3 d=b-a; float m=min(length(d),l*1.999); vec3 u=normalize(d); vec3 w=normalize(pole-u*dot(pole,u)); return a+u*m*.5+w*sqrt(max(l*l-m*m*.25,0.)); }
float ease(float x){ return x*x*(3.-2.*x); }
void pose(float b,float mv){
  float i=floor(b),f=ease(sat(fract(b)*1.7)); float s=mod(i,2.)*2.-1.; float x=mix(-s,s,f),bo=abs(sin(b*PI)),q=sin(b*PI*.5); // x swings side to side, one count each
  hip=vec3(.10*x,.98-.09*(1.-bo),0); tw=.25*x; vec3 a=vec3(0),c=vec3(0); float ex=0.;
  fL=vec3(-.2,.05,0); fR=vec3(.2,.05,0);
  if(mv<1.){ float u=.5+.5*x; a=mix(vec3(.18,.95,.22),vec3(.62,2.12,.12),u); c=vec3(-.38,1.05,.14); hip.x=.15*x; fL.y+=.0; }                       // the point
  else if(mv<2.){ float w=sin(b*PI); a=vec3(.46+.22*x,2.05,.08); c=vec3(-.46+.22*x,2.05,.08); hip.x=.16*x; fR.x+=.12*sat(x); fL.x-=.12*sat(-x); }       // wave them like you just don't care
  else if(mv<3.){ float w=sin(b*PI),v=cos(b*PI); a=vec3(.3,1.25+.2*w,.38*w+.12); c=vec3(-.3,1.25-.2*w,-.38*w+.12); fL.yz=vec2(.05+.32*sat(w),.26*v); fR.yz=vec2(.05+.32*sat(-w),-.26*v); hip.y-=.05; }    // running man
  else if(mv<4.){ float r=b*PI; a=vec3(.36+.12*cos(r),1.32+.17*sin(r),.36); c=vec3(-.36+.12*cos(r+PI),1.32+.17*sin(r+PI),.36); hip.x=.14*sin(r*.5); tw=.5*sin(r*.5); }   // wheels
  else if(mv<5.){ float j=pow(bo,.8)*.34; ex=j; a=vec3(.55*sat(j*4.)+.2,1.3+.85*sat(j*4.),.05); c=vec3(-a.x,a.y,.05); fL.x-=.3*sat(j*3.); fR.x+=.3*sat(j*3.); }                    // star jumps
  else { float w=x; a=vec3(.52,1.52+.24*w,.12); c=vec3(-.52,1.52-.24*w,.12); hip.x=-.12*w; fL.y+=.12*sat(w)*bo*2.; fR.y+=.12*sat(-w)*bo*2.; tw=-.3*w; }                                                                                             // walk like an Egyptian
  hip.y+=ex; fL.y+=ex; fR.y+=ex; a.y+=ex; c.y+=ex; a.y-=.06*(1.-bo); c.y-=.06*(1.-bo);
  che=hip+vec3(-.05*x,.5,.02); hed=che+vec3(.05*x,.34,.03); mat2 R=rot(tw); vec2 sh=R*vec2(.2,0); sL=che+vec3(-sh.x,.08,-sh.y); sR=che+vec3(sh.x,.08,sh.y); hR=a; hL=c; 
  eL=ik(sL,hL,.31,vec3(-1.,-.5,-.35)); eR=ik(sR,hR,.31,vec3(1.,-.5,-.35)); vec3 pL=hip+vec3(-.1,-.03,0),pR=hip+vec3(.1,-.03,0); kL=ik(pL,fL,.47,vec3(-.25,.1,1.)); kR=ik(pR,fR,.47,vec3(.25,.1,1.)); }
float mat_,ro_z; vec2 cid;
float guy(vec3 p){
  float d=ellip(p-hip,vec3(.165,.15,.125)); d=smin(d,cap(p,hip+vec3(0,.05,0),che,.115),.09); d=smin(d,ellip(p-che,vec3(.2,.19,.135)),.09); d=smin(d,cap(p,che,hed,.055),.05); 
  vec3 pL=hip+vec3(-.1,-.03,0),pR=hip+vec3(.1,-.03,0); float l=min(min(cap(p,pL,kL,.083),cap(p,kL,fL,.062)),min(cap(p,pR,kR,.083),cap(p,kR,fR,.062))); d=smin(d,l,.05); float a=min(min(cap(p,sL,eL,.056),cap(p,eL,hL,.044)),min(cap(p,sR,eR,.056),cap(p,eR,hR,.044))); d=smin(d,a,.045); d=min(d,min(length(p-hL),length(p-hR))-.062); d=min(d,min(ellip(p-fL-vec3(0,0,.06),vec3(.068,.052,.13)),ellip(p-fR-vec3(0,0,.06),vec3(.068,.052,.13))));
  mat_=0.; vec3 h=p-hed-vec3(0,.12,0); float hd=length(h)-.165; if(uB.z<.5){ vec3 e=h; e.x=abs(e.x); e-=vec3(.105,.15,0); hd=smin(hd,max(dot(e,normalize(vec3(.75,.55,0)))-.035,max(-e.y-.06,max(-e.x*.9+e.y*.42-.05,abs(e.z)-.03))),.02); } if(hd<d) mat_=1.; return min(d,hd); }
float map(vec3 p){ float fl=p.y; vec2 c=vec2(CX,CZ); cid=floor(p.xz/c); vec3 q=p; q.xz=(fract(p.xz/c)-.5)*c; if(mod(cid.x+cid.y,2.)>.5) q.x=-q.x; q.z=-q.z; float s=.9+.2*h21(cid+3.); float d; float b=max(length(q.xz)-.72,p.y-2.6); if(b>.25) d=b; else d=guy(q/s)*s*.85; mat_=fl<d?2.:mat_; return min(fl,d); }
#include march
vec3 tile(vec2 q,out float e){ vec2 g=q*1.35,i=floor(g),f=abs(fract(g)-.5); e=smoothstep(.49,.44,max(f.x,f.y)); float a=texture(uField,i*.027).x,r=length(i-floor(vec2(0,ro_z)*1.35)); float b=floor(uBeat),k=h21(i+b*.37); float m=uB.x<.33?step(.6,k):uB.x<.66?step(.5,fract((i.x+i.y)*.125-uBeat*.25)):step(.5,sin(r*.8-uBeat*PI)*.5+.5); m=mix(m,smoothstep(.3,.6,a),uFieldAmt*.5); return pal(uB.x<.33?h21(i+b)*.8+.1:(i.x+i.y)*.03+uBeat*.03+.3)*(.06+m*(.65+.9*uKick))*e; }
vec4 render(vec2 p){
  float mv=floor(h11(floor(uBeat/8.)+uSeed*50.)*6.); pose(uBeat,mv); float z=uFlow*.55; ro_z=z+4.; vec3 ro=vec3(.3*sin(uTime*.1)+CX*floor(uSeed*9.),1.55+.85*sin(uTime*.09+uA.x*6.)+.3,z); vec3 ta=ro+vec3(.9*sin(uTime*.083),-.12-.2*(ro.y-1.5),1.8); mat3 cam=look(ro,ta,.16*sin(uTime*.12)); vec3 bc=vec3(ro.x,3.95,ro.z+6.5); eye(ro,p,cam,1.15,1.4); vec3 rd=cam*normalize(vec3(p,1.15));
  vec3 bg=mix(uKeys[1]*.5+pal(.7)*.2,uKeys[0]*.4,smoothstep(-.02,.5,rd.y)); { float a=atan(rd.x,rd.z); for(int k=0;k<7;k++){ float f=float(k); vec2 o=vec2((f-3.)*.42,.95); vec2 q=vec2(a,rd.y)-o; float an=atan(q.x,-q.y)-.85*sin(uBeat*PI*.25*(1.+mod(f,2.))+f*1.3); bg+=pal(f*.13+.25)*exp(-an*an*170.)*smoothstep(1.7,.0,length(q))*(.4+.9*uKick)*.8; } }
  // mirrorball
  vec2 bs=isph(ro-bc,rd,.62); float t=.05+.06*blue(gl_FragCoord.xy).x,d=1.; bool hit=false; for(int i=0;i<115;i++){ vec3 q=ro+rd*t; d=map(q); if(d<.0012*t){hit=true;break;} vec2 c=vec2(CX,CZ); vec2 k=(step(0.,rd.xz)*c-mod(q.xz,c))/rd.xz; t+=min(d,min(abs(k.x),abs(k.y))+.02); if(t>30.||(q.y>2.9&&rd.y>0.)) break; }
  vec3 col=bg; float al=0.; if(bs.y>0.&&bs.x>0.&&(!hit||bs.x<t)){ ahead(bs.x,rd,cam); vec3 n=normalize(ro+rd*bs.x-bc); float la=asin(n.y),lo=atan(n.z,n.x)+uTime*.35; float R=floor(la*9.); float N=floor(cos((R+.5)/9.)*28.)+1.; vec2 g=vec2(floor(lo/TAU*N*2.),R); float l2=(R+.5)/9.,o2=(g.x+.5)/N/2.*TAU-uTime*.35; vec3 m=vec3(cos(l2)*cos(o2),sin(l2),cos(l2)*sin(o2)); m=normalize(m+(h33(vec3(g,1.))-.5)*.12); vec3 r=reflect(rd,m); float sp=pow(h21(g+floor(uBeat*2.)),5.); col=pal(h21(g)*.8+.1)*(.12+.5*pow(.5+.5*sin(r.x*9.+r.y*7.+uTime),3.))+pal(.5)*sp*2.6; vec2 e=abs(fract(vec2(lo/TAU*N*2.,la*9.))-.5); col*=smoothstep(.5,.42,max(e.x,e.y)); al=1.; }
  else if(hit){ ahead(t,rd,cam); vec3 q=ro+rd*t; float m=mat_; vec2 id=cid; vec3 n=m>1.5?vec3(0,1,0):normalAt(q,.0025); vec3 r=reflect(rd,n); float e; 
    // light flecks thrown by the ball
    vec3 bd=normalize(q-bc); float la=asin(bd.y)*13.,lo=(atan(bd.z,bd.x)+uTime*.35)*13.; vec2 g=floor(vec2(lo,la)),f=fract(vec2(lo,la))-.5; float fk=step(.55,h21(g))*smoothstep(.3,.12,length(f))*(.6+1.2*uSnare);
    if(m>1.5){ q.y=0.; col=tile(q.xz,e)*1.15; float s=1.; for(int i=1;i<5;i++){ float h=float(i)*.13; s=min(s,(map(q+vec3(0,h,0))+.02)/h); } col*=.35+.65*sat(s); vec3 e2=mix(uKeys[1]*.35+pal(.6)*.1,bg,.5); float tt=.12,k=0.,md=1.; for(int i=0;i<26;i++){ vec3 x=q+r*tt; float h=map(x); if(x.y>.05) md=min(md,h/(1.+tt)); if(h<.012&&x.y>.05) break; tt+=clamp(h,.02,.3); if(tt>5.) break; } k=smoothstep(.05,.01,md); float F=.08+.7*pow(1.-sat(-rd.y),5.); col+=mix(e2*.4,pal(h21(floor((q+r*tt).xz/vec2(CX,CZ)))*.7+.15)*.45,k)*F*e; col+=pal(.5)*fk*.3; }
    else { float h=h21(id*1.7+uSeed); vec3 a=pal(h*.75+.12); float pt=h21(id+8.); if(pt<.3) a=mix(a,pal(h+.45),step(.5,fract(q.y*7.))); else if(pt<.5) a=mix(a,pal(.5),step(.72,texture(uField,q.xy*.35).x)); float ao=occl(q,n,.05); vec3 dn; float e3; vec3 ug=tile(q.xz,e3); vec3 L=normalize(vec3(.4,.85,-.5)); vec3 ev=mix(uKeys[1]*.5,pal(.45)*1.2,smoothstep(-.3,.8,r.y))+pal(.6)*pow(sat(sin(r.x*8.+uTime)*sin(r.y*6.)),3.); if(m>.5&&m<1.5){ vec3 c=q-ro; float R=floor(asin(clamp(n.y,-1.,1.))*7.); float N=floor(cos((R+.5)/7.)*16.)+1.; float o=floor(atan(n.z,n.x)/TAU*N*2.); float s=pow(h21(vec2(o,R)+floor(uBeat*2.)),4.); a=pal(.42)*.7; col=a*(.25+ev*.9)+pal(.5)*s*2.4; } else col=a*(sat(dot(n,L))*1.15+.3+.25*sat(-dot(n,L)))*ao+a*pal(.55)*.2+ug*sat(-n.y*.6+.45)*.9*ao; col+=ev*(.06+.75*pow(1.-sat(dot(n,-rd)),4.))*ao; col+=pal(.5)*pow(sat(dot(r,L)),40.)*1.1; col+=pal(.5)*fk*.8; }
    col=mix(bg,col,exp(-max(t-3.,0.)*.09)); al=exp(-t*.05); }
  col+=pal(.65)*.05*(1.+uBass)*exp(-abs(rd.y)*3.); return vec4(col,al); }
#include scenefoot

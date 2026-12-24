#include frag
// The universe (which others call the Library). Hexagonal galleries, a shaft, and books that have learned to fly.
const float FH=2.3; float mt; float tp;
vec2 hx(vec2 p,out float sec){ float a=atan(p.y,p.x); sec=floor(a/(TAU/6.)+.5); a-=sec*TAU/6.; return length(p)*vec2(cos(a),sin(a)); }
vec3 bookp(float i){ float t=uFlow*.23+i*.79; return vec3(1.75*cos(t*(1.+.1*sin(i))+i),mod(i*1.37+uTime*(.22+.05*sin(i*3.)),11.)-5.5+tp,1.75*sin(t*(1.+.1*sin(i))+i)); }
float flyer(vec3 p,float i){ vec3 c=bookp(i),q=p-c; float l=length(q); if(l>.62) return l-.45; float t=uFlow*.23+i*.79; q.xz*=rot(t+i+1.57); q.yz*=rot(.25*sin(i+uTime)); float fl=.35+.55*sin(uBeat*PI+i*1.7); q.x=abs(q.x); q.xy*=rot(-fl); return min(box3(q-vec3(.17,.0,0),vec3(.17,.008,.13))-.004,box3(q-vec3(.155,.022,0),vec3(.15,.012+.01*sin(q.x*18.),.115)))*.8; }
float map(vec3 p){
  float s; vec2 h=hx(p.xz,s); float y=mod(p.y,FH),fl=floor(p.y/FH); float d=1e3; mt=0.;
  float wall=4.25-h.x; float sy=mod(y-.12,.44)-.22; float bx=floor(h.y/.062+.5); float shelf=step(abs(h.y),1.72); vec2 bid=vec2(bx+s*71.,floor((y-.12)/.44)+fl*9.); float rn=h21(bid); float bk=4.05+.075*rn-h.x; float bh=.27+.1*h21(bid+5.); if(sy+.2>bh||y<.14||y>2.02||shelf<.5) bk=wall; bk=max(bk,-9.); d=min(wall,bk); mt=bk<wall-.001?1.:2.;
  float bo=box2(vec2(h.x-4.1,abs(sy)-.215),vec2(.2,.014)); if(y>.1&&y<2.1&&bo<d){d=bo;mt=2.;} float up=box2(vec2(h.x-4.1,abs(abs(h.y)-.88)-.88),vec2(.22,.03)); if(up<d){d=up;mt=2.;}
  float yy=min(y,FH-y); float slab=max(3.02-h.x,abs(y>FH*.5?y-FH:y)-.09)-.01; if(slab<d){d=slab;mt=3.;}
  float rail=length(vec2(h.x-3.12,y-.68))-.035; float bal=max(length(vec2(h.x-3.12,mod(h.y+.09,.18)-.09))-.012-.012*pow(abs(sin(y*9.)),2.),abs(y-.38)-.3); rail=min(rail,bal); if(rail<d){d=rail;mt=4.;}
  float la=length(vec3(h.x-3.7,y-1.98,h.y))-.11; if(la<d){d=la;mt=5.;}
  float R=length(p.xz); if(R>2.75) d=min(d,R-2.35); else for(int i=0;i<9;i++){ float b=flyer(p,float(i)); if(b<d){d=b;mt=6.;} } return d*.78; }
#include march
vec4 render(vec2 p){
  tp=-uFlow*.34*(uA.x<.5?1.:-1.)+uSeed*50.; float a=uTime*.09+uA.y*6.; vec3 ro=vec3(.9*cos(a),tp,.9*sin(a)); float pit=(uA.x<.5?-1.:1.)*(.55+.45*sin(uTime*.12)); mat3 cam=look(ro,ro+vec3(-cos(a+.4*sin(uTime*.1)),pit,-sin(a+.4*sin(uTime*.1))),.25*sin(uTime*.09)); eye(ro,p,cam,.95,1.9); vec3 rd=cam*normalize(vec3(p,.95));
  float t=.03,d; bool hit=false; vec3 gl=vec3(0); vec3 warm=mix(vec3(1.,.62,.25),pal(.42),.35); for(int i=0;i<120;i++){ vec3 q=ro+rd*t; d=map(q); float s; vec2 h=hx(q.xz,s); float y=mod(q.y,FH); float l=length(vec3(h.x-3.7,y-1.98,h.y)); gl+=warm*.0016/(l*l+.03)*min(d,.5)*exp(-t*.06); if(d<.001*t+.0003){hit=true;break;} t+=d; if(t>34.) break; }
  vec3 fog=mix(pal(.45),warm,.5)*.42; vec3 col=fog; float al=0.;
  if(hit){ ahead(t,rd,cam); vec3 q=ro+rd*t; float m=mt; vec3 n=normalAt(q,.0025+.0006*t); float s; vec2 h=hx(q.xz,s); float y=mod(q.y,FH),fl=floor(q.y/FH); float sa=s*TAU/6.; vec3 lp=vec3(3.7*cos(sa),fl*FH+1.98,3.7*sin(sa)); vec3 L=lp-q; float ld=length(L); L/=ld; vec3 al_; float gs=0.; 
    if(m<1.5){ float bx=floor(h.y/.062+.5); vec2 bid=vec2(bx+s*71.,floor((y-.12)/.44)+fl*9.); float k=h21(bid+2.); al_=pal(k*.85+.06)*(.45+.6*h21(bid+7.)); float sy=mod(y-.12,.44)/.44; float gd=smoothstep(.02,.0,abs(abs(sy-.33)-.18)-.012)*step(.35,k)+smoothstep(.02,.0,abs(sy-.4)-.02)*step(.7,k); al_=mix(al_,vec3(1.,.72,.3),gd*.8); gs=gd; al_*=.65+.35*cos((fract(h.y/.062+.5)-.5)*2.6); float f=texture(uField,vec2((bx+s*71.)*.013,bid.y*.05)).x; al_+=pal(.6)*smoothstep(.6,.85,f)*uFieldAmt*(.25+1.3*uKick); }
    else if(m<2.5) al_=mix(uKeys[0],vec3(.30,.14,.06),.7)*(.7+.5*tn(q*vec3(3.,22.,3.))); else if(m<3.5){ float ck=mod(floor(q.x*2.2)+floor(q.z*2.2),2.); al_=n.y>.5?mix(pal(.12)*.5,mix(vec3(.6,.5,.4),pal(.45),.5),ck):mix(vec3(.36,.2,.1),pal(.6),.2); } else if(m<4.5){ al_=vec3(.95,.65,.25); gs=.8; } else if(m<5.5) al_=vec3(0); else al_=n.y*n.y>.1&&fract(length(q-ro)*30.)>.0?mix(vec3(1.,.95,.85),pal(.5),.4):pal(.64);
    float ao=occl(q,n,.07); float df=sat(dot(n,L)*.7+.3); vec3 ce=normalize(vec3(-q.x,1.2*(uA.x<.5?1.:1.),-q.z)); col=al_*(warm*df*2.6/(ld*ld+.5)+(.16+.22*sat(dot(n,ce)))*mix(vec3(1),pal(.5),.6))*ao; vec3 r=reflect(rd,n); col+=(gs*.9+.06)*warm*pow(sat(dot(r,L)),24.)*1.6; if(m>4.5&&m<5.5) col=warm*(3.+2.*uKick); if(m>5.5) col=al_*(.75+.5*n.y)*mix(vec3(1),warm,.4)*(1.+.5*uKick)*1.1; col=mix(fog,col,exp(-t*.075)); al=exp(-t*.05); }
  col+=gl*(1.+.6*uKick); for(int k=0;k<2;k++){ vec2 u=sheet(p,.6*float(k)-.4)*(4.+float(k)*3.)+vec2(uTime*.1,-uTime*.07); vec2 g=floor(u),f=fract(u)-.5; float l=length(f-(h22(g)-.5)*.7); col+=warm*smoothstep(.03,.0,l)*pow(h21(g+3.),6.)*.8; } return vec4(col,al); }
#include scenefoot

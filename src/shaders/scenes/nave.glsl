#include frag
// A cathedral with no end wall. Every shaft of light is traced back to the pane it came through.
const float W=2.5,SP=3.2; vec3 L; 
vec3 pane(float z,float y,float side,out float m){ // stained glass colour at a point on the aisle wall
  float id=floor(z/SP); vec2 q=vec2(fract(z/SP)-.5,(y-1.9))*vec2(SP,1.); float hw=.92; float arch=max(abs(q.x)-hw,max(-q.y-1.05,0.)); float top=length(vec2(abs(q.x)+.75,max(q.y-1.05,0.)))-(hw+.75); float d=q.y>1.05?top:max(abs(q.x)-hw,-q.y-1.05); m=smoothstep(.03,-.03,d); if(m<=0.) return vec3(0);
  float lead=smoothstep(.015,.045,abs(abs(q.x)-.31))*smoothstep(.02,.05,-d); vec2 u=q*3.4+vec2(id*7.+side*3.,0); vec2 g=floor(u); float a=9.,b=9.; vec2 cid; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 h=g+vec2(i,j); vec2 o=h+.5+.42*sin(h22(h)*TAU+uTime*.15)-u; float l=dot(o,o); if(l<a){b=a;a=l;cid=h;} else b=min(b,l); } lead*=smoothstep(.02,.1,sqrt(b)-sqrt(a));
  float ro=length(q-vec2(0,1.15)); if(ro<.5){ float an=atan(q.x,q.y-1.15); cid=vec2(floor(an*8./TAU+.5),floor(ro*6.)); lead=smoothstep(.02,.06,abs(fract(an*8./TAU)-.5))*smoothstep(.0,.1,abs(fract(ro*6.)-.5)); lead=max(lead,.0); }
  float f=texture(uField,vec2(z*.11,y*.16)).x; float hu=h21(cid+id*3.)*.62+.12+f*.35*uFieldAmt; vec3 c=pal(hu); c=max(mix(vec3(lum(c)),c,1.5),0.); float pul=1.+1.6*uKick*step(.7,h21(cid+floor(uBeat))); return c*lead*m*(.8+.5*h21(cid+9.))*pul; }
float hs(float x,float y,float w,float y0){ float c=w*.72; return y>y0?length(vec2(abs(x)+c,y-y0))-(w+c):abs(x)-w; } // pointed-arch hollow: <0 inside
float map(vec3 p){ float zz=(fract(p.z/SP)-.5)*SP; float x=abs(p.x);
  float nave=hs(p.x,p.y,W,3.3), bay=hs(zz,p.y,SP*.5-.05,3.75); float d=-max(nave,-9.); // inside the main vault
  float cross_=-max(bay,x-W-.55); d=max(min(d,9.),-9.); d=smax(d,cross_,.02)*1.; d=max(-nave,0.)>0.?-nave:max(-nave,-9.); d=max(d,min(-bay,W+.5-x)); // union of the nave and the cross-vaults
  float zc=(fract(p.z/SP+.5)-.5)*SP; vec2 c=vec2(x-W,zc); float a=atan(c.y,c.x); float cr=.2+.035*abs(cos(a*4.))+.12*smoothstep(.55,.0,p.y)+.1*smoothstep(3.05,3.3,p.y)*smoothstep(3.6,3.3,p.y); float col=length(c)-cr; d=min(d,col*.8);
  float rib=abs(nave+.0)-.09; rib=max(rib,abs(zc)-.08); d=min(d,p.y>3.2?max(rib,-(nave+.12))*.7:9.); 
  float wl=W+.45-x; d=min(d,wl); return min(d,p.y)*.85; }
#include march
vec4 render(vec2 p){
  float z=uFlow*.85+uSeed*90.; vec3 ro=vec3(.8*sin(uTime*.09),1.25+.8*sin(uTime*.07+uA.x*6.),z); mat3 cam=look(ro,ro+vec3(.35*sin(uTime*.11),.28+.22*sin(uTime*.083),1.),.1*sin(uTime*.13)); eye(ro,p,cam,1.05,2.5); vec3 rd=cam*normalize(vec3(p,1.05)); float sg=uA.y>.5?1.:-1.; L=normalize(vec3(sg*1.,.62,.32)); // toward the sun
  float t=.02,d; bool hit=false; for(int i=0;i<110;i++){ d=map(ro+rd*t); if(d<.0012*t+.0004){hit=true;break;} t+=d; if(t>46.) break; }
  if(hit) ahead(t,rd,cam); vec3 q=ro+rd*t; vec3 col=vec3(0); float m; float wx=W+.45; vec3 stone=mix(vec3(.6,.52,.42),pal(.45),.35)*.95;
  float fl=0.; vec3 rq=q,rr=rd; if(hit){ vec3 n=normalAt(q,.003+.0008*t); bool flo=q.y<.02; 
    if(abs(q.x)>wx-.03){ float k; vec3 g=pane(q.z,q.y,sign(q.x),k); col=mix(stone*.05,g*(sign(q.x)==sg?2.3:1.25),k); }
    else { float ao=occl(q,n,.09); float dl=0.; vec3 s=q+n*.01; float tw=(sg*wx-s.x)/L.x; vec3 h=s+L*tw; float k; vec3 g=pane(h.z,h.y,sg,k); float zc=(fract((s+L*(sg*W-s.x)/L.x).z/SP+.5)-.5)*SP; float sh=smoothstep(.2,.3,abs(zc)); if(flo){ vec2 tl=q.xz*1.6; float ck=mod(floor(tl.x)+floor(tl.y),2.); stone=mix(pal(.12)*.35,stone,ck*.7+.15); } col=stone*(g*sat(dot(n,L))*3.*sh+ao*(.07*pal(.5)+.16*pal(.3)*(.5+.5*n.y))); col+=stone*pal(.62)*.16*ao*sat(-n.x*sign(q.x)*.5+.5); 
      if(flo){ vec3 r=reflect(rd,vec3(0,1,0)); r.xz+=.012*(tn4(q*7.).xy-.5); float ty=(sign(r.x)*wx-q.x)/r.x; vec3 e=q+r*ty; float k2; vec3 g2=pane(e.z,e.y,sign(r.x),k2); float zz=(fract((q+r*(sign(r.x)*W-q.x)/r.x).z/SP+.5)-.5)*SP; col+=g2*smoothstep(.2,.26,abs(zz))*(.12+.75*pow(1.-sat(-rd.y),4.))*1.1; } }
    col*=exp(-t*.035); }
  col=mix(pal(.5)*1.05,col,hit?exp(-max(t-6.,0.)*.055):0.);
  vec3 sc=vec3(0); float j=blue(gl_FragCoord.xy).x; float tm=min(t,18.); const int N=34; for(int i=0;i<N;i++){ float s=(float(i)+j)/float(N)*tm; vec3 x=ro+rd*s; float tw=(sg*wx-x.x)/L.x; vec3 h=x+L*tw; float k; vec3 g=pane(h.z,h.y,sg,k); vec3 c=x+L*((sg*W-x.x)/L.x); float zc=(fract(c.z/SP+.5)-.5)*SP; float du=.55+.9*tn(x*1.7+vec3(0,uTime*.12,0)); sc+=g*smoothstep(.18,.3,abs(zc))*du; } col+=sc*tm/float(N)*(.2+.08*uBass);
  return vec4(col,exp(-t*.05)); }
#include scenefoot

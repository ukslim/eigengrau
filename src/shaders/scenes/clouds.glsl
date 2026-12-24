#include frag
// Above the weather: a sea of cumulus at golden hour. Hot-air balloons, and sometimes something larger.
#include whale
vec3 sun; float Tb;
float dens(vec3 p,bool fine){ float y=p.y+.9; vec3 q=p*.32+vec3(0,0,uSeed*40.); float n=tn(q)*.6+tn(q*2.1+3.1)*.28; if(fine) n+=(tn(q*4.7+uTime*.05)*.6+tn(q*10.3)*.3)*.19; else n+=.09; 
  float big=tn(vec3(p.xz*.09,uSeed*9.).xzy); return sat((n-.36-y*.3+big*.42)*2.6); }
vec3 sky(vec3 rd){ float h=max(rd.y,0.); vec3 c=mix(pal(.46)*1.05,uKeys[1]*1.1+pal(.3)*.25,smoothstep(0.,.55,h)); c=mix(c,pal(.68)*1.1,.55*exp(-h*9.)); float s=max(dot(rd,sun),0.); c+=pal(.5)*(pow(s,900.)*16.+pow(s,40.)*.7+pow(s,6.)*.28); 
  float ci=fbm3(vec3(rd.xz/(rd.y+.12)*1.3*vec2(1.,3.),uTime*.02)); c+=pal(.5)*smoothstep(.5,.85,ci)*.35*smoothstep(.03,.25,h); return c; }
float bal(vec3 q){ float a=atan(q.z,q.x); float d=rcone(vec3(q.x,-q.y,q.z),1.,.26,1.25)-.022*abs(cos(a*9.))*smoothstep(1.,.3,abs(q.y)); d=max(d,-(q.y+1.42)); vec3 b=q+vec3(0,2.02,0); d=min(d,box3(b,vec3(.17,.14,.17))-.03); q.xz=abs(q.xz); d=min(d,cap(q,vec3(.17,-1.9,.17),vec3(.17,-1.4,.17),.012)); return d*.9; }
vec3 bpos(float i){ vec3 h=h33(vec3(i,uSeed*99.,3.)); float z=mod(h.z*30.+i*4.3-Tb*.55,30.)-3.; return vec3((h.x-.5)*(6.+z*.9)+.5*sin(uTime*.2+i)+sign(h.x-.5)*1.4,.15+h.y*2.7+.25*sin(uTime*.31+i*2.),z); }
vec4 render(vec2 p){
  Tb=uFlow; float tr=uFlow*.55; vec3 ro=vec3(0,1.35+.25*sin(uTime*.13),0); sun=normalize(vec3(.75*(uB.z-.5),.12+.16*uB.w,1.)); mat3 cam=look(ro,ro+vec3(.25*sin(uTime*.09),-.13+.08*sin(uTime*.11),1.),.1*sin(uTime*.12)); eye(ro,p,cam,1.35,3.); vec3 rd=cam*normalize(vec3(p,1.35));
  vec3 off=vec3(0,0,tr); float tm=60.; vec3 ob=vec3(0); bool hit=false; int N=uA.x<.72?7:2;
  for(int i=0;i<N;i++){ // balloons: bounding sphere first, then a short march
    vec3 c=bpos(float(i)); float R=.62+.5*h11(float(i)+7.); vec2 s=isph((ro-c)/R+vec3(0,.6,0),rd,1.75); if(s.y<0.||s.x*R>tm) continue; float t=max(s.x,0.);
    for(int k=0;k<44;k++){ vec3 q=(ro+rd*t*R-c)/R; float d=bal(q); if(d<.004){ if(t*R<tm){ tm=t*R; hit=true; vec2 e=vec2(.006,-.006); vec3 n=normalize(e.xyy*bal(q+e.xyy)+e.yyx*bal(q+e.yyx)+e.yxy*bal(q+e.yxy)+e.xxx*bal(q+e.xxx)); float id=h11(float(i)+3.3),a=atan(q.z,q.x)/TAU+uTime*.02*(id-.5); float st; 
          if(id<.25) st=floor(fract(a*9.)*2.)*.5+.1; else if(id<.5) st=floor(fract(q.y*2.+abs(fract(a*9.)-.5)*1.2)*3.)/3.; else if(id<.75) st=texture(uField,vec2(a*2.,q.y*.4)).x*.6+.1; else st=mod(floor(a*18.)+floor(q.y*4.),2.)*.42+.12;
          vec3 al=pal(st+id*.8)*1.15+.04; if(q.y<-1.7) al=pal(.12)*.6+.05; float df=sat(dot(n,sun)*.6+.4); float tl=.5*exp(-abs(q.y+.2)*1.3)*(.35+1.6*uKick*step(.4,id)); al=max(mix(vec3(lum(al)),al,1.35),0.); ob=al*(df*1.25*mix(vec3(1),pal(.5),.5)+.55+tl*pal(.5))+pow(sat(dot(reflect(rd,n),sun)),24.)*.4; if(q.y>-1.9&&q.y<-1.42) ob+=pal(.5)*3.*uKick; } break; } t+=d; if(t>s.y) break; } }
  if(uA.x>=.55){ // the visitor
    vec3 c=vec3(mix(-3.4,3.4,fract(uA.y+uTime*.006)),.9+.5*sin(uTime*.23)+2.*uA.z*.4,8.+2.*sin(uTime*.1)); mat2 y=rot(1.1+.5*sin(uTime*.07)); vec2 s=isph((ro-c)/1.5,rd,2.9); if(s.y>0.&&s.x*1.5<tm){ float t=max(s.x,0.); for(int k=0;k<64;k++){ vec3 q=(ro+rd*t*1.5-c)/1.5; q.xz*=y; q.yz*=rot(.14*sin(uTime*.23+1.5)); vec2 w=whale(q,uTime*1.5); if(w.x<.004){ tm=t*1.5; hit=true; vec2 e=vec2(.01,-.01); vec3 n=normalize(e.xyy*whale(q+e.xyy,uTime*1.5).x+e.yyx*whale(q+e.yyx,uTime*1.5).x+e.yxy*whale(q+e.yxy,uTime*1.5).x+e.xxx*whale(q+e.xxx,uTime*1.5).x); n.yz*=transpose(rot(.14*sin(uTime*.23+1.5))); n.xz=n.xz*transpose(y); 
          float f=texture(uField,q.zy*.23+.5).x; vec3 al=mix(pal(.16+.1*f),pal(.44),w.y); float rim=pow(1.-sat(dot(n,-rd)),3.); ob=al*(sat(dot(n,sun)*.5+.5)*pal(.5)*1.1+.35*sky(vec3(n.x,abs(n.y),n.z)))+rim*pal(.55)*.8; vec3 st=floor(q*16.); float sp=step(.93,h31(st))*smoothstep(.4,.1,length(fract(q*16.)-.5)); ob+=pal(.6)*(sp*(1.+4.*uKick)+smoothstep(.62,.85,f)*uFieldAmt*(.5+1.5*uKick))*(1.-w.y); break; } t+=w.x; if(t>s.y) break; } } }
  // clouds, front to back, up to whatever is solid
  vec3 col=vec3(0); float iz=0.,T=1.,t=.4+blue(gl_FragCoord.xy).x*.5; float al=0.;
  for(int i=0;i<72;i++){ vec3 q=ro+rd*t; if(t>tm||T<.02||(q.y>1.7&&rd.y>0.)) break; float st=.12+t*.042; if(q.y<1.6){ vec3 w=q+off; float d=dens(w,t<22.); if(d>.004){ float l=dens(w+sun*.45,false)*.9+dens(w+sun*1.2,false)*.7; float lit=exp(-l*1.7),pw=1.-exp(-d*3.); vec3 c=mix(mix(uKeys[1],pal(.72),.45)*.5,pal(.5)*1.18,lit*mix(.5,1.,pw)); c=mix(c,pal(.62),.25*(1.-lit)*sat(q.y+.8)); c+=pal(.5)*pow(max(dot(rd,sun),0.),8.)*lit*1.2; c+=pal(.6)*uKick*.35*exp(-length(vec2(q.x,q.z-7.))*.35)*(1.-lit); c=mix(c,sky(vec3(rd.x,.02,rd.z)),1.-exp(-t*t*.0011)); float a=1.-exp(-d*st*3.6); iz+=T*a/t; col+=T*a*c; T*=1.-a; } } t+=st; if(t>46.) break; }
  vec3 bg=hit?mix(sky(rd),ob,exp(-tm*.035)):rd.y<.0?sky(vec3(rd.x,.01,rd.z)):sky(rd); col+=T*bg; if(hit) iz+=T/tm; if(iz>0.) ahead(1./iz,rd,cam); al=max(hit?exp(-tm*.02):0.,1.-T); 
  return vec4(col,al*smoothstep(.35,.0,rd.y-.02*float(hit)*60.)); }
#include scenefoot

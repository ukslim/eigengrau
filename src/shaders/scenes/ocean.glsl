#include frag
// Open water at the end of the day. Every sixteen beats something breaches.
#include whale
vec3 sun; float wt;
float sea(vec2 p,int n){ float a=0.,w=1.,s=0.,f=.55,sp=1.1,an=uSeed*9.; p+=uSeed*50.; for(int i=0;i<n;i++){ an+=2.399; vec2 d=vec2(sin(an),cos(an)); float x=dot(d,p)*f+wt*sp; float v=exp(sin(x)-1.); p-=d*v*cos(x)*w*.32; a+=v*w; s+=w; w*=.78; f*=1.24; sp*=1.09; } return (a/s-.42)*1.5*(.9+uBass*.5); }
vec3 sky(vec3 rd){ float h=max(rd.y,0.); vec3 c=mix(pal(.45)*.95,uKeys[1]*.9,smoothstep(0.,.6,h)); c=mix(c,pal(.67)*1.15,.75*exp(-h*7.)); vec2 u=rd.xz/(rd.y+.09); float n=fbm(vec3(u*vec2(.5,1.2)+uTime*.02,uSeed*7.)); float n2_=fbm3(vec3(u*vec2(.5,1.2)+sun.xz*.35+uTime*.02,uSeed*7.)); float cl=smoothstep(.46,.75,n)*smoothstep(.0,.16,h); c=mix(c,mix(pal(.75)*.7,pal(.5)*1.35,sat(.6+(n-n2_)*3.)),cl*.8);
  float s=max(dot(rd,sun),0.); c+=pal(.5)*(smoothstep(.9982,.9988,s)*7.+pow(s,60.)*.9+pow(s,7.)*.3); return c; }
vec4 render(vec2 p){
  wt=uTime*1.15; sun=normalize(vec3(.5*(uB.x-.5),.07+.13*uB.y,1.)); float z0=uFlow*.7; vec3 ro=vec3(0,1.25+.3*sin(uTime*.2),z0); ro.y+=sea(ro.xz,6)*.5; mat3 cam=look(ro,ro+vec3(.2*sin(uTime*.07),-.09,1.),.07*sin(uTime*.31)); eye(ro,p,cam,1.4,3.); vec3 rd=cam*normalize(vec3(p,1.4));
  float T=0.,t=0.; bool w=false; vec3 col; float al=0.;
  if(rd.y<.09){ t=rd.y<-1e-3?min(max((ro.y-1.1)/-rd.y,0.),70.):0.; float lt=t; for(int i=0;i<72;i++){ vec3 q=ro+rd*t; float d=q.y-sea(q.xz,t<14.?9:6); if(d<.002*t){ w=true; break; } lt=t; t+=max(d*.62,.006*t+.004); if(t>75.) break; } }
  // whale: a parabola through the air, nose following the path
  float ph=fract(uBeat/16.+.55),kk=(ph-.5)*3.2; float cyc=floor(uBeat/16.+.55); vec3 wp=vec3((h11(cyc+uSeed*9.)-.5)*6.+kk*2.3,3.3-kk*kk*6.5,z0+9.5+2.*h11(cyc+3.)); vec2 v=normalize(vec2(2.3,-13.*kk)); vec3 X=vec3(v.x,v.y,0.),Y=vec3(-v.y,v.x,0.); bool hit=false; vec3 ob; float tw=w?t:1e4;
  if(abs(kk)<1.1){ vec2 s=isph((ro-wp)/1.15,rd,2.8); if(s.y>0.&&s.x*1.15<tw){ float r=max(s.x,0.); float ro_=kk*1.6; for(int i=0;i<60;i++){ vec3 q=(ro+rd*r*1.15-wp)/1.15; vec3 l=vec3(q.z,dot(q,Y),dot(q,X)); l.xy*=rot(ro_); vec2 h=whale(l,kk*4.); if(h.x<.004){ if(r*1.15<tw){ hit=true; tw=r*1.15; vec2 e=vec2(.012,-.012); vec3 n=normalize(e.xyy*whale(l+e.xyy,kk*4.).x+e.yyx*whale(l+e.yyx,kk*4.).x+e.yxy*whale(l+e.yxy,kk*4.).x+e.xxx*whale(l+e.xxx,kk*4.).x); n.xy=n.xy*transpose(rot(ro_)); n=X*n.z+Y*n.y+vec3(0,0,1)*n.x; float f=texture(uField,l.zy*.23+.5).x; vec3 a=mix(pal(.14+.08*f),pal(.45),h.y); ob=a*(sat(dot(n,sun)*.5+.5)*pal(.5)*1.1+.35*sky(vec3(n.x,abs(n.y),n.z)))+pal(.55)*pow(1.-sat(dot(n,-rd)),3.)*.9+pow(sat(dot(reflect(rd,n),sun)),30.)*2.; ob+=pal(.62)*smoothstep(.6,.85,f)*(1.-h.y)*uFieldAmt*(.3+1.6*uKick); } break; } r+=h.x; if(r>s.y) break; } } }
  if(hit||w) ahead(hit?tw:t,rd,cam);
  if(hit){ col=ob; al=1.; }
  else if(w){ vec3 q=ro+rd*t; float e=.012+.0035*t; float h=sea(q.xz,14); vec3 n=normalize(vec3(h-sea(q.xz+vec2(e,0),14),e,h-sea(q.xz+vec2(0,e),14))); n=normalize(mix(n,vec3(0,1,0),sat(t*.016))); float fr=.03+.97*pow(1.-sat(dot(n,-rd)),5.); vec3 r=reflect(rd,n); r.y=abs(r.y); col=mix(uKeys[0]*.7+uKeys[1]*.22,sky(r),fr); col+=pal(.32)*sat(h*.9+.35)*pow(sat(dot(rd,sun)*.5+.6),2.)*.42; 
    col+=pal(.5)*pow(sat(dot(r,sun)),260.)*7.; float fo=smoothstep(.42,.75,h+.25*tn(vec3(q.xz*5.,uTime*.4))); col=mix(col,pal(.5)*.95,fo*.6*smoothstep(30.,4.,t)); float bi=field(q.xz*.13).x; col+=pal(.62)*smoothstep(.62,.95,bi)*uFieldAmt*(.25+1.2*uKick)*exp(-t*.07);
    for(int k=0;k<2;k++){ float x=k==0?-.71:.71; vec2 c=wp.xz-vec2(kk*2.3,0)+vec2(x*2.3,0); float ag=kk-x; if(ag>0.){ float d=length(q.xz-c); col+=pal(.5)*exp(-abs(d-ag*3.2)*3.)*exp(-ag*2.2)*.7; } } col=mix(col,sky(vec3(rd.x,.015,rd.z)),1.-exp(-t*t*.0006)); al=exp(-t*.03); }
  else col=sky(rd);
  for(int k=0;k<2;k++){ // splash crowns where it leaves and lands
    float x=k==0?-.71:.71,ag=(kk-x)*2.2; if(ag<=0.||ag>2.6) continue; vec3 c=vec3(wp.x-kk*2.3+x*2.3,0,wp.z); float tz=(c.z-ro.z)/rd.z; if(tz<0.||tz>tw) continue; vec3 q=ro+rd*tz-c; float h=2.3*ag-1.15*ag*ag*1.35; float u=q.x/(.5+ag*.9); float n=fbm(vec3(q.xy*vec2(3.4,2.)-vec2(0,ag*3.4),float(k)+cyc)); float m=smoothstep(.0,.25,h*(1.-u*u*.75)*(.55+n*1.2)-q.y)*smoothstep(1.35,.5,abs(u))*smoothstep(-.3,.1,q.y); m*=smoothstep(.3,.62,n+.12*(1.-ag))*exp(-ag*.5); vec3 g=q*26.; float dr=pow(h31(floor(vec3(g.xy-vec2(0,ag*40.),cyc))),24.)*smoothstep(1.6,.2,length(q.xy-vec2(0,h*.6))); col=mix(col,pal(.5)*1.25,sat(m*.85)); col+=pal(.5)*dr*exp(-ag)*1.4; al=max(al,m); }
  return vec4(col,al); }
#include scenefoot

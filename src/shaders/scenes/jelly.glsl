#include frag
// A bloom of jellyfish. Every bell is a density, not a surface: light just collects where it is.
float hue,fl;
float jelly(vec3 p,float id,out float te){
  float t=uTime*(1.1+id*.5)+id*40.; float pu=.5+.5*sin(t); pu=pu*pu; float r=length(p.xz)+1e-4,a=atan(p.z,p.x); 
  float R=mix(.66,.5,pu),H=mix(.42,.6,pu); vec3 q=p; float lob=.018*cos(a*12.); 
  float bell=ellip(q,vec3(R+lob,H,R+lob)); bell=abs(bell)-.006; bell=max(bell,-(p.y+.1+.05*cos(a*12.)+.05*pu)); // open umbrella
  float y=-p.y; float sway=.16*y*sin(y*2.2-t*1.1)+.05*y; float n=floor(8.+id*8.); 
  vec2 w=p.xz-vec2(sin(t*.3+id*9.),cos(t*.27))*sway*.6; float r2=length(w),a2=atan(w.y,w.x)+.25*sin(y*3.-t)*sat(y); float s=TAU/n; float k=mod(a2,s)-s*.5; float ln=1.9+.9*sin(floor(a2/s)*7.); float rr=R*.86*(1.-.12*y)-.02+.05*sin(y*6.-t*1.6); float ten=length(vec2(r2-rr,k*r2))-.004*(1.-y/ln); ten=max(ten,max(-y+.05,y-ln));
  float fr=a2*3.+y*5.-t; float arm=abs(r2-.13-.07*sin(fr)*sat(y*2.)-.03*sin(fr*2.7+1.))-.004; arm=max(arm,max(-y,y-1.5-id*.6)); te=min(ten,arm); 
  float ring=abs(length(vec2(r-.2-.05*cos(a*4.),p.y-.12))-.05)-.004; return min(bell,ring); }
vec4 render(vec2 p){
  vec3 ro=vec3(.6*sin(uTime*.07),uFlow*.22+uSeed*60.,uTime*.16); mat3 cam=look(ro,ro+vec3(.35*sin(uTime*.05),.28+.12*sin(uTime*.08),1.),.16*sin(uTime*.09)); eye(ro,p,cam,1.25,1.8); vec3 rd=cam*normalize(vec3(p,1.25));
  float up=rd.y*.5+.5; vec3 col=mix(uKeys[0]*.35,mix(uKeys[1],pal(.3),.35)*.6,smoothstep(.35,1.05,up)); // water
  float an=atan(p.x+.3*sin(uTime*.05),1.75-p.y); float ry=tn(vec3(an*9.,uTime*.13,3.))*tn(vec3(an*23.,uTime*.2,7.)); col+=pal(.45)*pow(ry,1.5)*1.5*smoothstep(-.9,1.2,p.y); col+=pal(.5)*.25*exp(-length(p-vec2(0,1.5))*1.6);
  vec3 S=vec3(2.7,3.3,3.); float t=.3+.12*blue(gl_FragCoord.xy).x; vec3 acc=vec3(0); float al=0.,iz=0.;
  for(int i=0;i<84;i++){ vec3 q=ro+rd*t; vec3 c=floor(q/S); vec3 h=h33(c); vec3 l=(fract(q/S)-.5)*S; float d=.7,te=1.; 
    if(h.x>.3){ l.xz-=(h.yz-.5)*.9; l.y-=.55+.16*sin(uTime*(1.1+h.y*.5)+h.y*40.-1.); float sc=.62+.42*h.z; l.xy*=rot((h.x-.65)*.9); d=jelly(l/sc,h.y,te)*sc; te*=sc; vec3 a=pal(h.z*.5+.35+.12*l.y); vec3 b=pal(h.z*.5+.6+.1*l.y); float f=exp(-t*.21); float a0=lum(acc),pu=pow(sat(.5+.5*sin(l.y*4.+uBeat*PI*.5+h.x*6.)),6.); acc+=(a*.0085/(abs(d)+.011)+b*.0032/(abs(te)+.005)*(1.+3.5*pu*(.3+uKick)))*f*.42; iz+=(lum(acc)-a0)/t; al+=.004/(abs(d)+.01)*f; d=min(abs(d),abs(te)*1.0); }
    t+=clamp(d*.62,.016+.004*t,.42); if(t>13.) break; }
  col=col*exp(-al*.25)+acc*(1.-exp(-t)); if(iz>0.) ahead((lum(col)+.02)/iz,rd,cam);
  for(int k=0;k<3;k++){ float z=1.5+float(k)*1.4; vec2 u=(sheet(p,.45*float(k)-.5)*z+vec2(uTime*.05,-uFlow*.12))*3.+float(k)*17.; vec2 g=floor(u),f=fract(u)-.5; vec2 h=h22(g)-.5; float s=length(f-h*.7); col+=pal(.5)*smoothstep(.045,.0,s)*pow(h21(g+3.),4.)*.7; } // marine snow
  return vec4(col,sat(al*1.1)); }
#include scenefoot

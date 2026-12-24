#include frag
// Falling crystals, each grown from the same rules and different weather.
uniform sampler2D uIce;
vec2 ice(vec2 p,float id,float lod){ // p: hex radius 1 fills the quadrant
  if(length(p)>1.15) return vec2(0); vec2 l=vec2(p.x-p.y/1.7320508,p.y*1.1547005)*117.; vec2 q=vec2(mod(id,2.),floor(id/2.)); vec2 v=textureLod(uIce,(q*256.+128.+l+.5)/512.,0.).rg; return any(greaterThan(abs(l),vec2(125.)))?vec2(0):v; }
vec4 flake(vec2 p,float id,float blur,vec3 tilt,out float sp){
  sp=0.; if(dot(p,p)>1.5) return vec4(0); float e=.008+blur*.05; vec2 c=ice(p,id,0.),x=ice(p+vec2(e,0),id,0.),y=ice(p+vec2(0,e),id,0.),x2=ice(p-vec2(e,0),id,0.),y2=ice(p-vec2(0,e),id,0.);
  float m=(smoothstep(.75,1.05,c.x)*2.+smoothstep(.75,1.05,x.x)+smoothstep(.75,1.05,y.x)+smoothstep(.75,1.05,x2.x)+smoothstep(.75,1.05,y2.x))/6.; if(m<.004) return vec4(0);
  vec2 g=vec2(x.x-x2.x,y.x-y2.x); g/=1.+length(g)*.6; vec3 n=normalize(vec3(-g*1.6+tilt.xy,1.)); float r=length(p); vec3 L=normalize(vec3(.4*sin(uTime*.4),.7,.5)); float ed=sat(length(g)*1.3);
  vec3 a=mix(pal(.5),pal(.34),.5+.5*sin(c.y*46.+r*5.)); vec3 col=a*(.22+.5*sat(dot(n,L)))+pal(.5)*pow(sat(dot(reflect(vec3(0,0,-1),n),L)),9.)*1.5+pal(.64+.3*r)*ed*.55; col+=film(sat(n.z),1.+c.x*.8)*.12; 
  float gl=pow(h21(floor(p*90.)+id),40.)*pow(.5+.5*sin(uTime*4.+h21(floor(p*90.))*60.+tilt.x*30.),8.); sp=gl; col+=pal(.5)*gl*9.*(1.-blur); float wv=exp(-abs(r-fract(uBeat*.25)*1.4)*9.); col+=pal(.62)*wv*(.35+1.2*uKick)*m; return vec4(col,m*(.93-blur*.45)); }
vec4 render(vec2 p){
  p+=uPtr*.12; p.x-=uEye*.95;  float y=p.y*.5+.5; vec3 col=mix(uKeys[0]*.8+uKeys[1]*.2,mix(uKeys[1]*.75,pal(.72)*.6,.4),sat(y)); col+=pal(.6)*pow(tn(vec3(p*.9+uTime*.03,uSeed*9.)),3.)*.5; col+=pal(.45)*exp(-length(p-vec2(.9*sin(uTime*.05),.7))*1.7)*.5;
  for(int k=0;k<4;k++){ float s=1.1+float(k)*.7; vec2 u=p*s+vec2(.2*sin(uTime*.3+float(k)),uTime*(.1+.07*float(k)))+float(k)*13.; vec2 g=floor(u),f=fract(u)-.5; vec2 h=h22(g+uSeed)-.5; float R=.05+.13*h21(g+4.); float d=length(f-h*.6); col+=pal(.45+h21(g)*.3)*(smoothstep(R,R-.03,d)*.10+smoothstep(R,R-.012,d)*smoothstep(R-.04,R-.01,d)*.10); }
  float al=0.; sS=.95;
  for(int k=0;k<16;k++){ // back to front; the last is the hero
    float i=float(k); vec3 h=h33(vec3(i,3.,uSeed*31.)); bool he=k==15; float z=he?1.25:mix(6.5,1.15,pow(i/14.,.8)); float sp=.05+.16/z; float cy=h.x*3.+uFlow*sp*.8; float cyc=floor(cy); vec2 c=vec2((h33(vec3(i,cyc,8.)).x-.5)*3.9+.18*sin(uTime*.5+i*2.),mix(1.75,-1.75,fract(cy)));
    if(he) c=vec2(.55*sin(uTime*.11+uA.x*6.),.22*sin(uTime*.17)); float R=he?.74+.06*sin(uTime*.2)+.05*uKick:1.05/z*(.45+.3*h.z); float fs=1.-1.55/z; vec2 q=(p+vec2(uEye*(.95-fs),0)-c)/R; float an=uTime*(h.y-.5)*(he?.18:.7)+h.x*6.; q=rot(an)*q; vec3 t=vec3(sin(uTime*(.5+h.z*.5)+i),cos(uTime*(.4+h.y*.4)+i*2.),0.)*(he?.35:.75); q/=vec2(sqrt(1.-t.x*t.x*.75),sqrt(1.-t.y*t.y*.75)); float bl=he?0.:sat(abs(z-1.6)*.17); float s; vec4 f=flake(q,mod(i+floor(uA.z*4.),4.),bl,t,s); f.rgb*=he?1.1:mix(.95,.42,sat((z-1.5)*.2)); col=mix(col,f.rgb,f.a); al=max(al,f.a); sS=mix(sS,fs,f.a); }
  return vec4(col,al); }
#include scenefoot

#include frag
// Low culture, high reverence: copper bars, rotozoomer, shadebobs, a bouncing ball. CRT included.
uniform sampler2D uText; uniform float uTextW;
vec2 low(vec2 p){ vec2 cr=floor((p+vec2(2,1))*140.)/140.-vec2(2,1); return mix(p,cr,.999); } // big pixels
vec4 render(vec2 p){
  sS=.7; vec2 P0=p; vec2 q=low(p-vec2(uEye*sS,0)); vec3 c=vec3(0); int m=int(uA.x*3.99); float t=uTime;
  if(m==0){ // rotozoom
    float a=t*.4, z=1.6+1.2*sin(t*.5); vec2 u=rot(a)*q*z+vec2(sin(t*.3),t*.25); vec2 g=floor(u*4.); float x=mod(g.x+g.y,2.); float f=texture(uField,u*.25).x; c=mix(pal(.15+f*.5),pal(.6+f*.3),x)*(.4+f*.8); }
  else if(m==1){ // plasma + kefrens-like bars
    float v=sin(q.x*6.+t)+sin((q.y*5.+t*1.3))+sin((q.x+q.y)*4.+t*.8)+sin(length(q-vec2(sin(t*.7),cos(t*.6)))*9.-t*2.); c=pal(floor((v*.12+t*.08)*24.)/24.)*.75; }
  else if(m==2){ // starfield-ish checker floor + sky gradient copper
    if(q.y<-.05){ float z=1./(-.02-q.y); sS=1.-1.05/z; vec2 u=vec2(low(p-vec2(uEye*sS,0)).x*z,z+uFlow*4.); float x=mod(floor(u.x*1.2)+floor(u.y*.6),2.); c=mix(uKeys[0],pal(.55+.02*u.y),x)*exp(-z*.06); } else { c=pal(.75-floor(q.y*18.)/18.*.45)*.6; } }
  else { // twister
    float a=sin(q.y*1.7+t)*2.2+t*1.3; float w=.55; c=pal(floor(q.y*10.+t)/30.)*.1; for(int i=0;i<4;i++){ float a1=a+float(i)*PI*.5,s1=.1-.4*cos(a1),s2=.1-.4*cos(a1+PI*.5),x1=sin(a1)*w+uEye*(s1-.7),x2=sin(a1+PI*.5)*w+uEye*(s2-.7); if(x1<x2&&q.x>x1&&q.x<x2){ float u=(q.x-x1)/(x2-x1); sS=mix(s1,s2,u); float f=texture(uField,vec2(u*.25+float(i)*.25,q.y*.3+t*.05)).x; c=pal(.15+float(i)*.21+f*.3)*(x2-x1)/w*.8*(.5+f); } } }
  // copper bars
  for(int i=0;i<7;i++){ float f=float(i); float y=.62*sin(t*1.1+f*.33)+.22*sin(t*.7+f*.5); float d=abs(q.y-y)/.055; if(d<1.&&m!=2){ float s=sqrt(1.-d*d); s=floor(s*8.)/8.; c=mix(c,pal(.1+f*.13)*s*1.5+s*s*s*.35,uA.y>.35?1.:0.); } }
  // boing ball
  if(uA.z>.3){ vec2 b=vec2(1.05*sin(t*.63),-.55+abs(sin(t*2.*1.02))*.95); const float BS=-.25; vec2 e=low(p-vec2(uEye*BS,0))-b; float R=.36,r=length(e); float s=length(q-b-vec2(.12,-.06)); if(s<R&&r>R) c*=.35; if(r<R){ float z=sqrt(R*R-r*r); sS=BS-.3*z/R; vec3 n=vec3(e,z)/R; if(uEye!=0.) n=normalize(n+vec3(uEye*.3*n.z/R,0,0)); n.xy*=rot(.35); float lo=atan(n.x,n.z)+t*2.2*sign(cos(t*.63)),la=asin(n.y); float x=mod(floor(lo*8./PI)+floor(la*8./PI+20.),2.); c=mix(vec3(1.),pal(.9)*1.1,x)*(.25+.85*sat(dot(n,normalize(vec3(-.4,.6,.7))))); } }
  // sine scroller
  q=low(p+vec2(uEye*.55,0)); float sy=q.y+.62-.12*sin(q.x*2.6+t*2.4); float sh=.125; if(abs(sy)<sh){ sS=-.55; vec2 u=vec2((q.x*.5+t*.42)/uTextW,.5-sy/sh*.5*1.); float a=texture(uText,vec2(fract(u.x),u.y)).a; float sd=texture(uText,vec2(fract(u.x-.008/uTextW),u.y-.08)).a; c*=.16; c=mix(c,vec3(0),sd); c=mix(c,mix(vec3(1.),pal(.35+q.x*.12+t*.2),.25+.75*smoothstep(-.1,.1,-sy))*1.5+.12,a); }
  // CRT mask
  c*=.78+.22*cos(P0.y*uRes.y/fine(1440.)*PI/3.); c*=mix(vec3(1),vec3(1.1,.9,1.1)+.1*cos(gl_FragCoord.x/fine(1440.)*TAU/3.+vec3(0,2,4)),.6); c*=smoothstep(2.4,1.,length(P0*vec2(.72,1.)));
  return vec4(c*1.15,sat(lum(c)*2.));
}
#include scenefoot

#include common
#include depth
in vec2 vU; in vec4 vC; in vec3 vN,vW; layout(location=0) out vec4 o; uniform vec3 uCamPos; uniform float uMode;
float el(vec2 p,vec2 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/b; }
void main(){ vec2 p=vU; vec2 f=rot(.62)*(p-vec2(.46,.4)),g=rot(-.5)*(p-vec2(.34,-.4)); float d=smin(el(f,vec2(.56,.3)),el(g,vec2(.4,.34)),.07); d+=.018*sin(atan(p.y,p.x)*22.); float bo=el(p,vec2(.05,.42)); d=min(d,bo); if(d>0.) discard;
  float k=vC.x,r=length(p),a=atan(p.y,p.x+.05); vec3 b=pal(fract(k*.55)+.3+.25*r); float fi=texture(uField,p*vec2(.23,.3)+vC.yz).x; b=mix(b,pal(fract(k*.55)+.62),smoothstep(.42,.58,fi)*step(.35,vC.y)); vec2 e=p-vec2(.56,.42); float ey=length(e); b=mix(b,uKeys[0]*.4,smoothstep(.15,.13,ey)); b=mix(b,pal(.5)*1.3,smoothstep(.09,.07,ey)); e=p-vec2(.42,-.45); ey=length(e); b=mix(b,uKeys[0]*.4,smoothstep(.13,.11,ey)); b=mix(b,pal(.62)*1.3,smoothstep(.07,.05,ey));
  float ve=smoothstep(.05,.0,abs(fract(a*4.5)-.5)*r*.8); b*=1.-.5*ve; float ri=smoothstep(-.10,-.045,d); vec3 dk=uKeys[0]*.3+.008; b=mix(b,dk,ri); vec2 q=p*13.; float dt=smoothstep(.3,.2,length(fract(q)-.5)); b+=pal(.5)*ri*dt*smoothstep(-.02,-.05,d)*.9; if(bo<0.) b=dk;
  vec3 V=normalize(uCamPos-vW),N=normalize(vN); float nv=abs(dot(N,V)); vec3 c=b*(.75+.6*abs(N.y))+film(nv,1.4+vC.z)*pow(1.-nv,2.)*.35*(1.-ri*.5)+b*uKick*.35; float D=length(uCamPos-vW); o=vec4(uMode<.5?mix(pal(.47),c,exp(-D*.03)):c*exp(-max(D-2.2,0.)*.25),1.); o=bounded(o); deep(1.,1.); }

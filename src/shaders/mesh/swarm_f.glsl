#include common
#include depth
in vec3 vP,vN,vL; in vec4 vI; layout(location=0) out vec4 o; uniform vec3 uCamPos;
vec3 env(vec3 r){ vec3 c=mix(uKeys[0]*.4,pal(.3+r.y*.25)*.5,smoothstep(-.6,.7,r.y)); c+=uKeys[2]*smoothstep(.25,.0,abs(r.y-.45+.15*sin(r.x*4.+uTime*.2)))*.9; return c; }
void main(){
  vec3 N=normalize(vN),V=normalize(uCamPos-vP),R=reflect(-V,N); vec3 L=normalize(vec3(.6,.75,-.35)),L2=normalize(vec3(-.7,.15,.5)); float d=sat(dot(N,L)),f=pow(1.-sat(dot(N,V)),4.);
  vec3 a=pal(vI.x)*(.8+.4*vI.z); float ao=smoothstep(-1.1,.7,vL.y)*.75+.25; vec3 c=a*(d*1.35+.35*sat(dot(N,L2))*uKeys[3]*2.+.1)*ao; c+=env(R)*(.12+f*.9)*ao; c+=pow(sat(dot(R,L)),50.)*uKeys[2]*1.6;
  c+=pal(vI.x+.42)*vI.y*(.7+2.4*uKick)*smoothstep(-.2,1.,vL.y); float D=length(uCamPos-vP); float fg=exp(-max(D-1.5,0.)*.22); o=vec4(mix(uKeys[0]*.2,c,fg),1.);
  o=bounded(o); deep(1.,1.);
}

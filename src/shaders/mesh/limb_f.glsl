#include common
#include depth
in vec3 vN,vW,vQ; layout(location=0) out vec4 o; uniform vec3 uCamPos,uSun;
void main(){ vec3 N=normalize(vN),V=normalize(uCamPos-vW); float b=tn(vec3(cos(vQ.x)*3.,vQ.y*9.,sin(vQ.x)*3.)); vec3 a=mix(uKeys[0],pal(.12),.6)*(.5+.8*b)+.02; vec3 c=a*(sat(dot(N,uSun)*.6+.4)*1.2*pal(.5)+.25*pal(.45)*sat(N.y*.5+.5)); c+=pal(.5)*pow(1.-sat(dot(N,V)),4.)*.35*sat(dot(-V,uSun)+.4); float e=exp(-abs(fract(vQ.y*.35-uBeat*.25)-.5)*13.); c+=pal(.62)*e*(.12+1.1*uKick); o=vec4(c,1.); o=bounded(o); deep(1.,1.); }

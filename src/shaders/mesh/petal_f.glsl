#include common
#include depth
in vec2 vU; in vec3 vN,vW; in vec4 vC; layout(location=0) out vec4 o; uniform vec3 uCamPos,uSun; uniform float uFall;
void main(){ float r=length(vU),a=atan(vU.y,vU.x)+vC.x*6.; float ph=fract(a*5./TAU)-.5; float pe=.5+.48*sqrt(sat(cos(ph*PI)))-.07*smoothstep(.12,.0,abs(ph)); if(uFall>.5){ vec2 q=vU*vec2(1.,1.7); pe=.95; r=length(q)+.25*q.x; } if(r>pe) discard; float hu=.5+.17*vC.y+.05*vC.w; vec3 c=mix(pal(hu+.1),pal(hu),smoothstep(.1,.75,r)); c=mix(c,vec3(1.)*lum(c),.12); if(uFall<.5) c=mix(c,pal(.42)*1.2,smoothstep(.2,.12,r)); vec3 V=normalize(uCamPos-vW); c*=.62+.38*abs(dot(vN,uSun))+.65*pow(sat(dot(-V,uSun)),2.); c*=.7+.35*smoothstep(-1.,1.5,vC.w*2.+vC.z-.5); c+=pal(.5)*uKick*step(.85,vC.y)*.7; o=vec4(c*1.12,1.); o=bounded(o); deep(1.,1.); }

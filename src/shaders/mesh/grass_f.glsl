#include common
#include depth
in vec4 vC; in vec3 vW,vN; in vec2 vU; layout(location=0) out vec4 o; uniform vec3 uCamPos,uSun;
void main(){ vec3 V=normalize(uCamPos-vW); float s=vU.y; vec3 g=mix(pal(.15+.07*vC.x),pal(.31+.06*vC.z+.03*vC.y),s*s*.9+.1*vC.z); float bk=pow(sat(dot(-V,uSun)),3.); float df=abs(dot(normalize(vN),uSun))*.5+.5; vec3 c=g*(.12+.95*s)*df*mix(vec3(1),pal(.5),.45)*1.15; c+=mix(g,pal(.45),.4)*bk*s*s*1.1; c+=pal(.6)*vC.w*s*(.5+2.*uKick); float D=length(uCamPos-vW); vec3 fg=mix(pal(.47),pal(.66),.4); o=vec4(mix(fg,c,exp(-D*D*.0016-D*.018)),1.); o=bounded(o); deep(1.,1.); }

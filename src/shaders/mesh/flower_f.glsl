#include common
#include depth
in vec4 vC; in vec3 vW; in vec2 vU; flat in int vK; layout(location=0) out vec4 o; uniform vec3 uCamPos,uSun;
void main(){ vec3 c; vec3 V=normalize(uCamPos-vW);
  if(vK==0) c=pal(.2)*(.2+.7*vU.y); else { float t=vC.x; float N=floor(mix(5.,14.,h11(t+uSeed))),r=length(vU),a=atan(vU.y,vU.x)+vC.y*6.; float ph=mod(a*N/TAU,1.)-.5; float sh=mix(.35,1.4,h11(t+4.)); float pe=(.42+.56*pow(sat(cos(ph*PI)),sh)); float cr=mix(.16,.34,h11(t+7.)); if(r>pe) discard; float hu=fract(h11(t+uSeed*3.)*.62)+.3+.04*(vC.y-.5); vec3 in_=pal(hu+.14),ou=pal(hu); if(h11(t+2.)>.62) ou=mix(vec3(1.),pal(.5),.4)*1.05; c=mix(in_,ou,smoothstep(cr,.8,r)); c*=.72+.36*cos(ph*PI)+.1*sin(ph*40.)*smoothstep(.2,.7,r); c*=.75+.4*r; vec2 q=vU*28.; if(r<cr) c=mix(pal(.43)*1.15,pal(.62)*.7,smoothstep(.0,1.,r/cr))*(.7+.5*sin(q.x)*sin(q.y)); c*=(.75+.5*sat(dot(-V,uSun)))*1.15; c+=ou*.25*uKick*step(.6,vC.z); }
  float D=length(uCamPos-vW); vec3 fg=mix(pal(.47),pal(.66),.4); o=vec4(mix(fg,c,exp(-D*D*.0012-D*.014)),1.); o=bounded(o); deep(1.,1.); }

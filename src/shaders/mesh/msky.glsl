#include frag
#include depth
#include hill
// The good weather behind the garden: sun, cumulus, far hills, and when we are lucky a rainbow.
uniform float uBow,uNight;
vec3 skyc(vec3 rd){ float h=max(rd.y,0.); vec3 c=mix(pal(.47)*1.05,uKeys[1]*.95+pal(.3)*.22,smoothstep(0.,.62,h)); c=mix(c,pal(.66)*1.1,.5*exp(-h*7.)); float s=max(dot(rd,uSun),0.); c+=pal(.5)*(smoothstep(.9975,.9985,s)*6.+pow(s,50.)*.7+pow(s,6.)*.3); return c; }
void main(){
  vec2 p=(gl_FragCoord.xy*2.-uRes)/uRes.y; p.x-=uEye; vec3 rd=uCam*normalize(vec3(p,uFov)); vec3 c=skyc(rd); float h=rd.y;
  float s=1.; if(h>0.){ vec2 u=rd.xz/(h+.14)*.75+uTime*.012; float n=fbm(vec3(u*1.1,uSeed*8.)),m=fbm3(vec3(u*1.1+uSun.xz*.28,uSeed*8.)); float cl=smoothstep(.47,.68,n)*smoothstep(.0,.14,h); c=mix(c,mix(mix(uKeys[1],pal(.72),.5)*.8,pal(.5)*1.35,sat(.62+(n-m)*3.2)),cl*.88);
    float a=acos(clamp(dot(rd,normalize(vec3(-uSun.x,-.12,-uSun.z)+vec3(uCam[2].x,0,uCam[2].z)*1.6)),-1.,1.)); float b=(a-.62)/.075; if(b>0.&&b<1.){ vec3 r=sat3(vec3(1.5)-abs(vec3(4.*b-3.,4.*b-2.,4.*b-1.))*1.15); c+=r*sin(b*PI)*.42*uBow*smoothstep(.0,.12,h); } c+=uBow*.05*step(a,.62)*pal(.5); }
  float az=atan(rd.x,rd.z)+4.,e=h/length(rd.xz); for(int k=0;k<3;k++){ float f=float(k); float y=(fbm3(vec3(az*(1.6+f*1.1),f*5.,uSeed*20.))-.28)*(.26-.07*f)-.015*f; if(e<y){ vec3 g=mix(pal(.2),pal(.3),tn(vec3(az*30.,e*60.,f)))*(.55+.2*f); c=mix(skyc(vec3(rd.x,.02,rd.z)),g,.32+.2*f); } }
  if(h<0.){ float t=(uCamPos.y-hill(uCamPos.xz))/-h; s=1.-uD/(t*dot(rd,uCam[2])); vec2 q=uCamPos.xz+rd.xz*t; vec3 g=mix(pal(.15),pal(.31),tn(vec3(q*9.,1.))*tn(vec3(q*2.,2.)))*(.22+.35*tn(vec3(q*23.,3.))); c=mix(mix(pal(.47),pal(.66),.4),g,exp(-t*.05)); } // earth between the blades
  outColor=vec4(c,0.); deepAt(s,1.,1.); }

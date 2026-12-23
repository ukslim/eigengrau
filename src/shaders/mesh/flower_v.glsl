#include common
#include hill
out vec4 vC; out vec3 vW; out vec2 vU; flat out int vK; uniform float uCount;
void main(){
  float i=float(gl_InstanceID); vec4 h=vec4(h33(vec3(i,5.,2.)),h11(i+.25)); float f=i/uCount; float S=f<.3?6.5:f<.62?17.:46.; float k; vec2 b=scatter(h.xy,S,k); float sp=tn(vec3(b*.21,uSeed*30.)),de=tn(vec3(b*.5,uSeed*11.)); k*=smoothstep(.2,.7,length(b-uCamPos.xz))*smoothstep(.36,.5,de+.12*h.z); float H=(.17+.27*h.z)*k; vec3 wi=breeze(b); vec3 bd=wi*.75*H+(h33(vec3(i))-.5)*.12*H; vec3 r0=vec3(b.x,hill(b),b.y),hd=r0+vec3(bd.x,H,bd.z);
  int v=gl_VertexID; vec3 V=normalize(uCamPos-hd); vec3 p; vK=0; vC=vec4(floor(sp*7.+h.w*1.6),h.w,h.z,sp);
  if(v<6){ float s=v==0||v==1||v==3?0.:1.; float sd=v==0||v==2||v==4?-1.:1.; if(v==3) sd=1.; if(v==4) sd=-1.; if(v==5) sd=1.; p=mix(r0,hd,s)+cross(vec3(0,1,0),V)*sd*.0035*(S>16.?2.:1.)*step(1e-3,k); vU=vec2(sd,s); }
  else { vK=1; int w=v-6; vec2 q=vec2(w==1||w==4||w==3?1.:-1.,w==2||w==4||w==5?1.:-1.); if(w==3) q=vec2(1,-1); if(w==5) q=vec2(-1,1); float R=(.032+.034*h.w)*k*(1.+.35*uKick*step(.6,h.x))*(S>20.?1.6:1.); vec3 n=normalize(vec3(0,.75,0)+V*.62+uSun*.35+wi*.35+(h33(vec3(i+9.))-.5)*.5); vec3 u=normalize(cross(n,vec3(.31,.2,.93))),t=cross(n,u); p=hd+(u*q.x+t*q.y)*R; vU=q; }
  vW=p; gl_Position=proj(p); }

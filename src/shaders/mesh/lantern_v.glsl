#include common
#include hill
uniform float uMir,uCount; out vec2 vU; out vec4 vC; out float vD;
void main(){ float i=float(gl_InstanceID); vec4 h=vec4(h33(vec3(i,3.,uSeed*50.)),h11(i+.5)); float z=mix(1.4,22.,pow(h.z,.62)),sp=.035+.03*h.w; float y=fract(h.y+uTime*sp*.32); float Y=y*y*5.2+y*1.6-.05; vec3 p=vec3((h.x-.5)*(3.4+z*1.7)+.22*sin(uTime*.4+i)+y*.5,Y,z); p.xz+=.3*(tn4(vec3(h.xy*7.,uTime*.12+i)).xy-.5); 
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float ro=.14*sin(uTime*.8+i*3.); q=rot(ro)*q; float R=(.10+.06*h.w)*smoothstep(0.,.03,y)*smoothstep(1.,.9,y); if(uMir>.5){ p.y=-p.y; q.y*=-1.; p.x+=(tn(vec3(p.z*4.,uTime*1.2+i,gl_VertexID))-.5)*.05; } vec3 P=p+(uCam[0]*q.x*.8+vec3(0,1,0)*q.y)*R; vU=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vD=length(P-uCamPos); vC=vec4(h.w,h.x,.7+.3*sin(uTime*(7.+5.*h.x)+i*9.)*.5,step(.9,h.z+.0*i)); gl_Position=proj(P); }

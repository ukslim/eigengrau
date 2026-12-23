#include common
#include hill
#include track
uniform float uS0; uniform int uPart; out vec3 vW,vN; out vec4 vU;
void main(){ vec3 c,T,X,Y; float sd=float(gl_VertexID&1)*2.-1.;
  if(uPart==0){ float s=uS0-1.5+float(gl_VertexID/2)*.13; frame(s,c,T,X,Y); vW=c+X*sd*.62; vN=Y; vU=vec4(sd,s,0,0); }
  else if(uPart==1){ float s=(floor(uS0/3.5)+float(gl_InstanceID))*3.5; frame(s,c,T,X,Y); float a=float(gl_VertexID/2)/64.*TAU; float id=floor(s/3.5+.5); float N=floor(3.+h11(id)*4.); float rr=1.25; float sh=h11(id+7.); if(sh<.4) rr*=cos(PI/N)/cos(mod(a+uTime*.3,TAU/N)-PI/N); else if(sh<.6) rr*=1.+.16*cos(a*5.+uTime); vec3 r=X*cos(a)+Y*sin(a); vec3 P=c+Y*.45+r*rr; vec3 V=normalize(uCamPos-P); vec3 S=normalize(cross(cross(r,T),V)); vW=P+S*sd*.05*(1.+1.2*uKick); vN=S; vU=vec4(sd,s,a,1.); }
  else { float i=float(gl_InstanceID); vec3 h=h33(vec3(i,4.,uSeed*9.)); float L=42.; float s=h.x*L; s+=L*floor((uS0+L*.45-s)/L+.5); frame(s,c,T,X,Y); float a=h.y*TAU,R=1.+4.5*h.z*h.z; vec3 P=c+(X*cos(a)+Y*sin(a))*R; vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; q=rot(uTime*(h.y-.5)*3.)*q; float z=(.05+.09*h.y)*(1.+.7*uKick*step(.5,h.z)); vW=P+(uCam[0]*q.x+uCam[1]*q.y)*z; vN=vec3(0); vU=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.,h.y,2.); }
  gl_Position=proj(vW); }

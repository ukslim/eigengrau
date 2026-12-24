#include common
// Great-circle arcs on S3, rotated in 4D, stereographically projected, drawn as camera-facing tubes.
layout(location=0) in vec4 iA; layout(location=1) in vec4 iB; layout(location=2) in vec2 iC; // iC=(arc length, hue)
uniform mat4 uR4; uniform mat3 uCam; uniform vec3 uCamPos; uniform float uFov,uSegs,uWidth,uPole;
out vec3 vP,vT,vS; out vec2 vU; out float vH;
vec3 pt(float a,out float w){ vec4 q=uR4*(iA*cos(a)+iB*sin(a)); w=1./max(uPole-q.w,.02); return q.xyz*w; }
void main(){
  int s=gl_VertexID/2; float side=float(gl_VertexID&1)*2.-1.; float a=float(s)/uSegs*iC.x; float w,w2; vec3 p=pt(a,w), p2=pt(a+.01,w2); vec3 T=normalize(p2-p), V=normalize(uCamPos-p), S=normalize(cross(T,V));
  float wd=uWidth*min(w,3.5); wd*=1.+.6*uKick*exp(-abs(fract(a/TAU*2.+iC.y-uBeat*.25)-.5)*10.);
  wd*=smoothstep(.12,.9,length(uCamPos-p)); vec3 P=p+S*side*wd; vP=P; vT=T; vS=S; vU=vec2(a/max(iC.x,1e-3),side); vH=iC.y; vec3 q=(P-uCamPos)*uCam; float n=.03,f=60.;
  gl_Position=vec4(q.x*uFov*uRes.y/uRes.x+uEye*uRes.y/uRes.x*q.z,q.y*uFov,(f+n)/(f-n)*q.z-2.*f*n/(f-n),q.z);
}

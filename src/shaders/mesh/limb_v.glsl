#include common
#include hill
layout(location=0) in vec4 iA; layout(location=1) in vec4 iB; layout(location=2) in vec2 iC; // base+radius, tip+radius, (birth, level)
uniform float uGrow; out vec3 vN,vW; out vec3 vQ;
vec3 sway(vec3 p){ float k=p.y*p.y*.045; return p+vec3(sin(uTime*.9+p.y*1.3)+.5*sin(uTime*2.1+p.x*3.),0,.7*cos(uTime*.8+p.z*2.))*k*(.6+uBass); }
void main(){ float g=smoothstep(iC.x,iC.x+.09,uGrow); int s=gl_VertexID/2; float y=float(gl_VertexID&1); float a=float(s)/7.*TAU; vec3 A=iA.xyz,B=mix(A,iB.xyz,g); vec3 T=normalize(iB.xyz-A),X=normalize(cross(T,vec3(.31,.1,.9))),Z=cross(T,X); vec3 n=X*cos(a)+Z*sin(a); float ma=smoothstep(iC.x,1.05,uGrow+.05); float r=mix(iA.w,iB.w,y)*g*mix(.35,1.,ma); vec3 p=mix(A,B,y)+n*r; vN=n; p=sway(p); vQ=vec3(a,length(A)+y*length(B-A),iC.y); vW=p; gl_Position=proj(p+vec3(uCtr.x,0,uCtr.y)*0.); }

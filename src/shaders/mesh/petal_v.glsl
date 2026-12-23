#include common
#include hill
layout(location=0) in vec4 iA; layout(location=1) in vec4 iB; uniform float uGrow,uFall; out vec2 vU; out vec3 vN,vW; out vec4 vC;
void main(){ float i=float(gl_InstanceID); vec3 h=iB.xyz; float g=smoothstep(iA.w,iA.w+.10,uGrow); vec3 p=iA.xyz; float k=p.y*p.y*.045; p+=vec3(sin(uTime*.9+p.y*1.3)+.5*sin(uTime*2.1+p.x*3.),0,.7*cos(uTime*.8+p.z*2.))*k*(.6+uBass); float sp=0.;
  if(uFall>.5){ float T=(p.y+.6)/(.34+.2*h.x),u=mod(uTime+h.y*40.,T+3.); float fy=min(u*(.34+.2*h.x),p.y-hill(p.xz)-.01); p+=vec3(.55*u*.35+.28*sin(u*1.7+h.z*9.),-fy,.25*sin(u*1.3+h.x*9.)); p.y=max(p.y,hill(p.xz)+.012); sp=u*2.4; g*=smoothstep(.1,.5,u); }
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 V=normalize(uCamPos-p); vec3 n=normalize(V*.8+(h-.5)*1.7+vec3(0,.2,0)); n.xz*=rot(sp); n.xy*=rot(sp*.7); vec3 u=normalize(cross(n,vec3(.3,.9,.2))),t=cross(n,u); float R=(.042+.026*h.z)*g*(1.+.4*uKick*step(.7,h.y))*(uFall>.5?.55:1.); vec3 P=p+(u*q.x+t*q.y)*R; vU=q; vN=n; vW=P; vC=vec4(h,iB.w); gl_Position=proj(P); }

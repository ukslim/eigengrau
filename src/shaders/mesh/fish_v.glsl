#include common
#include hill
uniform float uCount,uMode; out vec2 vU; out vec4 vC; out vec3 vN,vW;
vec3 path(float i,float t){ vec4 h=vec4(h33(vec3(i,17.,3.)),h11(i+.35)); 
  if(uMode<.5){ float a=h.x*TAU+t*(.55+.12*h.y),y=(h.z*2.-1.); float R=(.55+.95*h.y)*sqrt(1.-.72*y*y)*(1.+.22*sin(t*.5+y*2.)); vec3 q=vec3(R*cos(a),y*(1.05+.15*sin(t*.37)),R*sin(a)); q+=.22*(tn4(q*1.6+vec3(0,t*.35,0)).xyz-.5); return q; }                             // bait ball
  float s=h.x*9.+t*(.5+.05*h.y); vec3 c=vec3(1.5*sin(s*.7),.55*sin(s*1.1+1.),1.5*cos(s*.7+.4*sin(s*.3))); vec3 g=vec3(h.y-.5,h.z-.5,h.w-.5); return c+g*(.55+.3*sin(t*.4+s))*1.7; }                                       // river of fish
void main(){ float i=float(gl_InstanceID),t=uTime; vec3 h=h33(vec3(i,21.,4.)); vec3 p=path(i,t),d=path(i,t+.05)-p; vec3 F=normalize(d+1e-5),X=normalize(cross(F,vec3(0,1,0)+.3*(h-.5))),Y=cross(X,F); float u=float(gl_VertexID/2)/8.,sd=float(gl_VertexID&1)*2.-1.; float x=.5-u; float am=.10*(.25+u*u*1.6); float ph=u*4.6-t*(9.+5.*h.x)+i*3.; float s=(.105+.11*h.y*h.y)*(1.+.2*uKick*step(.6,h.z)); vec3 P=p+(F*x*1.35+X*am*sin(ph)*1.3+Y*sd*.36)*s; vN=normalize(X*1.-F*am*4.6*cos(ph)); vU=vec2(u,sd); vC=vec4(h,i); vW=P; gl_Position=proj(P); }

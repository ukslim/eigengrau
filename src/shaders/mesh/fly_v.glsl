#include common
#include hill
out vec2 vU; out vec4 vC; out vec3 vN,vW; uniform float uCount,uMode;
vec3 path(float i,float t){ vec4 h=vec4(h33(vec3(i,7.,3.)),h11(i+.75)); 
  if(uMode<.5){ float k; vec2 b=scatter(h.xy,h.w<.5?6.:16.,k); vec3 p=vec3(b.x,0,b.y)+vec3(sin(t*.7+h.x*20.)+.5*sin(t*1.7+h.y*9.),0,cos(t*.6+h.y*20.)+.5*cos(t*1.9+h.x*9.))*.42; p.y=hill(p.xz)+.35+.3*h.z+.14*sin(t*2.1+h.z*30.)+.05*sin(t*7.+i); return p; }
  if(uMode<1.5){ float y=fract(h.x+t*.022*(.5+h.y))*2.-1.; float a=h.z*TAU+t*(.28+.3*h.w)+y*3.; float r=.42+.75*h.y+.3*sin(y*4.+t*.4); return vec3(r*cos(a),y*1.8,r*sin(a))+.14*(tn4(vec3(h.xy*9.,t*.7+i)).xyz-.5); }                 // column
  if(uMode<2.5){ float a=h.x*TAU,z=(h.y-.5)*.5,s=sqrt(h.z); s=mix(.72,1.,s); vec3 q=vec3(.062*16.*pow(sin(a),3.),.062*(13.*cos(a)-5.*cos(2.*a)-2.*cos(3.*a)-cos(4.*a))+.04,z)*s*(1.+.12*uKick); q+=.11*(tn4(vec3(h.xy*9.,t*.8+i)).xyz-.5); q.xz*=rot(.5*sin(t*.35)); return q; }                                                                             // a heart
  float a=h.x*TAU+t*(.2+.12*h.y); float q=.28+.2*h.z; float b=a*3.+t*.4+h.w*TAU; return vec3((1.+q*cos(b))*cos(a),q*sin(b)+.2*sin(a*2.+t*.3),(1.+q*cos(b))*sin(a)); }                                                                                    // garland
void main(){
  float i=float(gl_InstanceID); float t=uTime*(uMode<.5?1.:.9); vec3 h=h33(vec3(i,11.,4.)); vec3 p=path(i,t),d=path(i,t+.04)-p; vec3 F=normalize(d+1e-5); if(length(d)>1.) F=vec3(0,0,1); vec3 X=normalize(cross(F,vec3(0,1,0)+.35*(h-.5))),Y=cross(X,F); if(uMode>1.5&&uMode<2.5){ vec3 V=normalize(uCamPos-p); Y=normalize(V+.7*(h-.5)); F=normalize(cross(Y,normalize(vec3(h.y-.5,h.z-.5,.3)))); X=cross(F,Y); }
  int v=gl_VertexID%6; float sd=gl_VertexID<6?1.:-1.; vec2 q=vec2(v==1||v==3||v==4?1.:0.,v==2||v==4||v==5?1.:-1.); if(v==3) q.y=-1.; if(v==5) q.x=0.; float gl=smoothstep(.2,.8,sin(uTime*.9+i*2.)); float fl=sin(uTime*(11.+5.*h.x)+i*7.)*mix(1.05,.25,gl)+.35; float s=(uMode<.5?.045:+.068)*(.65+.7*h.y)*(1.+.25*uKick);
  vec3 w=X*sd*cos(fl)+Y*sin(fl); vec3 P=p+(w*q.x*1.05+F*q.y)*s; vN=normalize(cross(w,F)); vU=q; vC=vec4(h,i); vW=P; gl_Position=proj(P); }

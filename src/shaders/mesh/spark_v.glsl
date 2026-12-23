#include common
#include hill
#include burst
uniform float uMir,uPerB; out vec3 vC; out float vS;
vec3 dir(float j,Burst b,out float v,out float hs){ vec3 h=h33(vec3(j,b.h.xy*99.)); float y=h.x*2.-1.,a=h.y*TAU,q=sqrt(1.-y*y); vec3 d=vec3(q*cos(a),y,q*sin(a)); float ty=b.h.w; v=1.; hs=0.;
  if(ty<.26){ v=.92+.14*h.z; }                                                                                         // peony
  else if(ty<.42){ float in_=step(.55,h.z); v=mix(1.,.5,in_); hs=in_*.3; }                                                   // double shell
  else if(ty<.56){ d=vec3(cos(a),0,sin(a)); vec3 r=vec3(0,.05*(h.z-.5),0); d+=r; d.yz*=rot(b.h.x*2.+.4); d.xy*=rot(b.h.z*3.); if(h.z>.62){ d=normalize(h-.5)*.35; hs=.3; } } // ring with a pistil
  else if(ty<.7){ float t=a; d=vec3(.0625*16.*pow(sin(t),3.),.0625*(13.*cos(t)-5.*cos(2.*t)-2.*cos(3.*t)-cos(4.*t)),0.)+(h-.5)*.05; d.xz*=rot((b.h.x-.5)*.9); v=1.05; } // heart
  else if(ty<.84){ v=.55+.75*h.z; }                                                                                          // willow
  else { float n=floor(h.y*7.); float t=n/7.*TAU+h.x*2.6; d=vec3(cos(t),sin(t),.25*(h.z-.5))*(.15+h.x); hs=h.x*.35; v=1.15; }                                     // pinwheel
  return d; }
vec3 pos(Burst b,vec3 d,float v,float a,bool w){ float k=w?1.1:2.1; vec3 p=b.o+d*v*(w?1.5:2.5)*(1.-exp(-k*a))/k*(.75+.5*b.h.x)*1.2; p.y-=(w?.34:.16)*a*a; return p; }
void main(){
  float i=float(gl_InstanceID),k=floor(i/uPerB),j=mod(i,uPerB); Burst b=burst(k); int s=gl_VertexID/2; float sd=float(gl_VertexID&1)*2.-1.,u=float(s)/9.; float v,hs; vec3 d=dir(j,b,v,hs); bool wi=b.h.w>=.7&&b.h.w<.84; vec3 h=h33(vec3(j,k,8.)); float L=wi?3.1:1.7+.7*h.x; vec3 p,q; float br=0.,wd=.0052; vC=vec3(0);
  if(b.age<0.){ if(j>26.){ gl_Position=vec4(9.); return; } float r=1.+b.age/.75; float f=r-u*.13-j*.004; f=max(f,0.); vec3 g=vec3(b.o.x*.9,0.,b.o.z); float e=1.-(1.-f)*(1.-f); p=mix(g,b.o,e); f=max(f-.02,0.); e=1.-(1.-f)*(1.-f); q=mix(g,b.o,e)-vec3(0,.001,0); p.x+=.012*sin(f*40.+j)*u; br=(1.-u)*.5*smoothstep(1.,.8,r); vC=pal(.45)*br*2.; wd=.004; }
  else { float a=b.age; if(a>L){ gl_Position=vec4(9.); return; } float tl=(wi?.75:.3)*min(1.,a*3.); float e=max(a-u*tl,0.); p=pos(b,d,v,e,wi); q=pos(b,d,v,e+.02,wi); br=pow(1.-a/L,1.4)*(1.-u*.92); float cr=step(.55,b.h.z)*smoothstep(.45,.8,a/L); br*=mix(1.,3.2*step(.72,h11(j+floor(uTime*24.))),cr); vec3 c=pal(b.hue+hs+.22*step(.5,b.h.x)*smoothstep(.25,.6,a/L)); if(wi) c=mix(pal(.45),vec3(1.,.62,.2),.6); vC=c*c*br*2.6+c*br*.7+pal(.5)*exp(-a*9.)*1.2*(1.-u); }
  if(uMir>.5){ p.y=-p.y; q.y=-q.y; float z=length(p-uCamPos); p.x+=(tn(vec3(p.y*9.+uTime*1.4,p.z*3.,uTime*.7))-.5)*.11; vC*=.42; if(p.y>-.002) vC*=0.; wd*=1.6; }
  vec3 T=normalize(q-p+1e-6),V=normalize(uCamPos-p),S=normalize(cross(T,V)); float D=length(uCamPos-p); p+=S*sd*wd*(.5+.22*D)*(1.-.6*u); vS=sd; gl_Position=proj(p); }

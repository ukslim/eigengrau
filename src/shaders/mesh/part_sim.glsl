#include common
in vec2 vUv;
layout(location=0) out vec4 oPos;   // xyz, age
layout(location=1) out vec4 oVel;   // xyz, speed (smoothed, for colour)
uniform sampler2D uPosT, uVelT, uTextPts;
uniform int uMode; uniform float uInit, uTick, uJolt; uniform vec4 uQ;  // mode + its parameters
const int LORENZ=0,AIZAWA=1,THOMAS=2,HALV=3,DADRAS=4,CHENLEE=5,ORBITAL=6,CHLADNI=7,KNOT=8,SUPER=9,KLEIN=10,DNA=11,GALAXY=12,FLOW=13,TEXT=14,SHELLS=15,HEART=16,FLOWER=17; uniform vec4 uAttr;
vec4 R(vec2 c,float k){ uint a=pcg(uint(c.x)+uint(c.y)*4096u+pcg(uint(k)*7919u)); uint b=pcg(a),d=pcg(b); return vec4(float(a),float(b),float(d),float(pcg(d)))/4294967295.; }
vec3 gauss(vec4 r){ float m=sqrt(max(-2.*log(r.x+1e-7),0.)),n=sqrt(max(-2.*log(r.z+1e-7),0.)); return vec3(m*cos(TAU*r.y),m*sin(TAU*r.y),n*cos(TAU*r.w)); }
// each attractor: p in display space (~unit), returns velocity in display space
vec3 attr(int m,vec3 p,out float dt){
  vec3 q; vec4 k=1.+(uQ-.5)*.09;
  if(m==LORENZ){ q=p*24.+vec3(0,0,25); q=q.xyz; dt=.0042; return vec3(10.*k.x*(q.y-q.x),q.x*(28.*k.y-q.z)-q.y,q.x*q.y-2.6667*k.z*q.z)/24.; }
  if(m==AIZAWA){ q=p*1.35+vec3(0,0,.65); dt=.012; return vec3((q.z-.7*k.x)*q.x-3.5*q.y,3.5*q.x+(q.z-.7*k.x)*q.y,.6+.95*k.y*q.z-q.z*q.z*q.z/3.-dot(q.xy,q.xy)*(1.+.25*k.z*q.z)+.1*q.z*q.x*q.x*q.x)/1.35; }
  if(m==THOMAS){ q=p*4.2; dt=.06; return vec3(sin(q.y)-.19*k.x*q.x,sin(q.z)-.19*k.x*q.y,sin(q.x)-.19*k.x*q.z)/4.2; }
  if(m==HALV){ q=p*8.5-vec3(3.); float a=1.55*k.x; dt=.0055; return vec3(-a*q.x-4.*q.y-4.*q.z-q.y*q.y,-a*q.y-4.*q.z-4.*q.x-q.z*q.z,-a*q.z-4.*q.x-4.*q.y-q.x*q.x)/8.5; }
  if(m==DADRAS){ q=p*9.; dt=.007; return vec3(q.y-3.*k.x*q.x+2.7*q.y*q.z,1.7*q.y-q.x*q.z+q.z,2.*k.y*q.x*q.y-9.*q.z)/9.; }
  q=p*19.; dt=.0036; return vec3(5.*q.x-q.y*q.z,-10.*k.x*q.y+q.x*q.z,-.38*k.y*q.z+q.x*q.y/3.)/19.;
}
// hydrogen |psi|^2 for a handful of (n,l,m), r scaled per orbital. Particles walk it by Metropolis-Hastings.
float psi2(vec3 p,float k){
  float r=length(p)+1e-5; vec3 u=p/r; float z=u.y,A=1.,f; int o=int(k*7.99);
  if(o==0){ r*=22.; f=r*r*exp(-r/3.)*(3.*z*z-1.); }                               // 3d z2
  else if(o==1){ r*=22.; f=r*r*exp(-r/3.)*(u.x*u.x-u.z*u.z)*1.6; }                 // 3d x2-y2
  else if(o==2){ r*=34.; f=r*r*r*exp(-r/4.)*z*(5.*z*z-3.)*.25; }                   // 4f z3
  else if(o==3){ r*=34.; f=r*r*r*exp(-r/4.)*u.x*(u.x*u.x-3.*u.z*u.z)*.35; }        // 4f x(x2-3z2)
  else if(o==4){ r*=34.; f=r*r*(12.-r)*exp(-r/4.)*(3.*z*z-1.)*.2; }                // 4d z2
  else if(o==5){ r*=48.; f=r*r*r*(20.-r)*exp(-r/5.)*z*(u.x*u.x-u.z*u.z)*.05; }      // 5f
  else if(o==6){ r*=48.; f=r*r*r*r*exp(-r/5.)*(35.*z*z*z*z-30.*z*z+3.)*.004; }     // 5g
  else { r*=34.; f=r*r*r*exp(-r/4.)*z*(u.x*u.x-u.z*u.z)*.9; }                      // 4f z(x2-y2)
  return f*f;
}
vec3 target(int m,vec4 r,float t){
  if(m==KNOT){ float P=2.+floor(uQ.x*3.),Q=P+1.+2.*floor(uQ.y*2.); float a=r.x*TAU*1.; float ph=a*P; float rr=.68+.27*cos(Q*a); vec3 c=vec3(rr*cos(ph),.32*sin(Q*a),rr*sin(ph)); 
    float a2=a+.01; float r2=.68+.27*cos(Q*a2); vec3 d=normalize(vec3(r2*cos(a2*P),.32*sin(Q*a2),r2*sin(a2*P))-c), n=normalize(cross(d,vec3(0,1,.01))),b=cross(d,n); float th=r.y*TAU+t*.5; return c+(n*cos(th)+b*sin(th))*(.11+.03*sin(a*40.+t*3.))*mix(1.,sqrt(r.z),step(.8,r.w)); }
  if(m==SUPER){ float th=(r.x-.5)*TAU,ph=asin(r.y*2.-1.); float m1=floor(3.+uQ.x*9.),m2=floor(2.+uQ.y*7.); float w=.5+.5*sin(t*.4); float n1=mix(.22,.6,uQ.z*.6+.4*w); 
    float a=pow(pow(abs(cos(m1*th*.25)),1.7)+pow(abs(sin(m1*th*.25)),1.7),-1./(n1*2.)),b=pow(pow(abs(cos(m2*ph*.25)),1.7)+pow(abs(sin(m2*ph*.25)),1.7),-1./(n1*2.)); a=min(a,2.);b=min(b,2.); return vec3(a*cos(th)*b*cos(ph),b*sin(ph),a*sin(th)*b*cos(ph))*.95; }
  if(m==KLEIN){ float u=r.x*TAU,v=r.y*TAU+t*.2; // figure-8 immersion, spun
    float R0=.62,s=.36; float cu=cos(u*.5),su=sin(u*.5); float x=(R0+s*(cu*sin(v)-su*sin(2.*v))); return vec3(x*cos(u),s*1.25*(su*sin(v)+cu*sin(2.*v)),x*sin(u)); }
  if(m==DNA){ float y=(r.x-.5)*3.; float a=y*4.2+t*.7; float s=step(.5,r.y)*PI*.78; if(r.z<.36){ float k=floor(y*9.+.5)/9.; float b=k*4.2+t*.7; vec2 A=vec2(cos(b),sin(b)),B=vec2(cos(b+PI*.78),sin(b+PI*.78)); vec2 h=mix(A,B,r.w)*.42; return vec3(h.x,k+(r.y-.5)*.02,h.y); } float th=r.w*TAU; return vec3(cos(a+s)*.42,y,sin(a+s)*.42)+.045*vec3(cos(th),sin(th)*.6,sin(th*1.7)); }
  if(m==GALAXY){ float R0=pow(r.x,.65)*1.45+.02; float arm=floor(r.y*(2.+floor(uQ.x*3.)))/(2.+floor(uQ.x*3.))*TAU; vec3 g=gauss(R(r.zw*4096.,3.)); float a=arm+log(R0+.08)*mix(2.,3.6,uQ.y)-t*.28/(R0+.25)+g.x*(.16+.2*step(.55,r.z))/(R0+.3); R0*=1.+g.z*.07; return vec3(R0*cos(a),g.y*.035*(1.+1.8*exp(-R0*4.)),R0*sin(a))+g*.02; }
  if(m==SHELLS){ float n=floor(r.x*7.); float R0=.28+n*.16; float y=r.y*2.-1.; float a=r.z*TAU; float q=sqrt(1.-y*y); vec3 d=vec3(q*cos(a),y,q*sin(a)); float w=sin(6.*a+t+n)*sin(5.*acos(y)+n*2.)*.5; d.xz*=rot(t*.15*(mod(n,2.)*2.-1.)); return d*(R0+w*.12*(uBass+.4)); }
  if(m==HEART){ float a=r.x*TAU,b=(r.y-.5)*PI,s=mix(1.,pow(r.z,.33),step(.72,r.w)); float be=1.+.14*uKick; vec3 q=vec3(16.*pow(sin(a),3.),13.*cos(a)-5.*cos(2.*a)-2.*cos(3.*a)-cos(4.*a)+2.,0.)*.055*cos(b); q.z=sin(b)*.42; q*=s*be; q.xz*=rot(.5*sin(t*.4)); return q; }
  if(m==FLOWER){ float N=floor(5.+uQ.x*4.),la=floor(r.y*4.); float a=r.x*TAU,op=.5+.35*sin(t*.35)+la*.16; float pe=pow(abs(cos(a*N*.5+la*1.1)),.55); float rr=r.z*(.42+.62*pe)*(1.15-.2*la); float el=(1.-op*.75)*rr*.8+.24*rr*rr*(1.+sin(a*N*2.)*.12); if(r.w<.07){ float y=r.x*1.3; return vec3(.05*sin(y*4.+t),-y*1.05-.02,.05*cos(y*3.))+.012*(R(r.zw*4096.,5.).xyz-.5); } vec3 q=vec3(rr*cos(a),el-.12+la*.03,rr*sin(a)); q.xz*=rot(t*.12+la*.3); return (q-vec3(0,.12,0))*.78; }
  if(m==TEXT){ vec4 k=texelFetch(uTextPts,ivec2(r.xy*vec2(textureSize(uTextPts,0))),0); return vec3(k.xy,(r.z-.5)*.09); }
  return vec3(0);
}
void main(){
  vec2 c=gl_FragCoord.xy; vec4 r=R(floor(c),uTick+1.), id=R(floor(c),0.);
  vec4 P=texelFetch(uPosT,ivec2(c),0),V=texelFetch(uVelT,ivec2(c),0);
  if(uInit>.5){ oPos=vec4(gauss(id)*.42,id.x*8.); oVel=vec4(0); return; }
  vec3 p=P.xyz,v=V.xyz,o=p; float dt;
  if(uMode<=CHENLEE){
    vec3 k1=attr(uMode,p,dt); dt*=1.+uKick*.8; vec3 k2=attr(uMode,p+k1*dt*.5,dt); dt*=1.+uKick*.8; p+=k2*dt; P.w-=1./60.;
    float s=length(p); if(!finite(vec4(p,s))||s>3.2||P.w<0.||s<1e-4){ vec4 q=texelFetch(uPosT,ivec2(r.xy*vec2(textureSize(uPosT,0))),0); p=(dot(q.xyz,q.xyz)<5.&&dot(q.xyz,q.xyz)>1e-6?q.xyz:gauss(r)*.3)+gauss(r.wzyx)*.012; P.w=4.+id.y*9.; o=p; }
    v=mix(v,(p-o)*60.,.3);
  } else if(uMode==ORBITAL){
    for(int i=0;i<3;i++){ vec4 q=R(floor(c),uTick*3.+float(i)+7.); float w=length(p); vec3 np=p+gauss(q)*mix(.05,.16,step(.7,q.w)); if(w>1.8) np*=.9; float a=psi2(np,uQ.x)/(psi2(p,uQ.x)+1e-12); if(q.x*.999<a) p=np; }
    p=mix(o,p,.55); p.xz*=rot(.004); v=mix(v,(p-o)*4.,.1);
  } else if(uMode==CHLADNI){ // grains hop until they find a node of a vibrating cube
    vec3 n=floor(vec3(1.,2.,3.)+uQ.xyz*3.99); vec3 q=clamp(p,-.95,.95)*PI*.5+PI*.5; 
    float f=cos(n.x*q.x)*cos(n.y*q.y)*cos(n.z*q.z)+cos(n.y*q.x)*cos(n.z*q.y)*cos(n.x*q.z)+cos(n.z*q.x)*cos(n.x*q.y)*cos(n.y*q.z);
    f*=uQ.w>.5?1.:-1.; p+=gauss(r)*(.0025+min(abs(f),1.2)*.034*(1.+uKick*1.5)); p=clamp(p,-1.,1.); p=mix(p,sign(p)*.9*id.xyz,step(1.,max(abs(p.x),max(abs(p.y),abs(p.z))))); v=mix(v,(p-o)*20.,.06);
  } else if(uMode==FLOW){
    vec3 w=curl(p*1.7+vec3(0,0,uTime*.12)+uSeed*9.)+.4*curl(p*4.1-uTime*.1); v=mix(v,w*.42-p*.16*dot(p,p),.1); p+=v/60.*(1.+uKick*2.); P.w-=1./60.; if(P.w<0.||length(p)>2.4){ p=normalize(gauss(r))*(.25+.1*r.x)*(1.+uBass); P.w=3.+7.*id.y; v*=0.; }
  } else {
    vec3 g=target(uMode,id,uTime); vec3 a=(g-p)*mix(9.,34.,id.w); v+=a/60.; v*=.86; v+=(curl(p*2.3+uTime*.2)*(.03+.5*uJolt)+normalize(p+1e-4)*uJolt*.7)*.35; p+=v/60.*1.6;
  }
  if(uAttr.w>.001){ vec3 q=uAttr.xyz-p; float l=dot(q,q); vec3 k=q*exp(-l*5.)*.055+cross(q,vec3(.2,1.,.3))*exp(-l*7.)*.05; p+=k*uAttr.w; v+=k*uAttr.w*20.; } // the viewer's hand
  if(!finite(vec4(p,dot(v,v)))){ p=gauss(id)*.42; v=vec3(0); V.w=0.; }
  oPos=vec4(p,P.w); oVel=vec4(v,mix(V.w,length(v),.1));
}

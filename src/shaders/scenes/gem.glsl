#include frag
// Cut stones. Total internal reflection inside a convex solid; each colour leaves at its own angle.
uniform vec4 uPl[64]; uniform int uPn;
vec3 env(vec3 d){ float t=uTime*.2; vec3 c=mix(uKeys[0]*.3,uKeys[1]*.45,.5+.5*d.y); float a=atan(d.z,d.x); 
  c+=pal(.5)*smoothstep(.75,.95,sin(a*3.+t)*sin(d.y*7.+1.))*3.2; c+=pal(.62+.1*sin(a))*smoothstep(.55,.9,sin(a*5.-t*1.7+d.y*4.))*1.3; c+=pal(.32)*smoothstep(.3,.9,sin(d.y*11.+a*2.+t))*.8; c+=pal(.5)*pow(sat(dot(d,normalize(vec3(.4,.8,-.3)))),60.)*14.; c+=pal(.7)*pow(sat(dot(d,normalize(vec3(-.8,.2,-.5)))),90.)*14.; c+=pal(.35)*pow(sat(dot(d,normalize(vec3(.3,-.6,.7)))),50.)*7.; return c*(1.+.6*uKick); }
bool hull(vec3 o,vec3 d,out float t,out vec3 n){ float a=-1e5,b=1e5; for(int i=0;i<uPn;i++){ vec4 P=uPl[i]; float k=dot(P.xyz,d),h=P.w-dot(P.xyz,o); if(abs(k)<1e-6){ if(h<0.) return false; continue; } float x=h/k; if(k<0.){ if(x>a){a=x;n=P.xyz;} } else b=min(b,x); } t=a; return a<b&&a>0.; }
float leave(vec3 o,vec3 d,out vec3 n){ float b=1e5; for(int i=0;i<uPn;i++){ vec4 P=uPl[i]; float k=dot(P.xyz,d); if(k>1e-5){ float x=(P.w-dot(P.xyz,o))/k; if(x<b){b=x;n=P.xyz;} } } return max(b,0.); }
float fres(float c,float e){ float g=sqrt(max(e*e-1.+c*c,0.)); if(e<1.&&e*e-1.+c*c<0.) return 1.; float a=(g-c)/(g+c),b=(c*(g+c)-1.)/(c*(g-c)+1.); return sat(.5*a*a*(1.+b*b)); }
vec3 stone(vec3 o,vec3 d,vec3 n,vec3 tint){
  const vec3 ior=vec3(2.34,2.42,2.52); float F=fres(sat(dot(-d,n)),2.42); vec3 c=F*env(reflect(d,n)); vec3 T=vec3(1.-F); d=refract(d,n,1./2.42); float len=0.;
  for(int i=0;i<8;i++){ vec3 m; float t=leave(o,d,m); o+=d*t; len+=t; T*=exp(-tint*t*.55); float k=dot(d,m); float Fi=0.; vec3 ex;
    for(int j=0;j<3;j++){ vec3 r=refract(d,-m,ior[j]); if(dot(r,r)>.1){ float f=fres(k,1./ior[j]); ex[j]=env(r)[j]*(1.-f); Fi+=f; } else { ex[j]=0.; Fi+=1.; } } c+=T*ex; T*=Fi/3.; d=reflect(d,-m); o-=m*1e-4; if(max(T.x,max(T.y,T.z))<.03) break; }
  return c; }
vec4 render(vec2 p){
  vec3 ro=vec3(0,.25*sin(uTime*.17),-3.5+.5*sin(uTime*.13)); mat3 cam=look(ro,vec3(0),.2*sin(uTime*.1)); eye(ro,p,cam,1.7,2.1); vec3 rd=cam*normalize(vec3(p,1.7));
  float r=length(p); vec3 col=mix(uKeys[1]*.5,uKeys[0]*.35,smoothstep(0.,1.5,r)); float ca=0.; for(int i=0;i<3;i++){ vec2 u=p*(1.2+float(i)*.5)+float(i)*3.; vec4 k=tn4(vec3(u*1.3,uTime*.1+float(i))); ca+=pow(k.x*k.y*1.9,2.); } col+=pal(.62)*ca*.10; for(int k=0;k<3;k++){ vec2 u=p*(1.1+float(k)*.7)+vec2(uTime*.02,-uTime*.03)*(1.+float(k))+float(k)*7.; vec2 g=floor(u),fr=fract(u)-.5,h=h22(g+uSeed*9.)-.5; float R=.1+.22*h21(g+5.),dd=length(fr-h*.5); col+=pal(h21(g)*.9)*(smoothstep(R,R-.02,dd)*.13+smoothstep(R,R-.01,dd)*smoothstep(R-.04,R,dd)*.12)*step(.35,h21(g+8.))*(1.+.7*uKick*step(.6,h21(g+2.))); } float f=field(p*.25+.5).x; col+=pal(.7)*smoothstep(.5,.9,f)*uFieldAmt*.12;
  float al=0.,best=1e5; vec3 bo,bn,bd; float bi=-1.; mat3 bm;
  for(int i=0;i<7;i++){ float k=float(i); vec3 h=h33(vec3(k,uSeed*50.,1.)); bool he=i==0; vec3 c=he?vec3(0):vec3(cos(k*1.047+uTime*.13)*(2.05+.3*h.x),(h.y-.5)*1.4+.12*sin(uTime*.5+k),sin(k*1.047+uTime*.13)*(2.05+.3*h.z)); float s=he?.92+.04*uKick:.2+.14*h.z; vec2 b=isph(ro-c,rd,s*1.35); if(b.y<0.||b.x>best) continue; float a=uTime*(he?.21:.6*(h.x+.3))+k*2.,e=.5+.35*sin(uTime*.19+k)+(he?.15:h.y*3.); mat3 M=mat3(cos(a),0,sin(a),0,1,0,-sin(a),0,cos(a)); mat3 X=mat3(1,0,0,0,cos(e),sin(e),0,-sin(e),cos(e)); mat3 W=X*M; vec3 o=(ro-c)*W/s,d=rd*W; float t; vec3 n; if(hull(o,d,t,n)&&t*s<best){ best=t*s; bo=o+d*t; bd=d; bn=n; bi=k; bm=W; } }
  if(bi>=0.){ ahead(best,rd,cam); vec3 tint=bi<.5?mix(vec3(.05),1.2-pal(uA.x),step(.45,uA.y)*.7):1.35-pal(h11(bi+uSeed)*.9)*1.1; col=stone(bo,bd,bn,max(tint,0.))*.95; al=1.; }
  return vec4(col,al); }
#include scenefoot

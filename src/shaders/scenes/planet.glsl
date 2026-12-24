#include frag
// A world (sphere, torus, knot or capsule) wearing the field as displaced, glowing skin.
float gF; 
vec2 suv(vec3 p){ return vec2(atan(p.z,p.x)/TAU*2., p.y*.5); }
float tri(vec3 p,float k){ vec3 w=pow(abs(normalize(p)),vec3(6.)); w/=w.x+w.y+w.z; vec3 q=p*k; return texture(uField,q.yz).x*w.x+texture(uField,q.zx).x*w.y+texture(uField,q.xy).x*w.z; }
float shape(vec3 p){
  float m=uA.x*4.; 
  if(m<1.4) return length(p)-1.;
  if(m<2.5){ p.xy*=rot(.5); return torus(p.xzy,vec2(1.05,.42)); }
  if(m<3.3){ float a=atan(p.y,p.x), r=length(p.xy)-1.05; vec2 q=vec2(r,p.z)*1.; q*=rot(a*1.5); q.y=abs(q.y)-.26; return (length(q)-.2)*.8; }
  vec3 q=p; q.xz*=rot(q.y*1.3); return (box3(q,vec3(.62,.95,.62))-.12)*.62;
}
mat3 M;
float map(vec3 p){ vec3 q=M*p; float d=shape(q); if(d>.35) return d-.16; float f=tri(q,mix(.22,.42,uA.y))*sat(uFieldAmt/.6); gF=f; return (d-f*mix(.06,.2,uA.z)*(1.+.5*uKick))*.72; }
#include march
vec4 render(vec2 p){
  float a=uTime*.17; M=mat3(1); M[0].xz*=rot(a); M[1].xz*=rot(a); M[2].xz*=rot(a); mat2 t=rot(uTime*.11+uA.w*6.); M[0].xy*=t; M[1].xy*=t; M[2].xy*=t;
  vec3 ro=vec3(sin(uTime*.1)*.6,.35*sin(uTime*.17),-2.9+.7*sin(uTime*.13)); mat3 cam=look(ro,vec3(0),.25*sin(uTime*.09));
  eye(ro,p,cam,1.7,length(ro)-.35); vec3 rd=cam*normalize(vec3(p,1.7));
  float t0=0.,d=1.,gl=0.; bool hit=false;
  float b=dot(ro,rd), c=dot(ro,ro)-3.4, disc=b*b-c;
  if(disc>0.){ t0=max(0.,-b-sqrt(disc)); for(int i=0;i<90;i++){ d=map(ro+rd*t0); gl+=exp(-max(d,0.)*9.)*.02; if(d<.0012*t0){hit=true;break;} t0+=d; if(t0>6.) break; } }
  vec3 L=normalize(vec3(.8,.6,-.5)); vec3 col=vec3(0); float al=0.;
  if(hit){
    ahead(t0,rd,cam); vec3 q=ro+rd*t0; float f=gF; vec3 n=normalAt(q,.004); float dif=sat(dot(n,L)), fr=pow(1.-sat(dot(n,-rd)),3.); float ao=occl(q,n,.05), sh=shade(q+n*.01,L,1.5,14.);
    vec3 alb=pal(.1+f*.42+.1*q.y); vec3 r=reflect(rd,n);
    col=alb*(dif*sh*1.7+.16*ao)*mix(vec3(1),uKeys[2],.4);
    col+=pal(.62+f*.2)*smoothstep(.45,.95,f)*(.55+2.2*uKick)*uFieldAmt*1.4;
    col+=film(sat(dot(n,-rd)),1.8+f)*fr*.9*uKeys[2]; col+=pow(sat(dot(r,L)),50.)*sh*2.4;
    col*=ao; al=1.;
  }
  col+=pal(.75)*gl*(.35+uBass*.6);
  // halo + dust
  float h=length(p); col+=uKeys[3]*.05*exp(-h*1.2);
  return vec4(col,max(al,sat(gl)*.8));
}
#include scenefoot

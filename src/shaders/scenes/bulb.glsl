#include frag
// Mandelbulb <-> quaternion Julia, breathing through power space. A jewel in the void.
vec4 tr; float PW; vec4 QC; float QM; mat3 M;
float bulb(vec3 p){
  vec3 z=p; float dr=1.,r=0.; tr=vec4(1e3);
  for(int i=0;i<7;i++){ r=length(z); if(r>2.) break;
    float th=acos(clamp(z.y/r,-1.,1.))*PW+uTime*.12, ph=atan(z.z,z.x)*PW; float zr=pow(r,PW-1.); dr=zr*PW*dr+1.; zr*=r;
    z=zr*vec3(sin(th)*cos(ph),cos(th),sin(ph)*sin(th))+mix(p,QC.xyz,uB.x>.6?.75:0.); tr=min(tr,vec4(abs(z),dot(z,z))); }
  return .5*log(r)*r/dr;
}
float qjulia(vec3 p){
  vec4 z=vec4(p,.15*sin(uTime*.2)); float dz2=1.,m=dot(z,z); tr=vec4(1e3);
  for(int i=0;i<9;i++){ dz2*=4.*m; z=vec4(z.x*z.x-dot(z.yzw,z.yzw),2.*z.x*z.yzw)+QC; tr=min(tr,vec4(abs(z.xyz),dot(z,z))); m=dot(z,z); if(m>4.) break; }
  return .25*log(m)*sqrt(m/dz2);
}
float map(vec3 p){ p=M*p; return QM>.5? qjulia(p*.95)*.95 : bulb(p*1.02)*.95; }
#include march
vec4 render(vec2 p){
  QM=step(.5,uA.x); PW=mix(3.,9.,uA.y)+1.4*sin(uTime*.11);
  vec4 qs[4]=vec4[4](vec4(-.213,-.41,.16,.41),vec4(-.137,-.63,-.475,-.046),vec4(-.45,-.447,.181,.306),vec4(-.218,-.113,-.181,-.496));
  QC=qs[int(uA.z*3.99)]+.13*vec4(sin(uTime*.17),cos(uTime*.21),sin(uTime*.13+2.),cos(uTime*.19+1.));
  float a=uTime*.12; mat2 r1=rot(a),r2=rot(a*.7+uA.w*6.); M=mat3(1); M[0].xz*=r1;M[1].xz*=r1;M[2].xz*=r1; M[0].xy*=r2;M[1].xy*=r2;M[2].xy*=r2;
  float D=mix(2.7,1.75,.5+.5*sin(uTime*.15)); vec3 ro=vec3(sin(uTime*.07)*D,.4*sin(uTime*.11),-cos(uTime*.07)*D); mat3 cam=look(ro,vec3(0),.2*sin(uTime*.1)); eye(ro,p,cam,1.6,length(ro)-.25); vec3 rd=cam*normalize(vec3(p,1.6));
  float b=dot(ro,rd), disc=b*b-dot(ro,ro)+1.8; vec3 col=vec3(0); float al=0., gl=0.;
  if(disc>0.){
    float t=max(0.,-b-sqrt(disc)),mx=-b+sqrt(disc),d; int i; bool hit=false;
    for(i=0;i<120;i++){ d=map(ro+rd*t); if(d<.0006*t){hit=true;break;} gl+=exp(-d*22.)*.014; t+=d*.9; if(t>mx) break; }
    if(hit){
      ahead(t,rd,cam); vec3 q=ro+rd*t,n=normalAt(q,.0009); map(q); vec4 T=tr; float ao=occl(q,n,.03)*sat(.25+T.w*1.4);
      vec3 l=normalize(vec3(.7,.8,-.6)), l2=normalize(vec3(-.8,-.2,.4)); float sh=shade(q+n*.004,l,1.2,12.), dif=sat(dot(n,l))*sh, fr=pow(1.-sat(dot(n,-rd)),3.5);
      vec3 alb=mix(pal(.15+sqrt(T.w)*.5),pal(.75+T.x),.35*sat(T.y*2.)); vec3 r=reflect(rd,n);
      col=alb*(2.*dif*mix(vec3(1),uKeys[2],.5)+.9*sat(dot(n,l2))*uKeys[3]+.22*(.5+.5*n.y))*ao;
      col+=pow(sat(dot(r,l)),60.)*sh*3.+fr*film(sat(dot(n,-rd)),2.+T.w)*.8*ao;
      float f=field(q.xy*.4).x; col+=pal(.6)*exp(-T.x*14.)*(.25+1.6*uKick+f*uFieldAmt)*ao*1.2; al=1.;
    }
  }
  col+=pal(.7)*gl*(.35+uBass*.8);
  return vec4(col,max(al,sat(gl)*.7));
}
#include scenefoot

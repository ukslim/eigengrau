#include frag
// Null geodesics around a Schwarzschild black hole, integrated per pixel. Disc with Doppler beaming.
vec3 sky(vec3 d){
  float n=fbm3(d*3.+uSeed*9.), m=fbm(d*6.+n*2.); vec3 c=pal(.08+m*.25)*pow(n,3.)*.9+pal(.75)*pow(m*n*1.7,4.)*.8;
  for(int k=0;k<2;k++){ vec3 q=d*(90.+90.*float(k)), i=floor(q); vec3 r=h33(i+float(k)*31.); float s=length(fract(q)-.5-(r-.5)*.6); float b=pow(r.x,18.)*9.; c+=mix(vec3(1.,.75,.5),vec3(.6,.8,1.3),r.y)*b*smoothstep(.24,.0,s); }
  return c;
}
vec4 disc(vec3 p,vec3 rd,float M){
  float r=length(p.xz); if(r<2.6||r>11.) return vec4(0);
  float a=atan(p.z,p.x), w=2.2*pow(r,-1.5); float ph=a-uFlow*w*2.6;
  // two crossfading phases avoid infinite winding shear
  float T=8., f1=fract(uTime/T), f2=fract(uTime/T+.5); float d=0.;
  for(int k=0;k<2;k++){ float f=k==0?f1:f2; float q=a-f*T*w*1.7; vec3 u=vec3(r*2.2,vec2(cos(q),sin(q))*r*.75); d+=(1.-abs(f*2.-1.))*(fbm(u*1.3+uSeed*5.)*.7+tn(vec3(r*9.,u.yz*.4))*.45); }
  float g=field(vec2(ph/TAU*2.,r*.12)).x; d=mix(d,d*(.55+g*1.1),uFieldAmt);
  d=smoothstep(.32,.95,d)*smoothstep(2.6,3.6,r)*smoothstep(11.,6.5,r);
  vec3 v=normalize(vec3(-p.z,0,p.x)); float be=sqrt(1./max(r-1.,.6))*.9; float D=1./(1.+be*dot(v,rd)); // doppler
  float temp=pow(3./r,.75)*D; vec3 c=mix(pal(.33+.35*sat(1.-temp)),vec3(1.,.93,.85),sat(temp*.75-.35))*pow(D,3.)*pow(3.4/r,1.7)*5.;
  return vec4(c*(.8+.6*uKick),1.)*d;
}
vec4 render(vec2 p){
  float a=uTime*.06+uA.x*6., el=mix(.06,.42,uA.y)+.12*sin(uTime*.09), D=mix(17.,10.5,.5-.5*cos(uTime*.12+uA.z*3.));
  vec3 ro=D*vec3(cos(a)*cos(el),sin(el),sin(a)*cos(el)); mat3 cam=look(ro,vec3(0,.0,0),mix(-.45,.45,uA.w)); eye(ro,p,cam,1.35,length(ro)*.75); vec3 rd=cam*normalize(vec3(p,1.35));
  vec3 q=ro,v=rd; vec3 h=cross(q,v); float h2=dot(h,h); vec3 col=vec3(0); float T=1., al=0.; bool in_=false; float mr=1e3; float zz=0.;
  float jit=blue(gl_FragCoord.xy).x;
  for(int i=0;i<170;i++){
    float r2=dot(q,q), r=sqrt(r2); mr=min(mr,r); if(r<1.){ in_=true; if(zz==0.) zz=length(ro); break; } if(r>24.&&dot(q,v)>0.) break;
    float dt=clamp(r*.09,.03,1.1); if(i==0) dt*=.3+jit; if(abs(q.y)<.8&&r<12.) dt=min(dt,.12+abs(q.y)*.5);
    v+=-1.5*h2*q/(r2*r2*r)*dt; vec3 nq=q+v*dt;
    if(q.y*nq.y<0.){ vec3 x=mix(q,nq,q.y/(q.y-nq.y)); vec4 k=disc(x,normalize(v),1.); float o=sat(k.a*1.1); col+=T*k.rgb; T*=1.-o*.75; al=max(al,o); if(zz==0.&&o>.15) zz=max(dot(x-ro,cam[2]),.5); }
    // thin haze above the disc
    float hz=exp(-abs(nq.y)*4.)*smoothstep(10.,4.,r)*smoothstep(1.5,3.,r); col+=T*pal(.42)*hz*dt*.018*(1.+uBass);
    q=nq; if(T<.02) break;
  }
  if(zz>0.) ahead(zz,cam[2],cam);
  if(!in_) col+=T*sky(normalize(v)); 
  col+=uKeys[2]*exp(-abs(mr-1.52)*16.)*.35*(.6+uKick);     // photon ring
  return vec4(col,in_?1.:al);
}
#include scenefoot

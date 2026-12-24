#include frag
// Volumetric star nursery with a lit core and self-shadowing.
float dens(vec3 p){
  vec3 q=p; q+=1.1*(tn4(p*.45+uTime*.02).xyz-.5)*2.2*uA.z; float n=fbm(q*mix(.9,1.5,uA.x)+uSeed*17.); float r=ridge(q*.7+uSeed*5.);
  float sh=uA.y<.35? .55-abs(length(p)-2.)*.55 : uA.y<.7? .5-abs(p.y+.7*sin(p.x*.8))*.55 : .5-length(p.xz)*.25+.15*sin(p.y*2.);
  return sat((n*.95+r*.5-.68+sh*.42)*4.5)*(.35+1.1*r);
}
vec4 render(vec2 p){
  float a=uTime*.07+uA.w*6.; vec3 ro=vec3(sin(a)*4.6,1.1*sin(uTime*.11),cos(a)*4.6); mat3 cam=look(ro,vec3(0),.3*sin(uTime*.07)); eye(ro,p,cam,1.25,2.4); vec3 rd=cam*normalize(vec3(p,1.25));
  vec3 L=1.2*vec3(sin(uTime*.23),.6*sin(uTime*.31),cos(uTime*.19)), L2=vec3(-1.8*cos(uTime*.17),1.1,1.6*sin(uTime*.2));
  float j=blue(gl_FragCoord.xy).x, T=1.; vec3 col=vec3(0); float dt=.17, t=1.3+j*dt,iz=0.;
  for(int i=0;i<48;i++){
    vec3 q=ro+rd*t; float d=dens(q);
    vec3 l=L-q,m=L2-q; float a1=1./(.12+dot(l,l)), a2=1./(.12+dot(m,m));
    col+=T*(pal(.55)*a1*a1*.0035*(1.+2.5*uKick)+pal(.35)*a2*a2*.0025)*dt*4.;      // glow in the gaps too
    if(d>.01){
      float s=exp(-(dens(q+normalize(l)*.22)+dens(q+normalize(l)*.6))*1.9), s2=exp(-dens(q+normalize(m)*.35)*2.);
      vec3 c=pal(.1+.12*q.y+.2*n2(q.xz))*.1+mix(pal(.66),pal(.45),a1*.4)*a1*s*2.6*(1.+uKick)+pal(.33)*a2*s2*2.3+pal(.88)*pow(1.-d,3.)*.16*s;
      float al=1.-exp(-d*dt*7.); iz+=T*al/t; col+=T*c*al; T*=1.-al; if(T<.02) break;
    }
    t+=dt*(1.+.35*float(d<.01));
    if(t>9.) break;
  }
  vec3 st=vec3(0); for(int k=0;k<2;k++){ vec3 q=rd*(70.+80.*float(k)),i=floor(q),r=h33(i+float(k)*9.); st+=mix(vec3(1.,.8,.6),vec3(.7,.85,1.2),r.y)*pow(r.x,22.)*14.*smoothstep(.2,.0,length(fract(q)-.5-(r-.5)*.6)); }
  if(iz>0.) ahead(1./iz,rd,cam);
  col+=T*st;
  return vec4(col,1.-T);
}
#include scenefoot

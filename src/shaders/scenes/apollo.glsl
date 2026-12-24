#include frag
// Apollonian packing by repeated sphere inversion.
vec4 orb; float SS;
float map(vec3 p){
  float s=1.; orb=vec4(1e3);
  for(int i=0;i<8;i++){ p=-1.+2.*fract(.5*p+.5); float r2=dot(p,p); orb=min(orb,vec4(abs(p),r2)); float k=SS/r2; p*=k; s*=k; }
  return .25*abs(mix(p.y,length(p.xz)-.2,uA.z>.6?1.:0.))/s;
}
#include march
vec4 render(vec2 p){
  SS=mix(1.03,1.3,uA.x)+.045*sin(uTime*.14)+.012*uKick;
  float a=uFlow*.09+uSeed*20.;
  vec3 ro=vec3(2.8*cos(.1+.33*a),.4+.30*cos(.37*a),2.8*cos(.5+.35*a)), ta=vec3(1.9*cos(1.2+.41*a),.4+.1*cos(.27*a),1.9*cos(2.+.38*a));
  mat3 cam=look(ro,ta,.3*cos(.1*a*4.)); float foc=mix(1.,1.7,uA.y); eye(ro,p,cam,foc,clamp(map(ro)*7.,.02,.6)); vec3 rd=cam*normalize(vec3(p,foc));
  float t=.01,d; vec3 gl=vec3(0); int i; vec4 tr;
  for(i=0;i<130;i++){ vec3 q=ro+rd*t; d=map(q); tr=orb; if(d<.0007*t||t>18.) break; gl+=pal(.5+.35*tr.w+t*.03)*exp(-d*60.)*.012; t+=d; }
  vec3 fog=uKeys[0]*.4+uKeys[1]*.1; vec3 col=fog; float al=0.;
  if(t<18.){
    ahead(t,rd,cam); vec3 q=ro+rd*t, n=normalAt(q,.0008*t+.0003); map(q); tr=orb; 
    float ao=pow(sat(tr.w*2.),1.2)*sat(1.3-float(i)/110.);
    vec3 l1=normalize(vec3(.577,.577,-.577)), l2=normalize(ro-q); float k=sat(dot(n,l1)), h=sat(dot(n,l2)); float fr=pow(1.-h,4.);
    vec3 alb=pal(.18+.35*sqrt(tr.w)); alb=mix(alb,pal(.6),sat(pow(tr.y,.6)*.9)*.5); alb=mix(alb,uKeys[2],sat(pow(1.-tr.z,8.)));
    col=alb*(1.6*k*uKeys[2]+1.3*h/(1.+t*t*.3)+.14)*ao;
    col+=pow(sat(dot(reflect(rd,n),l1)),24.)*ao*1.5+fr*uKeys[3]*.45*ao;
    float f=field(q.xz*.5).x; float ring=exp(-abs(tr.x-.05)*40.);
    col+=pal(.8+q.y)*ring*(.3+f*uFieldAmt*1.6+2.*uKick)*.8;
    col=mix(col,fog,1.-exp(-.02*t*t)); al=exp(-t*.18);
  }
  col+=gl*(.7+uBass);
  return vec4(col,al);
}
#include scenefoot

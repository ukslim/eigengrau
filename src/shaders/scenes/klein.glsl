#include frag
// Pseudo-Kleinian limit set: box-folds plus inversions, a coral reef of the infinite.
vec3 CS; vec4 orb; vec3 KC;
float map(vec3 p){
  vec3 z=p; float k,df=1.; orb=vec4(1e3);
  for(int i=0;i<9;i++){ z=2.*clamp(z,-CS,CS)-z; float r2=dot(z,z); orb=min(orb,vec4(abs(z),r2)); k=max(1.02/r2,1.); z*=k; df*=k; z+=KC; }
  float rxy=length(z.xy);
  return .55*max(rxy-.92784,abs(rxy*z.z)/length(z))/df;
}
#include march
vec4 render(vec2 p){
  CS=vec3(.92436,.90756,.92436)+vec3(.03*sin(uTime*.09),.03*sin(uTime*.07),.05*(uA.x-.5)); KC=vec3(0,0,mix(-.05,.05,uA.y));
  float a=uFlow*.11+uSeed*30.;
  float yy=.12+.1*sin(a*.7);
  vec3 ro=vec3(a*.55,mix(-.35,.35,uA.z)+.1*sin(a*.5),yy), ta=ro+vec3(1.,.35*sin(a*.6),.3*sin(a*.37)-.05);
  // the set tiles under the fold box: wrap travel to stay inside
  float per=2.*CS.x; 
  mat3 cam=look(ro,ta,.4*sin(uTime*.1)); vec3 rd=cam*normalize(vec3(p,1.05));
    #define W(q) vec3(abs(mod((q).x+per*.5,2.*per)-per)-per*.5,(q).yz)
  for(int k=0;k<5;k++){ float e=map(W(ro)); if(e>.035) break; vec3 g=vec3(map(W(ro+vec3(.01,0,0)))-e,map(W(ro+vec3(0,.01,0)))-e,map(W(ro+vec3(0,0,.01)))-e); ro+=normalize(g+1e-6)*.04; }
  
#ifdef STEREO
  eye(ro,p,cam,1.05,clamp(map(W(ro))*4.,.02,.5)); rd=cam*normalize(vec3(p,1.05)); // fly close to a wall and the eyes draw together
#endif
  float t=.01+.02*blue(gl_FragCoord.xy).x,d; int i; vec3 gl=vec3(0);
  for(i=0;i<140;i++){ vec3 q=ro+rd*t; d=map(W(q)); if(d<.0013*t||t>8.) break; gl+=pal(.55+orb.x*.3)*exp(-d*50.)*.014; t+=d; }
  vec3 fog=mix(uKeys[0],uKeys[1],.35)*.8, col=fog; float al=0.;
  if(t<8.){
    ahead(t,rd,cam); vec3 q=W(ro+rd*t); vec3 n=normalAt(q,.0016*t+.0006); map(q); vec4 T=orb; float ao=occl(q,n,.02)*sat(1.25-float(i)/140.);
    vec3 l=normalize(vec3(-.4,.5,.8)), v=-rd; float dif=sat(dot(n,l)), h=sat(dot(n,v))/(1.+t*t), fr=pow(1.-sat(dot(n,v)),4.);
    vec3 alb=pal(.12+T.w*.4+T.z*.2); alb=mix(alb,pal(.7+T.y*.2),.4*sat(1.-T.x*2.));
    col=alb*(1.5*dif*uKeys[2]+1.7*h+.12)*ao+pow(sat(dot(reflect(rd,n),l)),28.)*ao+fr*uKeys[3]*ao*.6;
    float f=field(q.xy*.6).x; col+=pal(.62)*exp(-T.z*18.)*ao*(.25+f*uFieldAmt*1.5+1.8*uKick);
    col=mix(fog,col,exp(-.13*t*t)); al=exp(-t*.35);
  }
  col+=gl*(.6+uBass*.8);
  return vec4(col,al);
}
#include scenefoot

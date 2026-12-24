#include frag
// Kaleidoscopic IFS cathedral with a carved flight path. Every seed is a different architecture.
#define P(z) vec2(sin((z)*.31)*.9+sin((z)*.13+uSeed*6.)*1.1, cos((z)*.23)*.7)
vec3 trap; mat2 R1,R2; float S; vec3 C;
float map(vec3 p){
  vec2 q=p.xy-P(p.z); float tun=length(q)-(.62+.12*sin(p.z*1.7+uA.w*5.));
  float L=2.6; vec3 z=p; z.z=abs(mod(z.z,2.*L)-L); z.xy=abs(mod(z.xy+L,2.*L)-L);
  float s=1.; trap=vec3(1e3);
  for(int i=0;i<5;i++){
    z=abs(z); if(z.x<z.y) z.xy=z.yx; if(z.x<z.z) z.xz=z.zx; if(z.y<z.z) z.yz=z.zy;
    z.xy*=R1; z.yz*=R2;
    z=z*S-C*(S-1.); s*=S;
    trap=min(trap,vec3(length(z.xy),abs(z.x),length(z)));
  }
  return max((box3(z,vec3(1.05,1.05,.98))-.03)/s,-tun);
}
#include march
vec4 render(vec2 p){
  float w=uTime*.021; float qa=floor(uA.x*5.)-2.,qb=floor(uA.y*5.)-2.; R1=rot(qa*.19635+.035*sin(w*3.)); R2=rot(qb*.19635*.8+.03*sin(w*4.+1.)); S=mix(1.9,2.6,uA.z); C=vec3(1.7,mix(.6,1.5,uA.w),mix(.5,1.1,uB.x));
  float z=uFlow*.55+uSeed*40.; vec3 ro=vec3(P(z),z), ta=vec3(P(z+1.4),z+1.4);
  mat3 cam=look(ro,ta,.5*sin(uTime*.12)); eye(ro,p,cam,1.15,.8); vec3 rd=cam*normalize(vec3(p,1.15));
  float t=.02+.05*blue(gl_FragCoord.xy).x,d; vec3 gl=vec3(0); int i; float mx=16.; vec3 tr;
  for(i=0;i<110;i++){ vec3 q=ro+rd*t; d=map(q); tr=trap; if(d<.0009*t||t>mx) break;
    gl+=pal(.55+.03*q.z+tr.y*.1)*exp(-d*16.)*exp(-tr.x*2.2)*.055; t+=d*.88; }
  vec3 fog=mix(uKeys[0]*.6,uKeys[1]*.35,sat(.5+rd.y)); vec3 col=fog; float al=0.;
  if(t<mx){
    ahead(t,rd,cam); vec3 q=ro+rd*t, n=normalAt(q,.0014*t+.0012); map(q); tr=trap; float ao=occl(q,n,.035)*sat(1.2-float(i)/110.);
    vec3 l=normalize(ro+cam*vec3(.5,.7,.9)-q); float dif=sat(dot(n,l)), sp=pow(sat(dot(reflect(rd,n),l)),32.); float at=1./(1.+t*t*.12);
    vec3 alb=pal(.1+tr.z*.13+q.z*.02);
    float bk=sat(dot(n,normalize(vec3(P(q.z+3.),q.z+3.)-q)));
    col=alb*(dif*1.9*at+bk*uKeys[3]*.7+.1)*ao+sp*at*uKeys[2]*.9;
    float f=field(q.xz*.35+n.xy*.1).x; float seam=exp(-tr.y*mix(5.,14.,uB.y));
    col+=pal(.6+q.z*.02)*seam*ao*(.5+f*uFieldAmt*2.)*(.35+2.4*uKick*exp(-abs(fract(q.z*.12-uBeat*.5)-.5)*6.)+uBass*.7);
    col=mix(fog,col,exp(-t*t*.018)); al=exp(-t*.16);
  }
  col+=gl*(.5+uEnergy*.6+uSnare*.7);
  return vec4(col,al);
}
#include scenefoot

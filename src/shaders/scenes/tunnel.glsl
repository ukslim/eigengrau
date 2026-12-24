#include frag
// The tunnel. Cross-section morphs circle/star/square; walls wear the field; neon ribs and rails.
#define P(z) vec2(sin((z)*.17)*1.7+sin((z)*.071)*1.3, cos((z)*.13)*1.5)
float gF; vec2 gU;
float rad(float a,float z){ float n=3.+floor(uA.x*6.); float m=.5+.5*sin(z*.13+uSeed*6.); return 1.+mix(0.,.28,m)*cos(a*n+z*.35*(uA.y-.5)*3.); }
float map(vec3 p){ p.xy-=P(p.z); p.xy*=rot(p.z*.12*(uA.z-.5)*2.); float a=atan(p.y,p.x),r=length(p.xy); gU=vec2(a/TAU*2.,p.z*.16); 
  float f=textureLod(uField,gU,.5).x; gF=f; return (rad(a,p.z)-r-f*mix(.05,.24,uA.w))*.62; }
#include march
vec4 render(vec2 p){
  float z=uFlow*1.9+uSeed*50.; vec3 ro=vec3(P(z),z),ta=vec3(P(z+2.2),z+2.2); mat3 cam=look(ro,ta,uTime*.08+.5*sin(uTime*.21)); eye(ro,p,cam,.85,.75); vec3 rd=cam*normalize(vec3(p,.85));
  float t=.05,d; vec3 gl=vec3(0); int i; float mx=26.; for(i=0;i<90;i++){ vec3 q=ro+rd*t; d=map(q); if(d<.002*t||t>mx) break; float rb=exp(-abs(fract(q.z*.25)-.5)*24.); gl+=pal(floor(q.z*.25)*.137)*rb*exp(-d*3.)*.05; t+=d; }
  vec3 fog=uKeys[0]*.25,col=fog; float al=0.;
  if(t<mx){
    ahead(t,rd,cam); vec3 q=ro+rd*t,n=normalAt(q,.006); map(q); float f=gF; vec2 u=gU; float ao=sat(occl(q,n,.08)*1.1); vec3 l=normalize(ro+rd*.8-q); float at=1./(1.+t*t*.05);
    float dif=sat(dot(n,l)); vec3 r=reflect(rd,n); vec3 alb=pal(.12+f*.4+u.y*.12);
    col=alb*dif*at*1.5*ao+pow(sat(dot(r,l)),30.)*at*uKeys[2]*1.1+pow(1.-sat(dot(n,-rd)),4.)*uKeys[3]*.35*ao;
    vec2 g=abs(fract(vec2(u.x*6.,q.z*.75))-.5); vec2 w=fwidth(vec2(u.x*6.,q.z*.75))*.8*fine(1224.)+.012; float gr=max(smoothstep(w.x,.0,.5-g.x),smoothstep(w.y,.0,.5-g.y)); 
    float ring=exp(-abs(fract(q.z*.0625-uBeat*.25)-.5)*14.);
    col+=pal(.55+q.z*.03)*gr*(.25+3.*ring)*exp(-t*.06)*step(.25,uB.x);
    col+=pal(.65+f*.25)*smoothstep(.5,.95,f)*uFieldAmt*(.45+1.7*uKick)*ao;
    float rb=smoothstep(.06,.0,abs(fract(q.z*.25)-.5)); col+=pal(floor(q.z*.25)*.137)*rb*(1.4+3.*uSnare);
    col=mix(fog,col,exp(-t*t*.006)); al=exp(-t*.1);
  }
  return vec4(col+gl*(.6+uBass),al);
}
#include scenefoot

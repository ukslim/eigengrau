#include frag
// An endless rose window: log-polar rings of generated tracery, stained glass, gilded lead.
float ringMotif(vec2 q,float id,out float cell){ // q in [-.5,.5]^2
  float k=h11(id*7.3+uSeed*31.); cell=0.; float d;
  if(k<.17){ d=length(q)-.36; d=min(d,1e3); d=max(d,-(length(q)-.2)); d=min(d,length(q)-.1); cell=1.; }
  else if(k<.34){ vec2 a=abs(q); d=max(length(a-vec2(.0,-.22))-.5,length(a-vec2(0,.22)*-1.)-.5); d=length(vec2(max(abs(q.x)-.0,0.),q.y))-.42; d=max(length(q+vec2(.28,0))-.5,length(q-vec2(.28,0))-.5); cell=2.; }
  else if(k<.5){ vec2 a=abs(q); d=(a.x+a.y-.44)*.707; d=max(d,-((a.x+a.y-.26)*.707)); d=min(d,length(q)-.09); cell=3.; }
  else if(k<.67){ float an=atan(q.y,q.x),r=length(q); d=(r-.3-.11*cos(an*4.))*.7; d=max(d,-(length(q)-.12)); cell=4.; }
  else if(k<.84){ vec2 a=vec2(abs(q.x),q.y); d=max(length(a+vec2(.25,.28))-.72,-q.y-.42); cell=5.; }
  else { float an=atan(q.y,q.x),r=length(q); d=(r-.33-.1*abs(sin(an*2.5)))*.7; cell=6.; }
  return d;
}
vec4 render(vec2 p){
  p=rot(uTime*.02)*p; p+=.03*vec2(sin(uTime*.3),cos(uTime*.23)); 
  float r=length(p),a=atan(p.y,p.x); float sc=mix(1.1,1.7,uA.x); float N0=6.+2.*floor(uA.y*5.);
  float lr=log(r+1e-5)*sc-uFlow*.16; float id=floor(lr); float v=fract(lr)-.5; 
  float dir=mod(id,2.)*2.-1.; float N=N0*(mod(id,3.)<.5?2.:1.); float an=a+dir*uTime*.07+id*.4; float s=an*N/TAU; float cid=floor(s); vec2 q=vec2(fract(s)-.5,v); 
  float asp=TAU/N*sc; q.x*=max(asp,.6); 
  float cell; float d=ringMotif(q*1.05,id,cell); float w=1.5/uRes.y/max(r,.02)*sc+.004;
  sS=1.-.85*r; // rings coming up a tunnel
  float edge=.5-abs(v); float sp=(.5-abs(fract(s)-.5))*max(asp,.6);
  float hue=h11(id*3.1+uSeed*7.); float f=field(vec2(s/N*2.,lr*.25)).x;
  vec3 gA=pal(hue+.15*f), gB=pal(hue+.42+.08*mod(cid,2.)), gC=pal(hue+.7);
  float ins=smoothstep(w,-w,d); vec3 c=mix(gA,gB,ins); c=mix(c,gC,ins*smoothstep(.05,.1,-d)*.7);
  // light behind the glass, uneven like hand-blown
  float cl=fbm3(vec3(p/(r+.05)*3.,lr*2.)); float light=.45+.9*cl+.7*exp(-r*1.3)+f*.5*uFieldAmt; light*=.75+1.3*uKick*exp(-abs(fract(lr*.25+uBeat*.25)-.5)*7.)+.35*uEnergy;
  c*=light*1.25;
  // leading: gilded relief
  float l1=min(min(abs(d)-.012,edge-.028),sp-.012), lead=smoothstep(w,-w,l1); vec2 gr=vec2(dFdx(l1),dFdy(l1)); gr/=length(gr)+1e-6; float li=.5+.5*dot(gr,normalize(vec2(cos(uTime*.3),sin(uTime*.3))));
  vec3 gold=mix(vec3(.12,.05,.01),vec3(1.4,.92,.36),pow(li,2.5))*(.5+uKeys[2]*.6); c=mix(c,gold*(.5+.5*light),lead);
  float bead=length(vec2(fract(s*4.)-.5,(edge-.014)*4.*N*sc/TAU))-.3; c=mix(c,gold*1.6,smoothstep(.1,-.1,bead)*step(edge,.03));
  c+=uKeys[2]*exp(-r*7.)*(1.+2.5*uKick);
  c*=smoothstep(2.3,.7,r);
  return vec4(c,sat(1.-lead*.6));
}
#include scenefoot

#include frag
// Compose two scenes into one picture, then bend the space they share.
uniform sampler2D uX,uY; uniform int uMix; uniform float uMixAmt; uniform int uWarp; uniform float uWarpAmt; uniform vec4 uW; uniform float uExpo;
vec4 X(vec2 p){ return texture(uX,p*vec2(uRes.y/uRes.x,1.)*.5+.5); }
vec4 Y(vec2 p){ return texture(uY,p*vec2(uRes.y/uRes.x,1.)*.5+.5); }
vec2 mir(vec2 p){ vec2 a=vec2(uRes.x/uRes.y,1.); return abs(mod(p-a,4.*a)-2.*a)-a; } // reflect at screen edge
vec4 comp(vec2 p){
  if(uMix==0) return X(p);
  if(uMix==1){ vec4 a=X(p),b=Y(p); return vec4(mix(b.rgb,a.rgb,a.a),max(a.a,b.a)); }                 // depth key: B fills A's distance
  if(uMix==2){ vec4 a=X(p),b=Y(p); return vec4(a.rgb+b.rgb*mix(1.,.5,a.a),max(a.a,b.a)); }            // light on light
  if(uMix==3){ float e=.012; float l=lum(Y(p).rgb),lx=lum(Y(p+vec2(e,0)).rgb)-l,ly=lum(Y(p+vec2(0,e)).rgb)-l; vec2 g=vec2(lx,ly); g/=1.+length(g)*2.; vec4 a=X(mir(p-g*.22)); return vec4(a.rgb*(1.-.35*sat(l))+Y(p).rgb*.45+uKeys[2]*pow(sat(dot(normalize(vec3(-g*4.,1.)),normalize(vec3(-.5,.6,.6)))),20.)*sat(l*3.)*.4,a.a); } // B is a lens over A
  if(uMix==4){ float f=field(p*.22+.5).x; float k=smoothstep(.42,.56,f); float ed=smoothstep(.12,.0,abs(f-.49)); vec4 c=mix(X(p),Y(p),k); c.rgb*=1.-.6*ed; c.rgb+=pal(.6+f)*pow(ed,3.)*(.35+1.4*uKick); return c; } // the simulation decides
  vec4 a=X(p),b=Y(p); float la=lum(a.rgb),lb=lum(b.rgb); return la>lb*uMixAmt?a+b*.12:b+a*.12;          // brightest wins
}
#ifdef STEREO
layout(location=1) out vec4 outDepth; uniform sampler2D uXs,uYs; uniform vec2 uYk; // depth of X and Y; uYk scales and shifts Y's
float ds(sampler2D t,vec2 p){ vec4 z=textureLod(t,p*vec2(uRes.y/uRes.x,1.)*.5+.5,0.); return z.r/max(z.g,1e-4); }
float depthAt(vec2 p){ // follows comp()
  float a=ds(uXs,p); if(uMix==0) return a; float b=ds(uYs,p)*uYk.x+uYk.y; vec4 x=X(p),y=Y(p); float lx=lum(x.rgb),ly=lum(y.rgb);
  if(uMix==1) return mix(b,a,x.a); if(uMix==2){ ly*=mix(1.,.5,x.a); return (a*lx+b*ly+.02*max(a,b))/(lx+ly+.02); } if(uMix==3) return a;
  if(uMix==4) return mix(a,b,smoothstep(.42,.56,field(p*.22+.5).x)); return lx>ly*uMixAmt?a:b; }
#endif
void main(){
  vec2 p=(vUv*2.-1.)*vec2(uRes.x/uRes.y,1.); float w=uWarpAmt; vec2 o=p; float mag=1.,wire=0.,dome=0.; vec3 tint=vec3(1);
  if(uWarp==1){ // kaleidoscope
    float N=floor(3.+uW.x*6.); float r=length(p),a=atan(p.y,p.x)+uTime*.08; float s=TAU/N; a=abs(mod(a,s)-s*.5); vec2 q=r*vec2(cos(a),sin(a)); q=rot(uTime*.05)*q+.25*vec2(sin(uTime*.17),cos(uTime*.13)); p=mix(p,q,w); }
  else if(uWarp==2){ // Droste: Escher's Print Gallery as a complex power
    float k=log(mix(3.,6.,uW.x)); float r=length(p)+1e-6,a=atan(p.y,p.x); vec2 z=vec2(log(r),a); float c=k/TAU*(uW.y>.5?1.:0.); vec2 e=vec2(z.x+z.y*c,z.y-z.x*c*.35*(uW.y>.5?1.:0.)); e.x=mod(e.x-uFlow*.22,k)-k*.92; float rr=exp(e.x)*1.45; p=rr*vec2(cos(e.y),sin(e.y)); mag=r/rr; float ed=min(mod(z.x+z.y*c-uFlow*.22,k),k-mod(z.x+z.y*c-uFlow*.22,k)); tint*=mix(.35,1.,smoothstep(.0,.09,ed)); }
  else if(uWarp==3){ // mirror folds
    p=abs(rot(uTime*.06)*p); p=abs(rot(-uTime*.045+uW.x)*p-.35*uW.y); }
  else if(uWarp==4){ // liquid lens
    vec4 f=textureLod(uField,p*.2+.5,2.); p+=f.zw*.5*w+.05*w*vec2(sin(p.y*4.+uTime),cos(p.x*4.+uTime*.8)); }
  else if(uWarp==5){ // circle inversion
    float r2=dot(p,p); vec2 q=p/(r2+.06)*.6; q=rot(uTime*.1)*q; p=mix(p,q,smoothstep(.0,1.,w)); mag=(r2+.06)/.6; }
  else if(uWarp==6){ // polar unroll / little planet
    float r=length(p),a=atan(p.y,p.x)+uTime*.05; float asp=uRes.x/uRes.y; p=vec2(abs(mod(a/PI+1.,2.)-1.)*2.*asp-asp,log(r+.05)*.9+.55); mag=(r+.05)/.9; }
  else if(uWarp==7){ // hex cells, each a facet of a compound eye
    vec2 s=vec2(1.,1.7320508)*mix(.16,.42,uW.x); vec2 a=mod(p,s)-s*.5,b=mod(p-s*.5,s)-s*.5; vec2 g=dot(a,a)<dot(b,b)?a:b; vec2 c=p-g; float k=.75+.35*sin(uTime*.4+length(c)*3.); p=c*.75+g*(1.+1.3*k*w); mag=1./(1.+1.3*k*w); float hx=max(abs(g.x),dot(abs(g),vec2(.5,.8660254)))/s.x; tint*=smoothstep(.5,.45,hx)*1.1; wire=smoothstep(.42,.46,hx); dome=.3-.9*exp(-dot(c,c)*.7); }
  if(uWarp!=0) p=mir(p);
  vec4 c=comp(p); c.rgb*=tint*uExpo; c=clamp(clean(c),vec4(0),vec4(vec3(1e3),1.)); // one NaN would bloom into a wall of black squares
  outColor=c;
#ifdef STEREO
  outDepth=vec4(mix(min(1.-(1.-depthAt(p))*min(mag,1.2)+.3*dome,1.),dome,wire),1,0,1); // what a fold shrinks, it also sends further away; the compound eye bulges
#endif
}

#include frag
uniform sampler2D uLow; uniform sampler2D uX,uBloom,uStreak,uTitle; uniform float uBloomAmt,uCa,uGrain,uTitleAmt,uTitleSeed,uFade,uFlash,uSharp,uCrt,uStreakAmt; uniform vec4 uTitleBox; uniform vec4 uRip[8]; // ripples: xy, age, hue
vec3 tone(vec3 x){ // filmic curve applied half per-channel, half on luminance: keeps saturated light saturated
  x*=.82; vec3 a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); float l=lum(x),k=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14); vec3 b=x*(k/max(l,1e-4)); return sat3(mix(b,a,.68)); }
void main(){
  vec2 u=vUv,c=u-.5; float r2=dot(c,c); 
  if(uCrt>0.){ u=.5+c*(1.+uCrt*.12*r2); c=u-.5; }
#ifdef STEREO
  float eye=uEye*.5*uRes.y/uRes.x; u.x-=eye*uCrt*(1.3*r2-.3); // the glass bulges
#define NEAR(z) vec2(uEye*.5*(z),0) // how far something z deep is displaced in this eye
#else
#define NEAR(z) 0.
#endif
  vec3 glow=vec3(0); float as=uRes.x/uRes.y; for(int i=0;i<8;i++){ vec4 q=uRip[i]; if(q.z>2.4) continue; vec2 d=(vUv-q.xy)*vec2(as,1.)-NEAR(-.2); float r=length(d)+1e-4,f=r-q.z*.62; float e=exp(-abs(f)*13.)*exp(-q.z*1.9); u+=d/r*sin(f*46.)*e*.021/vec2(as,1.); glow+=pal(q.w)*(exp(-abs(f)*70.)*.5+exp(-abs(f+.06)*90.)*.25)*exp(-q.z*2.1);
    float an=atan(d.y,d.x)+q.w*20.,n=11.; float k=floor(an/TAU*n+.5); float a2=k/n*TAU-q.w*20.; float h=h11(k+q.w*99.); vec2 s=vec2(cos(a2),sin(a2))*(.1+.34*h)*(1.-exp(-q.z*2.6))-vec2(0,q.z*q.z*.07)+NEAR(-1.4*h*(1.-exp(-q.z*2.6))); float l=length(d-s); glow+=pal(q.w+h*.3)*(smoothstep(.007,.0,l)*2.+exp(-l*95.)*.8)*exp(-q.z*1.7); } c=u-.5;
  float ca=(uCa+.0035*uSnare)*(.25+r2*3.); vec3 x; 
  x.r=texture(uX,u-c*ca).r; vec4 g=texture(uX,u); x.g=g.g; x.b=texture(uX,u+c*ca).b;
  vec2 t=1./uRes; vec3 bl=.25*(texture(uX,u+vec2(t.x,0)).rgb+texture(uX,u-vec2(t.x,0)).rgb+texture(uX,u+vec2(0,t.y)).rgb+texture(uX,u-vec2(0,t.y)).rgb); vec3 dt=g.rgb-bl; x+=clamp(dt*uSharp,-.12*(x+.05),.12*(x+.05));
  vec3 b=texture(uBloom,u).rgb; x=mix(x,b,.055*uBloomAmt)+b*.05*uBloomAmt; x+=texture(uStreak,u).rgb*uStreakAmt*mix(vec3(1),uKeys[3]*2.+.2,.6);
  // title card: type that condenses out of noise
  if(uTitleAmt>0.){ vec2 q=(u-uTitleBox.xy)/uTitleBox.zw; vec2 e=vec2(u.x*uRes.x/uRes.y,u.y);
#ifdef STEREO
    e.x-=(uTitleBox.x+uTitleBox.z*.5-.5)*uRes.x/uRes.y; // the noise is as deep as the letters
#endif
    float n=fbm3(vec3(e*7.,uTitleSeed)); q+=(tn4(vec3(e*11.,uTitleSeed+uTime*.4)).xy-.5)*.12*pow(1.-uTitleAmt,2.); if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ vec4 a=texture(uTitle,vec2(q.x,1.-q.y)); float k=smoothstep(1.-uTitleAmt*1.35,1.35-uTitleAmt*1.35,1.-n+.0); float ed=smoothstep(0.,.12,q.x)*smoothstep(1.,.88,q.x)*smoothstep(0.,.12,q.y)*smoothstep(1.,.88,q.y); x=mix(x/(1.+a.g*2.2*uTitleAmt*ed*(.4+lum(x))),vec3(1.6),a.r*k*ed); } }
  x*=mix(1.,smoothstep(.95,.12,r2),.62); float av=0.; for(int i=0;i<5;i++) av+=lum(texture(uLow,.5+vec2(i==1?.3:i==2?-.3:0.,i==3?.3:i==4?-.3:0.)).rgb)*.2; x/=1.+max(av-.42,0.)*.75; x+=uFlash*uKeys[2]+glow; x=tone(x*uFade);
  x=pow(x,vec3(1./2.2)); if(uCrt>0.) x*=1.-uCrt*.12*(.5+.5*cos(gl_FragCoord.y/fine(1440.)*PI*.5));
  vec4 n=blue(gl_FragCoord.xy); x+=(n.rgb+n.gbr-1.)*(uGrain*(1.-.6*lum(x))+1./255.); outColor=vec4(x,1);
}

#include frag
// Eleven ways to paint. Whatever the scene was, it is now made of something else.
uniform sampler2D uX; uniform int uStyle; uniform float uReveal;
float U; 
#ifdef STEREO
layout(location=1) out vec4 outDepth; uniform sampler2D uS; vec4 zs=vec4(0); // a stroke hangs at the average depth of what it is a picture of
#define NOTE(u) zs+=textureLod(uS,abs(1.-abs(1.-(u))),0.)
#else
#define NOTE(u)
#endif
vec3 S(vec2 u){ NOTE(u); vec3 c=texture(uX,abs(1.-abs(1.-u))).rgb; return c/(1.+lum(c)*.32)*1.12; }
vec3 satu(vec3 c,float k){ return max(mix(vec3(lum(c)),c,k),0.); }
vec2 flow(vec2 fc){ vec2 e=vec2(5.*U,0); float l=lum(S((fc-e)/uRes)),r=lum(S((fc+e)/uRes)),d=lum(S((fc-e.yx)/uRes)),u=lum(S((fc+e.yx)/uRes)); vec2 g=vec2(r-l,u-d); vec2 t=vec2(-g.y,g.x); float m=length(t); float a=tn(vec3(fc/uRes.y*2.6,uSeed*9.+uTime*.03))*TAU*1.6; vec2 w=vec2(cos(a),sin(a)); if(dot(t,w)<0.) t=-t; return normalize(mix(w,t/max(m,1e-4),smoothstep(.015,.12,m))+1e-5); }
float glyph(int n,vec2 p){ p=floor(p*vec2(4.,-4.)*1.15+2.5); if(p.x<0.||p.x>4.||p.y<0.||p.y>4.) return 0.; int a=int(p.x+5.*p.y); return float((n>>a)&1); }
vec3 paint(vec2 fc){
  vec2 px=1./uRes; float st=floor(uTime*8.);
  if(uStyle==1){ // Arles, 1889: line integral convolution, lit as impasto
    vec2 a=fc,b=fc; vec3 c=S(fc*px); float n=h21(floor(fc/(1.7*U))),m=tn(vec3(fc/(5.*U),3.)),w=1.; for(int i=1;i<=8;i++){ float k=1.-float(i)/9.; a+=flow(a)*2.6*U; b-=flow(b)*2.6*U; c+=(S(a*px)+S(b*px))*k; n+=(h21(floor(a/(1.7*U)))+h21(floor(b/(1.7*U))))*k; m+=(tn(vec3(a/(5.*U),3.))+tn(vec3(b/(5.*U),3.)))*k; w+=2.*k; } c/=w; n/=w; m/=w; float h=(n-.5)*1.6+(m-.5)*2.2; vec2 g=vec2(dFdx(h),dFdy(h)); c=satu(c,1.55)*(1.+h*.75); c+=(pal(.5)*.12+c*.7)*clamp(dot(g,vec2(-1.,1.))*1.9,-.45,.6); return c*1.08; }
  if(uStyle==2){ // La Grande Jatte: optical mixing
    vec3 c=satu(S(fc*px),1.2)*.45+uKeys[1]*.05; for(int l=0;l<3;l++){ float s=(9.-2.*float(l))*U; vec2 q=rot(.4+float(l)*1.1)*fc/s,g=floor(q); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 o=g+vec2(i,j); vec3 h=h33(vec3(o,float(l)+1.)); vec2 ce=o+.5+(h.xy-.5)*.7; float r=.32+.24*h.z; float d=length(q-ce); if(d<r+.1){ vec3 k=S((ce*s*rot(.4+float(l)*1.1))*px); k=satu(k,1.5); k=mix(k,k.gbr,step(.86,h.x)*.55); k=mix(k,k.brg,step(.86,h.y)*.55); c=mix(c,k*(.86+.5*h.z),smoothstep(r+.05,r-.06,d)*.92); } } } return c*1.12; }
  if(uStyle==3){ // four-colour press
    vec3 pp=vec3(.98,.955,.88); vec3 c=pp; float an[4]=float[4](1.309,.262,0.,.785); vec3 ink[4]=vec3[4](vec3(.02,.62,.9),vec3(.93,.08,.5),vec3(1.,.87,.05),vec3(.07,.06,.12)); for(int i=0;i<4;i++){ float s=8.*U; mat2 R=rot(an[i]); vec2 mis=vec2(sin(float(i)*2.1+uSeed*9.),cos(float(i)*1.7))*1.6*U; vec2 q=R*(fc+mis)/s; vec2 g=floor(q)+.5; vec3 k=satu(pow(sat3(S((g*s*R)*px)),vec3(.5)),1.35); vec3 m=1.-sat3(k); float K=min(m.r,min(m.g,m.b)); float v=i==3?K*K:sat((i==0?m.r:i==1?m.g:m.b)-K*.55); float r=sqrt(v)*.76; float d=length(q-g); c*=mix(vec3(1),ink[i],smoothstep(r+.09,r-.09,d)*step(.02,v)); } return pow(c,vec3(1.45))*1.12; }
  if(uStyle==4){ // floating world: flat washes, keyline, wood grain
    vec2 w=(tn4(vec3(fc/(60.*U),1.)).xy-.5)*5.*U; vec2 q=fc+w; vec3 c=vec3(0); for(int i=0;i<8;i++){ float a=float(i)*.785; c+=S((q+vec2(cos(a),sin(a))*4.*U)*px); } c/=8.; float l=pow(sat(lum(c)),.6); float gr=tn(vec3(fc.x/(3.*U)*.25,fc.y/(90.*U),2.))*.5+tn(vec3(fc.x/(14.*U),fc.y/(300.*U),5.)); float L=floor(l*5.+(gr-.75)*.5)/5.+.17; L=max(L,.1); vec3 k=c/max(lum(c),.02)*pow(L,1.7); k=mix(k,pal(L*.5+.02),.42); float e=0.; for(int i=0;i<4;i++){ float a=float(i)*1.571; vec2 o=vec2(cos(a),sin(a))*2.2*U; e+=abs(lum(S((q+o)*px))-lum(S((q-o)*px))); } k=mix(k,uKeys[0]*.35+.01,smoothstep(.22,.5,e)); k*=.86+.16*gr; float pa=tn(vec3(fc/(2.*U),7.)); return mix(k,vec3(.95,.9,.78),.08)*(.93+.1*pa)*1.1; }
  if(uStyle==5){ // leaded glass
    float s=34.*U; vec2 q=fc/s,g=floor(q); float a=9.,b=9.; vec2 id=g,ce=g; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 h=g+vec2(i,j); vec2 o=h+.5+.4*sin(h22(h)*TAU+uTime*.2); float d=dot(o-q,o-q); if(d<a){b=a;a=d;id=h;ce=o;} else b=min(b,d); } float e=sqrt(b)-sqrt(a); vec3 c=vec3(0); for(int i=0;i<4;i++) c+=S((ce+vec2(float(i&1)-.5,float(i>>1)-.5)*.45)*s*px); c=satu(c*.25,1.75); float n=tn(vec3(q*3.,h21(id)*9.)); c*=.75+.75*n; c+=c*pow(sat(1.-length(q-ce+vec2(.2,-.2))*1.6),3.)*.9; float l=smoothstep(.05,.11,e); float hi=smoothstep(.02,.05,e)*smoothstep(.1,.05,e); return c*l*1.35+pal(.45)*hi*.05*(1.+2.*n)+uKeys[0]*.04; }
  if(uStyle==6){ // plastic bricks
    float s=18.*U; vec2 q=fc/s,g=floor(q),f=fract(q)-.5; vec3 c=S((g+.5)*s*px); c=satu(c,1.35); float l=lum(c); c*=(floor(pow(l,.6)*7.+.5)/7.+.05)/max(pow(l,.6),.05); vec2 L=normalize(vec2(-1.,1.)); float r=length(f); float st1=smoothstep(.33,.3,r); float ri=smoothstep(.36,.32,r)*smoothstep(.24,.3,r); vec3 k=c*.92; k*=1.-.42*smoothstep(.42,.3,length(f-L*-.09))*(1.-st1); k=mix(k,c*1.04,st1); k+=ri*dot(f/max(r,1e-3),L)*(.18+c*.5); float ed=max(abs(f.x),abs(f.y)); k*=1.-.45*smoothstep(.455,.5,ed); k+=(.05+c*.25)*smoothstep(.42,.47,max(f.y,-f.x))*smoothstep(.5,.47,ed); k+=pal(.5)*pow(sat(1.-length(f-L*.15)*5.),3.)*.35; return k; }
  if(uStyle==7){ // jumper
    vec2 s=vec2(15.,12.5)*U; vec2 q=fc/s; float i=floor(q.x),x=fract(q.x)-.5; float y=q.y-abs(x)*1.25; float j=floor(y),v=fract(y)-.5; vec3 c=satu(S(vec2(i+.5,j+.9)*s*px),1.3); float a=abs(x); float ac=(a-.25)*4.; float pr=sqrt(sat(1.-ac*ac*.82)); float en=sqrt(sat(1.-v*v*2.6)); float tw=.5+.5*sin((v*1.4+ac*.55*1.)*15.); float fz=h21(floor(fc/(1.2*U))); c=c*(.2+.95*pr*en)*(.82+.24*tw)*(.92+.16*fz)+.012*pr; return c*1.18; }
  if(uStyle==8){ // neon
    float e=0.; vec2 g=vec2(0); vec3 c=S(fc*px); for(int k=1;k<=2;k++){ float r=float(k)*1.3*U; vec3 a=S((fc+vec2(r,0))*px)-S((fc-vec2(r,0))*px),b=S((fc+vec2(0,r))*px)-S((fc-vec2(0,r))*px); float ma=sqrt(dot(a,a)+dot(b,b)); e+=ma*(k==1?1.:.6); g+=vec2(lum(a),lum(b)); } float an=atan(g.y,g.x)/TAU; vec3 k=pal(fract(an+uTime*.08+lum(c)*.4)*.6+.2); float ed=smoothstep(.12,.8,e); return c*.10+uKeys[1]*.05+k*ed*(1.5+2.*uKick)+k*pow(ed,5.)*.8; }
  if(uStyle==9){ // terminal
    vec2 s=vec2(9.,13.)*U; vec2 q=fc/s,g=floor(q),f=fract(q)-.5; vec3 c=S((g+.5)*s*px); float l=pow(sat(lum(c)*1.15),.6); int n[9]=int[9](0,4096,65600,163153,332772,15255086,23385164,13199452,11512810); int k=int(clamp(l*9.,0.,8.)); float h=h11(g.x+3.); float rain=fract(g.y/42.+uTime*(.12+.3*h)+h*9.); rain=pow(rain,5.); float on=glyph(n[k],f*vec2(1.05,1.)); return satu(c/max(lum(c),.06),1.25)*on*(.16+l*.95+rain*.9)+pal(.5)*on*pow(rain,6.)*.9+c*.07; }
  if(uStyle==10){ // Ravenna: smalti set by hand, some of it gold
    float s=13.*U; vec2 q=fc/s; float R=length(fc-uRes*.5)/s; vec2 g; { float r=floor(R),N=max(floor(TAU*(r+.5)),1.),a=atan(fc.y-uRes.y*.5,fc.x-uRes.x*.5)/TAU+.5; float k=floor(a*N+h11(r)*.0); vec2 f=vec2(fract(a*N)-.5,fract(R)-.5); g=vec2(k,r); float an=((k+.5)/N-.5)*TAU; vec2 ce=uRes*.5+vec2(cos(an),sin(an))*(r+.5)*s; vec3 h=h33(vec3(g,2.)); f=rot((h.x-.5)*.25)*f*(1.05+.12*h.y); vec3 c=satu(S(ce*px),1.4)*(.72+.6*h.z); float d=max(abs(f.x),abs(f.y)); float t=smoothstep(.47,.41,d); bool go=h.y>.87; vec2 ti=(h.xy-.5)*1.4+f*.5; float sp=pow(sat(1.-length(ti-vec2(sin(uTime*.7+h.z*6.),cos(uTime*.6+h.z*5.))*.5)),6.); if(go) c=mix(c,vec3(1.,.68,.2)*(.35+lum(c)),.7); c=c*(1.+(f.y-f.x)*.28)+(go?vec3(1.,.8,.4):pal(.5))*sp*(go?1.8:.6)*(1.+uKick); return mix(uKeys[0]*.12+.02,c,t)*1.12; } }
  // watercolour: pigment pools at the tide line
  { vec2 w=(tn4(vec3(fc/(46.*U),uTime*.05)).xy-.5)*26.*U+(tn4(vec3(fc/(11.*U),4.)).xy-.5)*7.*U; vec3 c=vec3(0); for(int i=0;i<10;i++){ float a=float(i)*2.4,r=sqrt(float(i)+.5)*3.2*U; c+=S((fc+w+vec2(cos(a),sin(a))*r)*px); } c*=.1; float l=pow(sat(lum(c)),.55),q=l*4.5+(tn(vec3(fc/(30.*U),8.))-.5)*.9; float f=fract(q); float W=(floor(q)+smoothstep(.0,1.,f)*.55+.25)/4.5; float ti=exp(-f*13.)*.36; vec3 k=satu(c/max(lum(c),.04),1.7)*pow(W,1.6); vec3 pa=vec3(.985,.97,.93); float gr=tn(vec3(fc/(1.8*U),2.))*.6+tn(vec3(fc/(4.*U),6.))*.4; k=1.-(1.-sat3(k))*(.93-.2*(gr-.5)); k=mix(k,pa,.07+.28*smoothstep(.6,.97,l)); k*=1.-ti*(1.-l*.6); vec2 e=abs(fc*px-.5)*2.; float bo=smoothstep(1.,.93,max(e.x,e.y)+.05*(tn(vec3(fc/(40.*U),1.))-.5)); return mix(pa,k,bo)*(.95+.09*gr)*.98; }
}
void main(){
  U=max(uRes.y/1080.,.5); vec4 o=texture(uX,vUv); vec2 p=(vUv*2.-1.)*vec2(uRes.x/uRes.y,1.); float R=uReveal*2.9,d=length(p)+.12*(tn(vec3(p*4.,uSeed*9.))-.5); float k=smoothstep(R,R-.05,d); if(k<=0.){ outColor=o; } else outColor=vec4(mix(o.rgb,paint(gl_FragCoord.xy),k),o.a);
  if(!finite(outColor)) outColor=vec4(0,0,0,o.a); outColor.rgb=min(outColor.rgb,1e3);
  if(uReveal<1.) outColor.rgb+=pal(.55)*exp(-abs(d-R)*22.)*2.2*(1.-uReveal);
#ifdef STEREO
  vec4 z=textureLod(uS,vUv,0.); outDepth=vec4(mix(z.r/max(z.g,1e-4),zs.r/max(zs.g,1e-4),zs.g>0.?k:0.),1,0,1);
#endif
}

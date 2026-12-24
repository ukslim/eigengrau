#include frag
// Sixteen ways to leave. uX = outgoing, uY = incoming, uM = progress 0..1
uniform sampler2D uX,uY,uFieldB; uniform float uM,uTs; uniform int uType;
vec2 asp(){ return vec2(uRes.x/uRes.y,1.); }
vec4 A(vec2 u){ return texture(uX,abs(mod(u+1.,2.)-1.)); } vec4 B(vec2 u){ return texture(uY,abs(mod(u+1.,2.)-1.)); }
vec4 edge(float k,float v,float w){ // threshold dissolve with a burning rim
  float t=mix(-w,1.+w,k); float m=smoothstep(t-w*.25,t+w*.25,v); float rim=exp(-abs(v-t)/w*3.)*smoothstep(0.,.08,k)*smoothstep(1.,.92,k); vec4 c=mix(B(vUv),A(vUv),m); c.rgb+=pal(.6+v*.4)*rim*2.6; return c; }
void main(){
  vec2 u=vUv,p=(u*2.-1.)*asp(); float m=uM,s=smoothstep(0.,1.,m); vec4 c;
  if(uType==0){ float l=lum(A(u).rgb); float k=smoothstep(0.,1.,clamp(m*2.-(l/(1.+l)),0.,1.)); c=mix(A(u),B(u),k); }                         // luma crossfade
  else if(uType==1){ float f=field(p*.2+.5).x*.8+.2*n2(p*9.); c=edge(m,f,.12); }                                                              // eaten by the simulation
  else if(uType==2){ float d=1.-A(u).a; c=edge(1.-m,d*.85+.15*n2(p*14.),.14); c=mix(A(u),c,1.); float t=mix(1.14,-.14,m); float k=smoothstep(t-.04,t+.04,d*.85+.15*n2(p*14.)); vec3 r=pal(.6)*exp(-abs(d*.85+.15*n2(p*14.)-t)*22.)*2.5*smoothstep(0.,.1,m)*smoothstep(1.,.9,m); c=mix(A(u),B(u),k); c.rgb+=r; } // depth swallow, far to near
  else if(uType==3){ float col=floor(u.x*90.); float d=max(0.,m*1.9-h11(col+uTs)*.35-.35*n2(vec2(col*.07,2.))); d=d*d*1.4; vec2 q=vec2(u.x,u.y+d); c=q.y>1.?B(u):A(q); if(q.y<=1.) c.rgb*=1.+d*.6; }                              // the DOOM melt
  else if(uType==4){ // voronoi shatter
    vec2 q=p*4.,g=floor(q); float bd=9.,b2=9.; vec2 id=vec2(0),ce=vec2(0); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 h=g+vec2(i,j); vec2 o=h+h22(h+uTs); float d=length(q-o); if(d<bd){b2=bd;bd=d;id=h;ce=o;} else b2=min(b2,d); }
    float dl=length(ce/4.)*.35+h21(id)*.25; float k=sat((m-dl*.62)*2.6); vec2 e=(p-ce/4.); e=rot(k*k*(h21(id+3.)-.5)*5.)*e*(1.+k*k*2.5)+ce/4.; e.y+=k*k*1.6; e.x+=k*k*(h21(id+5.)-.5); vec4 a=A(e/asp()*.5+.5); float vis=1.-smoothstep(.65,1.,k); float rim=smoothstep(.07,.0,b2-bd)*sat(k*8.)*vis; c=mix(B(u),a*(1.+rim*2.),vis); c.rgb+=pal(.7+h21(id))*rim*1.2; }
  else if(uType==5){ // zoom blur dive
    float k=m*m*(3.-2.*m); vec4 a=vec4(0),b=vec4(0); float j=blue(gl_FragCoord.xy).x; for(int i=0;i<12;i++){ float t=(float(i)+j)/12.; a+=A(.5+(u-.5)*mix(1.,mix(1.,.12,k),.35+.65*t)); b+=B(.5+(u-.5)*mix(1.,mix(2.6,1.,k),.35+.65*t)); } c=mix(a,b,smoothstep(.35,.65,m))/12.; c.rgb*=1.+2.2*exp(-abs(m-.5)*14.); }
  else if(uType==6){ // drain: swirl into a point then out
    float r=length(p); float k=sin(m*PI); float a=k*k*7.*exp(-r*1.3); vec2 q=rot(a*(m<.5?1.:-1.))*p*(1.+k*k*2.*exp(-r*2.)); vec2 v=q/asp()*.5+.5; c=mix(A(v),B(v),smoothstep(.42,.58,m)); c.rgb*=1.-.75*k*k*exp(-r*r*14.); c.rgb+=pal(.6)*k*k*exp(-abs(r-.16*k)*30.)*1.5; }
  else if(uType==7){ // hex flip
    vec2 z=vec2(1.,1.7320508)*.17; vec2 a=mod(p,z)-z*.5,b=mod(p-z*.5,z)-z*.5; vec2 g=dot(a,a)<dot(b,b)?a:b,ce=p-g; float dl=length(ce)*.32+.18*h21(floor(ce*50.)); float k=sat((m-dl*.55)*2.8); float ca=cos(k*PI); vec2 q=ce+vec2(g.x/max(abs(ca),.02),g.y); bool ou=abs(g.x)>z.x*.5*abs(ca)+.002; vec2 v=(k<.5?q:q)/asp()*.5+.5; c=k<=0.?A(u):k>=1.?B(u):ou?vec4(0):(k<.5?A(v):B(v))*(.35+.65*abs(ca)+1.2*pow(1.-abs(ca),2.)); }
  else if(uType==8){ // glitch
    float q=floor(uM*22.); float amp=sin(m*PI); vec2 bl=floor(u*vec2(14.,26.)*(1.+mod(q,3.))); float r=h21(bl+q); float sh=step(1.-amp*.65,r)*(h21(bl+q+9.)-.5)*.35; float ln=(h21(vec2(floor(u.y*uRes.y/3./fine(1440.)),q))-.5)*.025*amp; vec2 v=u+vec2(sh+ln,0); float k=step(h21(bl*.5+3.),smoothstep(.15,.85,m)); vec4 a=mix(A(v),B(v),k),d=mix(A(v+vec2(.012*amp,0)),B(v+vec2(.012*amp,0)),k),e=mix(A(v-vec2(.012*amp,0)),B(v-vec2(.012*amp,0)),k); c=vec4(d.r,a.g,e.b,a.a); }
  else if(uType==9){ // datamosh: incoming brightness drags outgoing pixels
    vec4 b=B(u); float e=.006; vec2 g=vec2(lum(B(u+vec2(e,0)).rgb)-lum(B(u-vec2(e,0)).rgb),lum(B(u+vec2(0,e)).rgb)-lum(B(u-vec2(0,e)).rgb)); g/=1.+length(g); vec2 bl=floor(u*vec2(48.,27.))/vec2(48.,27.); vec2 bg=vec2(n2(bl*7.+m),n2(bl*7.+9.-m))-.5; vec4 a=A(u+g*.35*s+bg*.22*s); c=mix(a,b,smoothstep(.45,.95,m+(h21(bl+2.)-.5)*.3)); }
  else if(uType==10){ // iris polygon with spin
    float N=3.+floor(uTs*5.); float a=atan(p.y,p.x)+s*2.,r=length(p); float sg=TAU/N; float d=r*cos(mod(a,sg)-sg*.5)/cos(sg*.5)*.8; float R=s*s*2.3; float k=smoothstep(.006,-.006,d-R); vec2 q=p*mix(1.6,1.,s); c=mix(A(u+p*.06*s),B(q/asp()*.5+.5),k); c.rgb+=pal(.6+a*.1)*exp(-abs(d-R)*26.)*2.2*smoothstep(1.,.8,m)*smoothstep(0.,.05,m); }
  else if(uType==11){ // ink in water
    float t=0.; vec2 q=p; for(int i=0;i<4;i++){ q+=.22*(tn4(vec3(q*2.2,uTs*9.+m*.6)).xy-.5)*m*2.; } float f=fbm(vec3(q*1.6,uTs*7.)); float k=smoothstep(.0,.16,m*1.25-f-.05*length(p)*.6); vec2 d=(q-p)/asp()*.5; c=mix(A(u+d*.7),B(u+d*(1.-m)),k); c.rgb*=1.-.45*exp(-abs(k-.5)*7.)*step(.01,k)*step(k,.99); }
  else if(uType==12){ // white-out on the drop
    float k=step(.5,m); c=mix(A(.5+(u-.5)*(1.-.12*m*m)),B(.5+(u-.5)*(1.-.1*(1.-m))),k); c.rgb+=uKeys[2]*(m<.5?pow(m*2.,6.)*2.5:3.5*exp(-(m-.5)*11.)); }
  else if(uType==13){ // phosphor curtain: spectral sort columns
    float k=smoothstep(0.,.5,m)*smoothstep(1.,.5,m); float x=floor(u.x*uRes.x/2./fine(1440.)); float o=pow(h11(x+uTs),2.)*k; vec2 v=vec2(u.x,mix(u.y,floor(u.y*(3.+h11(x)*9.))/(3.+h11(x)*9.),smoothstep(.0,.6,k*1.4-h11(x*.37)*.5))); c=mix(A(v),B(v),smoothstep(.3,.7,m+(h11(x*3.)-.5)*.3)); c.rgb*=1.+o; }
  else if(uType==14){ // log-spiral wipe
    float r=length(p)+1e-4,a=atan(p.y,p.x); float v=fract(a/TAU*2.+log(r)*.55+uTs); c=edge(m,v*.75+.25*sat(r*.5),.07); }
  else { // radial feedback bloom through sparks
    float l=lum(B(u).rgb); float k=sat(m*2.2-1.2+l*1.4*m); c=mix(A(.5+(u-.5)*(1.-.25*m)),B(u),smoothstep(0.,1.,k)); }
  outColor=clean(c);
}

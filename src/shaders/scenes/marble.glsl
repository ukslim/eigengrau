#include frag
// Ebru: ink on water. Every drop pushes everything before it aside; every comb drags it. Solved backwards, exactly.
vec3 inks(float k){ float h=h11(k*1.7+uSeed*9.); return h<.17?pal(.02)*.8:h<.4?pal(.5)*1.02:pal(.16+fract(k*.618+uSeed)*.6)*1.05; }
vec3 trace(vec2 p,out float ed){
  float now=uFlow*1.9+16.; float N=52.; float top=floor(now); ed=1.; 
  for(float j=0.;j<N;j+=1.){ float i=top-j; if(i<0.) break; float a=now-i; float g=1.-exp(-a*1.15); vec3 h=h33(vec3(i,uSeed*91.,4.)); float blk=floor(i/13.),ph=mod(i,13.); 
    if(ph<8.){ vec3 b=h33(vec3(blk,uSeed*17.,floor(ph/4.)*step(.5,uA.x)+1.)); vec2 c=(uB.x<.5?(b.xy-.5):(h.xy-.5)*.9)*vec2(2.3,1.35); float r=(uB.x<.5?mix(.26,.5,h.z):mix(.14,.4,h.z))*g; vec2 d=p-c; float l=length(d); if(l<r){ ed=smoothstep(0.,.018,r-l); return inks(i); } p=c+d*sqrt(max(1.-r*r/(l*l),0.)); }
    else { vec3 b=h33(vec3(blk,ph,uSeed*23.)); float an=(floor(b.x*4.)*.25+.125*step(.6,uA.y))*PI; if(ph>8.5&&b.z>.5) an+=PI*.5; vec2 m=vec2(cos(an),sin(an)),n=vec2(-m.y,m.x); float s=dot(p,n); 
      if(uA.z<.4||ph<9.5){ float sp=mix(.16,.34,b.y); float k=abs(mod(s+sp*b.z,sp*2.)-sp); float alt=mod(floor((s+sp*b.z)/(sp*2.)),2.)*2.-1.; if(uB.y<.5) alt=1.; p-=m*alt*g*.34*pow(.006,abs(k-sp*.5)/sp*.75); } // comb
      else if(ph<11.5){ float s2=s*mix(5.,12.,b.y); p+=m*sin(s2+b.z*6.)*.11*g; }                                                            // wave
      else { vec2 c=(b.yz-.5)*vec2(2.,1.1); vec2 d=p-c; float l=length(d); p=c+rot(g*2.3*exp(-abs(l-.28)*5.)*(b.x>.5?1.:-1.))*d; } }                 // whirl
  } float w=dot(p,normalize(uA.wz-.5+1e-3)); return mix(pal(.5),inks(floor(w*3.+99.)),.55); }
vec4 render(vec2 p){
  p*=mix(.55,1.05,.5+.5*cos(uTime*.11+uA.w*6.)); p=rot(.25*sin(uTime*.06)+uA.y*3.)*p+.25*vec2(sin(uTime*.08),cos(uTime*.07))+uPtr*.1; p+=.012*(tn4(vec3(p*2.5,uTime*.12)).xy-.5)*2.; float px=1./uRes.y; vec3 c=vec3(0); float ed=0.,e; for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*px; c+=trace(p+o,e); ed+=e; } c*=.25; ed*=.25;
  c*=.84+.16*ed; float g=tn(vec3(p*90.,1.))*.5+tn(vec3(p*210.,2.))*.5; c*=.95+.1*g; float sh=tn(vec3(p*1.4+uTime*.05,uTime*.07)); c*=.9+.25*sh; sS=.25-.5*sh; /* the sheet lies on slow water */ c+=pal(.5)*pow(sh,10.)*3.*(.5+uKick); return vec4(c,1.); }
#include scenefoot

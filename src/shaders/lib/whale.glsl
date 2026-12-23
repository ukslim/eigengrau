// A whale. Nose toward +z, about four units long; returns (distance, belly 0..1)
vec2 whale(vec3 p,float t){
  float k=smoothstep(.8,-2.4,p.z); p.y-=.42*k*k*sin(t)+.07*sin(t+1.3); p.x-=.12*k*sin(t*.31);
  float b=ellip(p-vec3(0,0,.55),vec3(.56,.52,1.6)); b=smin(b,ellip(p-vec3(0,-.12,1.15),vec3(.46,.4,.95)),.3);
  float h=sat((.3-p.z)/2.5); b=smin(b,length(p-vec3(0,0,clamp(p.z,-2.2,.3)))-mix(.46,.065,pow(h,.8)),.25);
  vec3 q=p; q.x=abs(q.x); 
  vec3 f=q-vec3(.44,-.2,.75); f.xy*=rot(-.55-.28*sin(t*.5)); f.xz*=rot(.55); float d=ellip(f-vec3(.5,0,0),vec3(.62,.055,.2));   // pectorals
  vec3 u=q-vec3(.0,.02,-2.25); u.xz*=rot(.5); d=min(d,ellip(u-vec3(.38,0,0),vec3(.5,.05,.2)));                                     // flukes
  d=min(d,ellip(p-vec3(0,.42,-.75),vec3(.035,.17,.2)));
  float be=smoothstep(.0,-.28,p.y+.06*sin(p.z*3.)); b+=.012*be*smoothstep(-.3,.6,p.z)*sin(p.x*62.);                                 // throat grooves
  return vec2(smin(b,d,.12)*.8,be*step(b,d+.05)); }

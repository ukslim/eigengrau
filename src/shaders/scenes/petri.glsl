#include frag
// The naked field, lit five different ways.
vec3 env(vec3 r){ // softbox studio
  float a=atan(r.x,r.z)/TAU; float s=smoothstep(.1,.0,abs(fract(a*3.+uTime*.03)-.5)-.12)*smoothstep(-.2,.5,r.y);
  return pal(r.y*.35+.45+a)*(.25+.5*sat(r.y+.4))+uKeys[2]*s*2.2+uKeys[3]*pow(sat(dot(r,normalize(vec3(-.6,.3,.5)))),24.)*5.;
}
vec4 render(vec2 p){
  int mode=int(uA.x*4.99);
  float z=mix(.34,.14,uA.y)*(1.+.25*sin(uTime*.13)); 
  vec2 q=rot(uTime*.03*(uA.z-.5)*2.)*p;
  q+=.05*vec2(sin(q.y*2.+uTime*.3),cos(q.x*2.+uTime*.23))*uA.w;
  vec2 u=q*z+vec2(uTime*.007,uTime*.005)+uSeed;
  vec4 f=field(u); f.zw=mix(f.zw,textureLod(uField,u,2.).zw*2.,.35);
  vec3 n=normalize(vec3(-f.zw*3.2,.5)), v=normalize(vec3(p*.35,-1.6)); vec3 r=reflect(v,n);
  sS=.1-.25*textureLod(uField,u,2.).x; vec3 c; float a=sat(f.x*1.3);
  vec3 L=normalize(vec3(sin(uTime*.4)*.8,cos(uTime*.31)*.8,.7));
  float dif=sat(dot(n,L)), sp=pow(sat(dot(reflect(-L,n),-v)),40.);
  if(mode==0){ // liquid chrome
    c=env(r)*mix(.75,1.25,f.x); c*=mix(vec3(1),film(sat(n.z),1.5+f.y*1.5+uTime*.05)*1.4,.45); c+=sp*2.5*uKeys[2]; a=1.;
  } else if(mode==1){ // topographic neon
    float lv=f.x*9.-uTime*.35; float w=fwidth(lv)*fine(1440.)+1e-3; float l=smoothstep(1.6,0.,abs(fract(lv+.5)-.5)/w)*sat(1.6-w*1.2);
    c=pal(f.x*.55+.15+floor(lv+.5)*.09)*l*(1.6+2.*uKick)+uKeys[0]*.35+pal(f.y*.4+.1)*f.x*f.x*.1; a=max(l,f.x*.3);
  } else if(mode==2){ // stained tissue under a microscope
    vec3 t=pal(.12+f.x*.45+f.y*.22); c=t*(.25+.95*dif)+sp*.8; c+=uKeys[3]*smoothstep(.12,.5,length(f.zw))*.55; c*=.45+.7*f.x+.25*uKick*f.x;
    c*=smoothstep(1.9,.5,length(p));
  } else if(mode==3){ // backlit gel, dispersion by offset lookups
    vec2 d=f.zw*.035+p*.004; vec3 k=vec3(field(u+d).x,field(u).x,field(u-d).x);
    c=mix(pal(.05+.12*f.y),pal(.5+.2*f.y),k)*k*k*2.; c+=pal(.8)*pow(1.-n.z,2.)*1.2; c+=sp*1.6;
  } else { // heat + embossed gold leaf
    c=pal(f.x*.8+f.y*.3+uTime*.02); c=c*c*1.6*(.35+dif*.9); c+=sp*vec3(1.6,1.2,.7);
  }
  return vec4(c,a);
}
#include scenefoot

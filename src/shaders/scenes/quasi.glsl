#include frag
// Quasicrystals: N standing waves, the forbidden symmetries of Shechtman. Shares a bed with classic plasma.
float W(vec2 p,float N,float ph){ float s=0.; for(float i=0.;i<N;i++){ float a=i*PI/N; s+=cos(dot(p,vec2(cos(a),sin(a)))+ph*(1.+.13*i)); } return s/N; }
// the same waves on a log-polar cylinder: angular frequencies are integers, so it closes without a seam
float Wp(vec2 p,float N,float z,float ph){ float s=0.; for(float i=0.;i<N;i++){ float a=i*PI/N+.2; s+=cos(p.x*cos(a)*z+p.y*floor(sin(a)*z+.5)+ph*(1.+.13*i)); } return s/N; }
float H(vec2 p){
  float N=5.+floor(uA.x*5.); float z=26.*mix(.6,1.6,uA.y)*(1.+.35*sin(uTime*.11));
  p+=.12*uA.z*vec2(sin(p.y*3.+uTime*.6),cos(p.x*3.+uTime*.5));
  float q; if(uB.x>.55) q=Wp(vec2(log(length(p)+.03)-uFlow*.14,atan(p.y,p.x)),N,floor(mix(9.,20.,uA.y)),uTime*.9); else q=W(p*z,N,uTime*.9); float pl=(sin(p.x*5.+uTime)+sin(p.y*4.-uTime*1.3)+sin((p.x+p.y)*3.+uTime*.7)+sin(length(p+.5*vec2(sin(uTime*.3),cos(uTime*.4)))*9.-uTime))*.25;
  return q*.75+pl*mix(.15,.55,uA.w);
}
vec4 render(vec2 p){
  float h=H(p), e=.004; sS=.1-.35*h; vec2 g=vec2(H(p+vec2(e,0))-h,H(p+vec2(0,e))-h)/e; vec3 n=normalize(vec3(-g*.09,1.)); 
  float lv=h*mix(2.5,5.,uB.y)+uTime*.12; float f=field(p*.4+n.xy*.12).x;
  vec3 c=pal(lv*.33+f*.18*uFieldAmt); 
  vec3 L=normalize(vec3(sin(uTime*.5),cos(uTime*.37),.8)); float d=sat(dot(n,L)), sp=pow(sat(dot(reflect(vec3(0,0,-1),n),L)),26.);
  c*=.25+1.1*d; c+=sp*uKeys[2]*1.1; float w=fwidth(lv)*fine(1440.); float ln=smoothstep(2.*w,0.,abs(fract(lv)-.5)); c+=ln*pal(lv*.33+.5)*(.35+2.2*uKick)*step(.35,uB.z);
  c*=.55+.6*smoothstep(-.6,.6,h);
  return vec4(c,sat(h*1.2+.5));
}
#include scenefoot

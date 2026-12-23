#include simhead
// Wave equation with moving emitters: a ripple tank. r=height g=previous b=energy
void main(){
  vec2 px=1./vec2(textureSize(uState,0));
  if(uInit>.5){ outColor=vec4(0); return; }
  vec4 c=texture(uState,vUv);
  float l=(texture(uState,vUv+vec2(px.x,0)).r+texture(uState,vUv-vec2(px.x,0)).r+texture(uState,vUv+vec2(0,px.y)).r+texture(uState,vUv-vec2(0,px.y)).r)*.2
         +(texture(uState,vUv+px).r+texture(uState,vUv-px).r+texture(uState,vUv+vec2(px.x,-px.y)).r+texture(uState,vUv+vec2(-px.x,px.y)).r)*.05-c.r;
  float h=2.*c.r-c.g+uK.x*l; h*=uK.y;
  for(int i=0;i<5;i++){
    float a=float(i)*TAU/5.+uFrame*.0011*uK.z; vec2 e=.5+.27*vec2(cos(a),sin(a*uK.w));
    vec2 q=abs(fract(vUv-e+.5)-.5); h+=.05*sin(uFrame*(.11+.017*float(i)))*exp(-dot(q,q)*9000.);
  }
  vec2 q=abs(fract(vUv-h22(vec2(floor(uBeat),uSeed+1.))+.5)-.5);
  h+=.22*uKick*exp(-dot(q,q)*2500.);
  outColor=vec4(clamp(h,-2.,2.),c.r,mix(c.b,abs(h),.05),0);
  outColor=clean(outColor);
}

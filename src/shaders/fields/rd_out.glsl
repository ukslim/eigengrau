#include simhead
float v(vec2 u){ return smoothstep(.05,.42,state(u).g); }
void main(){
  vec2 px=1./vec2(textureSize(uState,0));
  float c=v(vUv), a=(v(vUv+px*vec2(.7,.3))+v(vUv-px*vec2(.7,.3))+v(vUv+px*vec2(-.3,.7))+v(vUv-px*vec2(-.3,.7)))*.25;
  c=mix(c,a,.6);
  outColor=vec4(c,state(vUv).r, v(vUv+vec2(px.x,0))-v(vUv-vec2(px.x,0)), v(vUv+vec2(0,px.y))-v(vUv-vec2(0,px.y)));
  outColor=clean(outColor);
}

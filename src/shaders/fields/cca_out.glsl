#include simhead
vec2 ph(vec2 u){ return texture(uState,u).gb; }
void main(){
  vec2 px=1./vec2(textureSize(uState,0));
  vec2 p=(ph(vUv)*2.+ph(vUv+px*vec2(1,0))+ph(vUv-px*vec2(1,0))+ph(vUv+px*vec2(0,1))+ph(vUv-px*vec2(0,1)))/6.;
  vec2 gx=ph(vUv+vec2(px.x,0))-ph(vUv-vec2(px.x,0)), gy=ph(vUv+vec2(0,px.y))-ph(vUv-vec2(0,px.y));
  outColor=vec4(.5+.5*p.x, atan(p.y,p.x)/TAU+.5, gx.x*.5, gy.x*.5);
  outColor=clean(outColor);
}

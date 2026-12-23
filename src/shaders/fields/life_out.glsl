#include simhead
float v(ivec2 c){ ivec2 s=textureSize(uState,0); return texelFetch(uState,(c+s)%s,0).g; }
void main(){
  vec2 sz=vec2(textureSize(uState,0)); vec2 g=vUv*sz; ivec2 c=ivec2(g);
  vec2 f=abs(fract(g)-.5); float h=v(c);
  float tile=smoothstep(.5,.38,max(f.x,f.y));
  outColor=vec4(h*mix(.55,1.,tile), texelFetch(uState,c,0).b, (v(c+ivec2(1,0))-v(c-ivec2(1,0)))*.5, (v(c+ivec2(0,1))-v(c-ivec2(0,1)))*.5);
  outColor=clean(outColor);
}

#include simhead
float v(vec2 u){ vec4 s=texture(uState,u); return s.r*.75+s.g*.25; }
void main(){ vec2 px=1./vec2(textureSize(uState,0)); outColor=vec4(v(vUv),texture(uState,vUv).g,v(vUv+vec2(px.x,0))-v(vUv-vec2(px.x,0)),v(vUv+vec2(0,px.y))-v(vUv-vec2(0,px.y))); outColor=clean(outColor); }

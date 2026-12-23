#include simhead
float v(vec2 u){ return sat(textureLod(uState,u,.5).r*.75+.5); }
void main(){ vec2 px=1./vec2(textureSize(uState,0)); outColor=vec4(v(vUv),textureLod(uState,vUv,1.).g,v(vUv+vec2(px.x,0))-v(vUv-vec2(px.x,0)),v(vUv+vec2(0,px.y))-v(vUv-vec2(0,px.y))); outColor=clean(outColor); }

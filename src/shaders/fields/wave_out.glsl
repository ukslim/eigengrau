#include simhead
float v(vec2 u){ return state(u).r*1.6; }
void main(){ vec2 px=1./vec2(textureSize(uState,0)); outColor=vec4(sat(.5+v(vUv)),sat(state(vUv).b*4.),v(vUv+vec2(px.x,0))-v(vUv-vec2(px.x,0)),v(vUv+vec2(0,px.y))-v(vUv-vec2(0,px.y))); outColor=clean(outColor); }

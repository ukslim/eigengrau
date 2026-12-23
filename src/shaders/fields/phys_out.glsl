#include simhead
float v(vec2 u){ return 1.-exp(-texture(uState,u).r*uK.y); }
void main(){ vec2 px=1./vec2(textureSize(uState,0)); outColor=vec4(v(vUv),1.-exp(-texture(uState,vUv).g*uK.y),v(vUv+vec2(px.x,0))-v(vUv-vec2(px.x,0)),v(vUv+vec2(0,px.y))-v(vUv-vec2(0,px.y))); outColor=clean(outColor); }

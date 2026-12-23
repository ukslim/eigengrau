#include simhead
void main(){ vec2 px=1./vec2(textureSize(uState,0)); outColor=vec4(.5*(texture(uState,vUv+vec2(px.x,0)).x-texture(uState,vUv-vec2(px.x,0)).x+texture(uState,vUv+vec2(0,px.y)).y-texture(uState,vUv-vec2(0,px.y)).y)); outColor=clean(outColor); }

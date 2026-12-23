#include simhead
uniform sampler2D uDiv;
void main(){ vec2 px=1./vec2(textureSize(uState,0)); outColor=vec4((texture(uState,vUv+vec2(px.x,0)).r+texture(uState,vUv-vec2(px.x,0)).r+texture(uState,vUv+vec2(0,px.y)).r+texture(uState,vUv-vec2(0,px.y)).r-texture(uDiv,vUv).r)*.25); outColor=clean(outColor); }

#include simhead
uniform sampler2D uPrs;
void main(){ vec2 px=1./vec2(textureSize(uState,0)); vec2 v=texture(uState,vUv).xy-.5*vec2(texture(uPrs,vUv+vec2(px.x,0)).r-texture(uPrs,vUv-vec2(px.x,0)).r,texture(uPrs,vUv+vec2(0,px.y)).r-texture(uPrs,vUv-vec2(0,px.y)).r); outColor=vec4(v,0,0); outColor=clean(outColor); }

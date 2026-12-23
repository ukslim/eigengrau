#include simhead
void main(){ vec2 px=1./vec2(textureSize(uState,0));
  vec4 c=texture(uState,vUv)*.4+.15*(texture(uState,vUv+vec2(px.x,0))+texture(uState,vUv-vec2(px.x,0))+texture(uState,vUv+vec2(0,px.y))+texture(uState,vUv-vec2(0,px.y)));
  c.r=min(c.r*uK.x,30.); c.g=mix(c.g,c.r,.02); outColor=uInit>.5?vec4(0):c; outColor=clean(outColor); }

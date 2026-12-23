#include common
in vec2 vUv;
layout(location=0) out vec4 outColor;
uniform sampler2D uState;
#ifdef NO_FLOAT_LINEAR // most phones and tablets cannot filter 32-bit textures: do it by hand
vec4 state(vec2 u){ vec2 z=vec2(textureSize(uState,0)),p=u*z-.5,f=fract(p); ivec2 s=ivec2(z),i=(ivec2(floor(p))+s)%s,j=(i+1)%s; return mix(mix(texelFetch(uState,i,0),texelFetch(uState,ivec2(j.x,i.y),0),f.x),mix(texelFetch(uState,ivec2(i.x,j.y),0),texelFetch(uState,j,0),f.x),f.y); }
#else
#define state(u) texture(uState,u)
#endif
uniform float uFrame, uInit;
uniform vec4 uK, uK2;

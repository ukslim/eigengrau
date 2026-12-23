#include frag
uniform sampler2D uX,uY; uniform float uR,uSpread;
void main(){ vec2 t=uR/vec2(textureSize(uX,0)); vec3 s=texture(uX,vUv).rgb*4.; s+=2.*(texture(uX,vUv+vec2(t.x,0)).rgb+texture(uX,vUv-vec2(t.x,0)).rgb+texture(uX,vUv+vec2(0,t.y)).rgb+texture(uX,vUv-vec2(0,t.y)).rgb); s+=texture(uX,vUv+t).rgb+texture(uX,vUv-t).rgb+texture(uX,vUv+vec2(t.x,-t.y)).rgb+texture(uX,vUv+vec2(-t.x,t.y)).rgb; outColor=vec4(texture(uY,vUv).rgb+s/16.*uSpread,1); }

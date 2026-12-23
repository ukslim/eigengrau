#include frag
uniform sampler2D uX; uniform float uStep;
void main(){ vec2 t=vec2(uStep/float(textureSize(uX,0).x),0); vec3 s=vec3(0); float w=0.; for(int i=-4;i<=4;i++){ float k=exp(-abs(float(i))*.42); s+=texture(uX,vUv+t*float(i)).rgb*k; w+=k; } outColor=vec4(s/w,1); }

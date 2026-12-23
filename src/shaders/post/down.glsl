#include frag
uniform sampler2D uX; uniform float uThr;
void main(){ vec2 t=1./vec2(textureSize(uX,0)); 
  vec3 a=texture(uX,vUv+t*vec2(-1,-1)).rgb,b=texture(uX,vUv+t*vec2(1,-1)).rgb,c=texture(uX,vUv+t*vec2(-1,1)).rgb,d=texture(uX,vUv+t*vec2(1,1)).rgb,e=texture(uX,vUv).rgb,f=texture(uX,vUv+t*vec2(2,0)).rgb,g=texture(uX,vUv-t*vec2(2,0)).rgb,h=texture(uX,vUv+t*vec2(0,2)).rgb,i=texture(uX,vUv-t*vec2(0,2)).rgb;
  if(uThr>0.){ // karis average tames fireflies on the first mip
    #define K(x) x*=1./(1.+lum(x)*.35)
    K(a);K(b);K(c);K(d);K(e);K(f);K(g);K(h);K(i); }
  vec3 s=(a+b+c+d)*.125+e*.25+(f+g+h+i)*.0625; if(uThr>0.){ float l=lum(s); s*=smoothstep(uThr*.3,uThr*1.6,l)*.92+.08; } outColor=vec4(s,1); }

#include frag
// Video feedback: the previous frame, transformed, haunting this one.
uniform sampler2D uX,uPrev; uniform vec4 uF; uniform float uFb; uniform vec2 uFc; // uF=(zoom,rot,hue,curl)
#ifdef STEREO
layout(location=1) out vec4 outDepth; uniform sampler2D uXs,uPs; // when both eyes share the picture: an echo that grows is coming nearer, one that shrinks is leaving
float ds(sampler2D t,vec2 u){ vec4 z=textureLod(t,u,0.); return z.r/max(z.g,1e-4); }
#endif
vec3 hue(vec3 c,float a){ const vec3 k=vec3(.57735); float s=sin(a),q=cos(a); return max(c*q+cross(k,c)*s+k*dot(k,c)*(1.-q),0.); }
void main(){
  vec4 c=texture(uX,vUv);
#ifdef STEREO
  outDepth=vec4(ds(uXs,vUv),1,0,1);
#endif
  if(uFb<=.001){ outColor=c; return; }
  vec2 asp=vec2(uRes.x/uRes.y,1.); vec2 p=(vUv-.5)*asp-uFc; p=rot(uF.y)*p*(1.-uF.x*(1.+uKick*1.5)); 
  p+=uF.w*(tn4(vec3(p*3.,uTime*.2)).xy-.5)*.02; vec2 u=(p+uFc)/asp+.5; vec4 b=clean(texture(uPrev,1.-abs(1.-mod(u,2.)))); b.rgb=hue(b.rgb,uF.z)*.985; b.rgb=min(b.rgb,vec3(6.)); b.rgb=max(b.rgb-.003,0.);
  float k=uFb; vec3 m=max(c.rgb,b.rgb*k); outColor=clean(vec4(mix(mix(c.rgb,b.rgb,k*.55),m,.65),c.a));
#ifdef STEREO
  float lb=lum(b.rgb)*k; outDepth.r=mix(outDepth.r,1.-(1.-ds(uPs,1.-abs(1.-mod(u,2.))))*(1.+uF.x*(1.+uKick*1.5)),smoothstep(.5,.65,lb/(lb+lum(c.rgb)+1e-4)));
#endif
}

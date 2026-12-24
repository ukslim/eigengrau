#include frag
// One picture and its depth in, what one eye sees of it out. For whatever cannot be drawn twice: folded space, paint, and scenes that are all surface.
uniform sampler2D uX,uS; uniform vec2 uBias; // uS = depth * weight, weight; uBias scales and shifts the depth
vec2 fold(vec2 u){ return abs(1.-abs(1.-u)); }
void main(){
  float k=uEye*.5*uRes.y/uRes.x; const float A=-1.4,B=1.1,N=30.; float a=A,fa=1.,x=vUv.x-k*B,cut=x; // something s deep, at u, is seen at u+k*s
  for(float i=0.;i<=N;i+=1.){ // from the front to the back, until something is in the way
    float v=mix(A,B,i/N),u=vUv.x-k*v; vec4 z=textureLod(uS,fold(vec2(u,vUv.y)),0.); float f=clamp(z.r/max(z.g,1e-4)*uBias.x+uBias.y,A+.01,B-.01)-v;
    if(fa>0.&&f<=0.){ x=vUv.x-k*mix(a,v,fa/(fa-f)); if(fa-f<.4) break; x=cut=vUv.x-k*a+sign(k)*1.5/uRes.x; } // a jump is the edge of something nearer: look past it, and failing that, stretch what is behind, taken from just clear of the edge
    else if(i==N) x=cut;
    a=v; fa=f; }
  outColor=texture(uX,fold(vec2(x,vUv.y)));
}

#include simhead
// McCabe's multi-scale Turing patterns; mip levels stand in for the blurs.
float lod(vec2 u,float l){ // tent-filtered mip lookup hides the box-filter grid
  vec2 o=exp2(l)*.6/vec2(textureSize(uState,0)); float r=l*1.7; mat2 m=rot(r+uFrame*.7); vec2 a=m*o,b=m*vec2(o.x,-o.y);
  return .25*(textureLod(uState,u+a,l).r+textureLod(uState,u-a,l).r+textureLod(uState,u+b,l).r+textureLod(uState,u-b,l).r);
}
void main(){
  if(uInit>.5){ outColor=vec4(tile(vUv,64.,uSeed*41.)*2.-1.,0,0,0); return; }
  vec2 c=vUv-.5; vec2 u=(rot(uK2.x*.002)*c)*(1.-uK2.y*.0025)+.5;   // drift: pattern pours outward forever
  float v=textureLod(uState,u,0.).r, best=9., st=0.; float hue=texture(uState,u).g;
  for(int i=0;i<6;i++){
    float l=float(i)+.35+uK.w; float d=lod(u,l)-lod(u,l+1.);
    float w=1.+uK.x*sin(float(i)*1.9+uSeed*20.);
    if(abs(d)*w<best){ best=abs(d)*w; st=sign(d)*(.018+.012*float(i))*uK.y; hue=mix(hue,float(i)/5.,.04); }
  }
  v+=st*(1.+uKick*.8);
  v=v/(1.+.035*abs(v)*abs(v)*3.); v*=.992;
  outColor=vec4(clamp(v,-1.5,1.5),hue,0,0);
  outColor=clean(outColor);
}

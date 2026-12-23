#include simhead
// Rafler's SmoothLife: Conway's rules on a continuous domain. uK=(b1,b2,d1,d2) uK2=(run,dt,Ra,-)
float sig(float x,float a,float al){ return 1./(1.+exp(-(x-a)*4./al)); }
void main(){
  vec2 px=1./vec2(textureSize(uState,0));
  if(uInit>.5){ float b=step(.5,tile(vUv,26.,uSeed*41.))*step(.45,tile(vUv,6.,uSeed*11.)); outColor=vec4(b,0,0,0); return; }
  vec4 me=texture(uState,vUv);
  float Ra=uK2.z, Ri=Ra/3., m=0.,M=0.,n=0.,NN=0.; int R=int(Ra)+1;
  for(int j=-R;j<=R;j++) for(int i=-R;i<=R;i++){
    float l=length(vec2(i,j)); float wi=sat(Ri+.5-l), wo=sat(Ra+.5-l)*(1.-wi);
    if(wo+wi<=0.) continue;
    float s=texture(uState,vUv+vec2(i,j)*px).r; m+=s*wi; M+=wi; n+=s*wo; NN+=wo;
  }
  m/=M; n/=NN;
  float al=sig(m,.5,.147);
  float lo=mix(uK.x,uK.z,al), hi=mix(uK.y,uK.w,al);
  float t=sig(n,lo,.028)*(1.-sig(n,hi,.028));
  float s=clamp(me.r+uK2.y*(2.*t-1.),0.,1.);
  vec2 q=abs(fract(vUv-h22(vec2(floor(uBeat/2.),uSeed+1.))+.5)-.5);
  if(uKick>.85&&length(q)<.05) s=max(s,step(.5,tile(vUv,30.,uFrame)));
  outColor=vec4(s,max(s,me.g*.985),n,0);
  outColor=clean(outColor);
}

#include simhead
// Griffeath's cyclic cellular automaton. uK=(range, threshold, states, vonNeumann)
// r: state, gb: smoothed phase on the unit circle (turns discrete steps into BZ-like waves)
void main(){
  ivec2 sz=textureSize(uState,0), c=ivec2(gl_FragCoord.xy);
  float N=uK.z;
  if(uInit>.5){ float s=floor(h21(vec2(c)+uSeed*77.)*N); outColor=vec4(s,cos(TAU*s/N),sin(TAU*s/N),0); return; }
  vec4 me=texelFetch(uState,c,0);
  float s=me.r;
  if(uK2.x>.5){
    float nx=mod(s+1.,N); int R=int(uK.x); float cnt=0.;
    for(int j=-R;j<=R;j++) for(int i=-R;i<=R;i++){
      if((i==0&&j==0)||(uK.w>.5&&abs(i)+abs(j)>R)) continue;
      cnt+=step(abs(texelFetch(uState,(c+ivec2(i,j)+sz)%sz,0).r-nx),.1);
    }
    if(cnt>=uK.y) s=nx;
    vec2 q=abs(fract(vUv-h22(vec2(floor(uBeat/4.),uSeed+3.))+.5)-.5);
    if(uSnare>.9&&length(q)<.05) s=floor(h21(vec2(c)+uFrame)*N);
  }
  vec2 ph=mix(me.gb,vec2(cos(TAU*s/N),sin(TAU*s/N)),.16);
  outColor=vec4(s,ph,0);
}

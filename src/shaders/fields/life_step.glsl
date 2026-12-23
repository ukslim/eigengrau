#include simhead
// Life-like + Generations rules as bitmasks, or a scrolling elementary (Wolfram) rule.
// uK=(birthMask, surviveMask, states, elementaryRule or -1)
void main(){
  ivec2 sz=textureSize(uState,0), c=ivec2(gl_FragCoord.xy);
  vec4 me=texelFetch(uState,c,0);
  if(uInit>.5){
    float a=step(1.-uK2.y,h21(vec2(c)+uSeed*77.))*step(.42,tile(vUv,7.,uSeed*31.));
    if(uK.w>=0.) a=(c.y==0)?((uA.y>.5)?float(c.x==sz.x/2):step(.5,h11(float(c.x)+uSeed*9.))):0.;
    outColor=vec4(a,a,0,0); return;
  }
  float s=me.r, heat=me.g*uK2.z;
  if(uK2.x>.5){
    if(uK.w>=0.){
      if(c.y==0){
        int l=int(step(.5,texelFetch(uState,ivec2((c.x-1+sz.x)%sz.x,0),0).r)), m=int(step(.5,me.r)), r=int(step(.5,texelFetch(uState,ivec2((c.x+1)%sz.x,0),0).r));
        s=float((int(uK.w)>>(l*4+m*2+r))&1);
        if(h11(float(c.x)+uFrame*.37)>.9995) s=1.-s;
        heat=s;
      } else { vec4 b=texelFetch(uState,c-ivec2(0,1),0); s=b.r; heat=b.g*.9985; }
    } else {
      int n=0;
      for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) if(i!=0||j!=0) n+=int(abs(texelFetch(uState,(c+ivec2(i,j)+sz)%sz,0).r-1.)<.01);
      float N=uK.z;
      if(s==0.) s=float((int(uK.x)>>n)&1);
      else if(s==1.) s=((int(uK.y)>>n)&1)==1?1.:(N>2.?2.:0.);
      else { s+=1.; if(s>=N) s=0.; }
      // cosmic rays on the downbeat keep the universe from settling
      vec2 q=abs(fract(vUv-h22(vec2(floor(uBeat/2.),uSeed+1.))+.5)-.5);
      if(uKick>.8&&max(q.x,q.y)<.045&&h21(vec2(c)+uFrame)>.62) s=1.;
      if(s==1.) heat=1.;
    }
  }
  outColor=vec4(s,heat,me.b*.96+.04*step(.5,s),0);
}

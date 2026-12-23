#include simhead
// Gray-Scott reaction-diffusion, feed/kill drifting across the dish. uK=(f0,k0,f1,k1)
void main(){
  vec2 px=1./vec2(textureSize(uState,0));
  if(uInit>.5){
    float s=step(.86,tile(vUv,22.,uSeed*91.))*step(.45,tile(vUv,4.,uSeed*13.));
    float ring=smoothstep(.02,.0,abs(length(vUv-.5)-.3));
    s=max(s,ring*step(.5,uA.x));
    outColor=vec4(1.-s*.5,s*.3+.01*h21(vUv*99.),0,0); return;
  }
  // slow advection by a curl field: chemistry in a stirred dish
  float zt=uFrame*.0004,zi=floor(zt); float n=mix(tile(vUv,4.,zi+uSeed*9.),tile(vUv,4.,zi+1.+uSeed*9.),smoothstep(0.,1.,zt-zi));
  vec2 flow=vec2(sin(TAU*(vUv.y*2.+uSeed)),cos(TAU*(vUv.x*2.+uSeed)))*uK2.x*px;
  vec2 u=vUv-flow;
  vec2 c=state(u).rg;
  vec2 l=-texture(uState,u).rg; // the flow is under half a texel, so the ring survives nearest filtering
  l+=.2*(texture(uState,u+vec2(px.x,0)).rg+texture(uState,u-vec2(px.x,0)).rg+texture(uState,u+vec2(0,px.y)).rg+texture(uState,u-vec2(0,px.y)).rg);
  l+=.05*(texture(uState,u+px).rg+texture(uState,u-px).rg+texture(uState,u+vec2(px.x,-px.y)).rg+texture(uState,u+vec2(-px.x,px.y)).rg);
  vec2 fk=mix(uK.xy,uK.zw,smoothstep(.3,.7,n));
  float r=c.x*c.y*c.y;
  vec2 d=vec2(1.*l.x-r+fk.x*(1.-c.x), .5*l.y+r-(fk.x+fk.y)*c.y);
  c+=d;
  // the beat drops fresh reagent
  vec2 s=h22(vec2(floor(uBeat),uSeed)); vec2 q=abs(fract(vUv-s+.5)-.5);
  c.y+=.25*uKick*uK2.y*smoothstep(.03,.0,length(q));
  outColor=vec4(clamp(c,0.,1.),0,0);
  outColor=clean(outColor);
}

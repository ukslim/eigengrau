#include simhead
uniform sampler2D uVel; uniform float uDt;
void main(){
  if(uInit>.5){ outColor=vec4(smoothstep(.45,.6,tile(vUv,8.,uSeed*9.)),tile(vUv,4.,3.),0,0); return; }
  vec2 px=1./vec2(textureSize(uState,0));
  vec2 u=vUv-uDt*texture(uVel,vUv).xy; vec4 c=texture(uState,u);
  vec4 b=.25*(texture(uState,u+px)+texture(uState,u-px)+texture(uState,u+vec2(px.x,-px.y))+texture(uState,u+vec2(-px.x,px.y)));
  c=max(vec4(0),c+(c-b)*.18); c.g=min(c.g,1.);      // gentle sharpening fights numerical diffusion
  c.r*=.9965;
  for(int i=0;i<4;i++){
    float fi=float(i), a=uTime*(.35+.13*fi)*(mod(fi,2.)*2.-1.)+fi*1.7+uSeed*9.;
    vec2 e=.5+vec2(cos(a),sin(a*1.31+fi))*(.18+.06*fi); vec2 q=fract(vUv-e+.5)-.5; float g=exp(-dot(q,q)*1400.);
    c.r+=g*(.05+.4*uKick); c.g=mix(c.g,fract(fi*.27+uTime*.03),sat(g));
  }
  outColor=vec4(min(c.r,1.6),c.g,0,0);
  outColor=clean(outColor);
}

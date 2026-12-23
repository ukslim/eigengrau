#include simhead
// advect velocity + forces. state: xy velocity (uv/s), z pressure
uniform sampler2D uDye; uniform float uDt;
void main(){
  if(uInit>.5){ outColor=vec4(0); return; }
  vec2 px=1./vec2(textureSize(uState,0));
  vec2 v=texture(uState,vUv-uDt*texture(uState,vUv).xy).xy;
  // vorticity confinement
  #define W(o) (texture(uState,vUv+(o)+vec2(px.x,0)).y-texture(uState,vUv+(o)-vec2(px.x,0)).y-texture(uState,vUv+(o)+vec2(0,px.y)).x+texture(uState,vUv+(o)-vec2(0,px.y)).x)
  float w=W(vec2(0)); vec2 g=vec2(abs(W(vec2(px.x,0)))-abs(W(-vec2(px.x,0))),abs(W(vec2(0,px.y)))-abs(W(-vec2(0,px.y))));
  g/=length(g)+1e-4; v+=vec2(g.y,-g.x)*w*uK.x*uDt*8.;
  for(int i=0;i<4;i++){
    float fi=float(i), a=uTime*(.35+.13*fi)*(mod(fi,2.)*2.-1.)+fi*1.7+uSeed*9.;
    vec2 e=.5+vec2(cos(a),sin(a*1.31+fi))*(.18+.06*fi), d=vec2(-sin(a),cos(a*1.31+fi));
    vec2 q=fract(vUv-e+.5)-.5; v+=d*exp(-dot(q,q)*900.)*(.05+.35*uKick)*uK.y;
  }
  float b=texture(uDye,vUv).r; v.y+=uDt*b*uK.z;
  outColor=vec4(v*.999,0,0);
  outColor=clean(outColor);
}

#include simhead
// Physarum polycephalum: a million agents sniffing their own trails (after Jones 2010).
uniform sampler2D uTrail;
// uK=(sensorAngle,sensorDist,turn,speed) uK2=(density response x3, -)
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy); vec4 s=texelFetch(uState,c,0);
  if(uInit>.5){ vec4 r=vec4(h22(vec2(c)+uSeed*7.),h22(vec2(c)-uSeed*3.)); 
    vec2 p=uA.z>.5? .5+.22*sqrt(r.x)*vec2(cos(TAU*r.y),sin(TAU*r.y)) : r.xy; outColor=vec4(p,r.z*TAU,r.w); return; }
  float a=s.z, d=texture(uTrail,s.xy).r; float dn=1.-exp(-d*.25);
  float sa=uK.x*(1.+uK2.x*dn), sd=uK.y*(1.+uK2.y*dn)*(1.+uBass*.5), sp=uK.w*(1.+uK2.z*dn)*(1.+uKick*1.2);
  float f=texture(uTrail,s.xy+sd*vec2(cos(a),sin(a))).r, l=texture(uTrail,s.xy+sd*vec2(cos(a+sa),sin(a+sa))).r, r=texture(uTrail,s.xy+sd*vec2(cos(a-sa),sin(a-sa))).r;
  float rnd=h21(vec2(c)+fract(uFrame*.01234)*100.);
  if(f<l&&f<r) a+=(rnd>.5?1.:-1.)*uK.z; else if(l>r) a+=uK.z*(.5+rnd); else if(r>l) a-=uK.z*(.5+rnd);
  vec2 p=fract(s.xy+sp*vec2(cos(a),sin(a)));
  if(rnd>.9994) p=h22(vec2(c)+uFrame);
  outColor=vec4(p,a,s.w);
}

#include frag
// Four crystals in four quadrants, on a skewed hexagonal lattice. r = water, g = when it froze
uniform sampler2D uState; uniform float uInit,uAge; uniform vec4 uW;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy); ivec2 q=c/256, l=c-q*256-128; float id=float(q.x+q.y*2); vec4 h=vec4(h21(vec2(id,uSeed*9.)),h21(vec2(id+7.,uSeed*9.)),h21(vec2(id+13.,uSeed*9.)),h21(vec2(id+19.,uSeed*9.)));
  float beta=mix(.42,.62,h.x); float ph=uAge*.006*(.6+h.y); float gam=mix(.0003,.004,pow(.5+.5*sin(ph*3.+h.z*6.+2.*sin(ph*1.7+h.w*6.)),2.));
  if(uInit>.5){ outColor=vec4(all(equal(l,ivec2(0)))?1.:beta,all(equal(l,ivec2(0)))?1.:0.,0,1); return; }
  float R=float(max(max(abs(l.x),abs(l.y)),abs(l.x+l.y))); if(R>119.){ outColor=vec4(beta,0,0,1); return; }
  // gather two hexagonal rings, so receptive neighbours can be recognised and act as perfect sinks
  float v[25]; for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++) v[(j+2)*5+i+2]=abs(i+j)>2?0.:texelFetch(uState,clamp(c+ivec2(i,j),q*256,q*256+255),0).r;
  const int o[6]=int[6](1,-1,5,-5,-4,4); float s=v[12]; bool rec=s>=1.; for(int i=0;i<6;i++) if(v[12+o[i]]>=1.) rec=true;
  float sum=0.; for(int i=0;i<6;i++){ int k=12+o[i]; bool r=v[k]>=1.; for(int j=0;j<6;j++) if(v[k+o[j]]>=1.) r=true; if(!r) sum+=v[k]; }
  float u=rec?0.:s; float n=(rec?s+gam:0.)+u+.5*(sum/6.-u); float fr=texelFetch(uState,c,0).g; if(n>=1.&&fr==0.) fr=1.+uAge*.001; outColor=vec4(min(n,4.),fr,0,1); }

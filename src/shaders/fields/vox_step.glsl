#include simhead
// 3D "generations" automaton on tiled slices. uK=(survive mask, birth mask, states, vonNeumann)
uniform float uN,uTile,uReseed; uniform vec4 uK3;
int st(ivec3 c){ int N=int(uN),T=int(uTile); c=(c+N)%N; return int(texelFetch(uState,ivec2((c.z%T)*N+c.x,(c.z/T)*N+c.y),0).r*uK.z+.5); }
bool bit(float lo,float hi,int n){ return n<16? ((int(lo)>>n)&1)==1 : ((int(hi)>>(n-16))&1)==1; }
void main(){
  int N=int(uN),T=int(uTile); ivec2 g=ivec2(gl_FragCoord.xy); ivec3 c=ivec3(g.x%N,g.y%N,(g.y/N)*T+g.x/N); if(c.z>=N){ outColor=vec4(0); return; }
  vec4 me=texelFetch(uState,g,0); vec3 q=(vec3(c)+.5)/uN-.5; int M=int(uK.z); int s=int(me.r*uK.z+.5);
  if(uInit>.5||uReseed>.5){ float R=uK3.x; vec3 a=abs(q); float d=max(a.x,max(a.y,a.z)); float on=step(d,R)*step(h31(floor(abs(q)*uN)+uSeed*9.),uK3.y); if(uInit>.5||on>.5){ outColor=vec4(on,0.,on,0); return; } }
  int n=0; if(uK.w>.5){ n=int(st(c+ivec3(1,0,0))==M)+int(st(c-ivec3(1,0,0))==M)+int(st(c+ivec3(0,1,0))==M)+int(st(c-ivec3(0,1,0))==M)+int(st(c+ivec3(0,0,1))==M)+int(st(c-ivec3(0,0,1))==M); }
  else for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++) if(i!=0||j!=0||k!=0) n+=int(st(c+ivec3(i,j,k))==M);
  float gl=me.b*.82; int o=s;
  if(s==0){ if(bit(uK.y,uK2.y,n)){ o=M; gl=1.; } } else if(s==M){ if(!bit(uK.x,uK2.x,n)) o=M-1; } else o=s-1;
  // keep a margin of void so the growth reads as an object
  if(max(abs(q.x),max(abs(q.y),abs(q.z)))>.485) o=0;
  outColor=vec4(float(o)/uK.z, o==s&&o>0?min(me.g+.02,1.):me.g*.9, gl, 0);
}

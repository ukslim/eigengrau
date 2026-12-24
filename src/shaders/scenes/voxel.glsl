#include frag
// A 3D cellular automaton (96^3, stored as tiled slices), walked with a DDA. uVox: r=state g=age b=glow
uniform sampler2D uVox; uniform float uN, uTile;
vec4 vx(ivec3 c){ int N=int(uN),T=int(uTile); if(any(lessThan(c,ivec3(0)))||any(greaterThanEqual(c,ivec3(N)))) return vec4(0); return texelFetch(uVox,ivec2((c.z%T)*N+c.x,(c.z/T)*N+c.y),0); }
float solid(ivec3 c){ return step(.02,vx(c).r); }
vec4 render(vec2 p){
  float a=uTime*.13+uA.x*6.,D=mix(.98,1.5,.5+.5*sin(uTime*.19)); vec3 ro=D*vec3(cos(a),.55*sin(uTime*.11)+.15,sin(a)); mat3 cam=look(ro,vec3(0),.2*sin(uTime*.1)); eye(ro,p,cam,1.35,length(ro)-.35); vec3 rd=cam*normalize(vec3(p,1.35)); rd+=1e-5;
  vec3 k=1./rd,t1=(-.5-ro)*k,t2=(.5-ro)*k; float tn_=max(max(min(t1.x,t2.x),min(t1.y,t2.y)),min(t1.z,t2.z)),tf=min(min(max(t1.x,t2.x),max(t1.y,t2.y)),max(t1.z,t2.z));
  vec3 col=(uKeys[0]*.3+pal(.7)*.05)*exp(-length(p)*1.1); float al=0.;
  if(tn_<tf&&tf>0.){
    float t=max(tn_,0.)+1e-4; vec3 q=(ro+rd*t+.5)*uN; ivec3 c=ivec3(floor(q)); ivec3 s=ivec3(sign(rd)); vec3 inv=abs(k), side=(vec3(s)*(vec3(c)-q)+.5+.5*vec3(s))*inv; vec3 n=-sign(rd)*step(vec3(tn_)-1e-4,min(t1,t2))*step(min(t1,t2),vec3(tn_)+1e-4); float tt=0.; vec3 gl=vec3(0); int N=int(uN);
    for(int i=0;i<300;i++){
      vec4 v=vx(c); if(v.r>.02){
        ahead(t+tt/uN,rd,cam); vec3 h=q+rd*tt; vec3 f=fract(h); ivec3 ni=ivec3(round(n)); if(length(n)<.5){ n=-rd; }
        // corner AO from the face's neighbours
        vec3 an=abs(n); ivec3 u=an.x>.5?ivec3(0,1,0):ivec3(1,0,0), w=an.z>.5?ivec3(0,1,0):ivec3(0,0,1); float fu=dot(f,vec3(u)),fw=dot(f,vec3(w)); ivec3 b=c+ni;
        float ao=mix(solid(b-u),solid(b+u),fu)*.5+mix(solid(b-w),solid(b+w),fw)*.5+mix(mix(solid(b-u-w),solid(b+u-w),fu),mix(solid(b-u+w),solid(b+u+w),fu),fw)*.4; ao=exp(-ao*1.15);
        float e=max(abs(fu-.5),abs(fw-.5)); float bev=smoothstep(.5,.42,e); vec3 ctr=(vec3(c)+.5)/uN-.5; float R=length(ctr);
        vec3 L=normalize(vec3(.6,.8,-.3)); vec3 alb=pal(.08+R*1.1+v.g*.25); float dif=sat(dot(n,L))*.9+sat(dot(n,-rd))*.35+.12;
        col=alb*dif*ao*mix(.6,1.,bev)*2.1; col+=pal(.62+R*.4)*v.b*(.22+1.3*uKick)*bev*(1.+uFieldAmt); col+=(1.-bev)*alb*.3*ao;
        float rim=pow(1.-sat(dot(n,-rd)),3.); col+=uKeys[3]*rim*.35*ao; col*=exp(-(t+tt/uN)*.12); al=1.; break; }
      gl+=pal(.62)*v.b*.012;
      if(side.x<side.y&&side.x<side.z){ tt=side.x; side.x+=inv.x; c.x+=s.x; n=vec3(-s.x,0,0); } else if(side.y<side.z){ tt=side.y; side.y+=inv.y; c.y+=s.y; n=vec3(0,-s.y,0); } else { tt=side.z; side.z+=inv.z; c.z+=s.z; n=vec3(0,0,-s.z); }
      if(any(lessThan(c,ivec3(0)))||any(greaterThanEqual(c,ivec3(N)))) break;
    }
    col+=gl; 
  }
  return vec4(col,al);
}
#include scenefoot

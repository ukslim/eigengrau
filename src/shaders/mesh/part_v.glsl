#include common
uniform sampler2D uPosT,uVelT; uniform mat3 uCam; uniform vec3 uCamPos; uniform float uFov,uFocus,uAperture,uCount,uSize,uHue,uGain;
uniform float uD; out vec3 vCol; out float vSoft,vDeep;
void main(){
  int w=textureSize(uPosT,0).x; ivec2 c=ivec2(gl_VertexID%w,gl_VertexID/w); vec4 P=texelFetch(uPosT,c,0),V=texelFetch(uVelT,c,0);
  vec3 q=(P.xyz-uCamPos)*uCam; float z=q.z; if(z<.05){ gl_Position=vec4(9.,9.,9.,1.); gl_PointSize=0.; return; }
  gl_Position=vec4(q.xy*uFov/vec2(uRes.x/uRes.y,1.)/z+vec2(uEye*uRes.y/uRes.x,0),0.,1.);
  vDeep=max(1.-uD/z,-2.); float px=uSize*uRes.y/1080.*2.2/z; float coc=abs(1./z-1./uFocus)*uAperture*uRes.y; float K=fine(1440.); px/=K; coc/=K; float s=sqrt(px*px+coc*coc); float id=h11(float(gl_VertexID));
  float mx=id>.985?90.:26.; s=min(s,mx); if(s>9.&&id>.45+3./s){ gl_Position=vec4(9.); gl_PointSize=0.; return; }          // thin out big discs
  float keep=s>9.?1./(.45+3./s):1.;
  gl_PointSize=max(s,1.)*K; float e=px*px/max(s*s,1.); e*=min(1.,s*s); if(K>1.&&s<2.5) e*=1.45; // round where they would have been square
  float sp=V.w; vec3 k=pal(uHue+sp*.55+id*.07+length(P.xyz)*.16); k=mix(k,uKeys[2],smoothstep(.985,1.,id)*.6);
  vCol=k*e*uGain*keep*(.55+1.1*uKick*step(.8,fract(id*7.))+1.4*step(.997,id))*exp(-max(z-2.5,0.)*.28); vSoft=s*K;
  if(uEye!=0.) vCol*=smoothstep(.25,.75,z); // too close for two eyes to agree on
}

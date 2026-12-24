#include common
#include depth
in vec3 vP,vT,vS; in vec2 vU; in float vH; layout(location=0) out vec4 o; uniform vec3 uCamPos; uniform float uGlass;
void main(){
  float s=vU.y,z=sqrt(max(0.,1.-s*s)); vec3 V=normalize(uCamPos-vP),N=normalize(vS*s+V*z); vec3 L=normalize(vec3(.5,.8,.3)); vec3 R=reflect(-V,N);
  vec3 a=pal(vH+.12*length(vP)); float env=smoothstep(.1,.6,sin(R.y*6.+R.x*3.+uTime*.3)); float d=sat(dot(N,L));
  vec3 c=a*(d*.9+.12)+uKeys[2]*pow(sat(dot(R,L)),40.)*2.5+pal(.5+R.y*.4)*env*.5*(.25+pow(1.-z,2.));
  float pu=exp(-abs(fract(vU.x*.5+vH*3.-uBeat*.25)-.5)*16.); c+=pal(vH+.45)*pu*(1.2+3.5*uKick)+a*smoothstep(.35,0.,abs(s))*uGlass*(.8+uBass);
  float D=length(uCamPos-vP); float fg=exp(-D*.13); o=vec4(c*fg,fg);
  o=bounded(o); deep(1.,1.);
}

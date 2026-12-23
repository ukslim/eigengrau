#include common
#include hill
out vec4 vC; out vec3 vW,vN; out vec2 vU; uniform float uCount;
void main(){
  float i=float(gl_InstanceID); vec4 h=vec4(h33(vec3(i,1.,2.)),h11(i+.5)); float f=i/uCount; float S=f<.55?5.5:f<.82?15.:46.; float k; vec2 b=scatter(h.xy,S,k); k*=smoothstep(.22,1.1,length(b-uCamPos.xz)); float cl=tn(vec3(b*.7,4.)); float H=(.13+.2*h.z)*(.55+cl)*k*(S>20.?1.5:1.),W=(S<6.?.0075:S<16.?.016:.045)*(.7+.6*h.w);
  float s=float(gl_VertexID/2)*.25,sd=float(gl_VertexID&1)*2.-1.; float a=h.w*TAU; vec3 d=vec3(cos(a),0,sin(a)); vec3 wi=breeze(b); float r=length(b-uCtr.xy); float pu=exp(-abs(r-fract(uBeat*.5)*14.)*1.1)*.55*uEnergy; vec3 bd=(d*.45+wi*1.25+normalize(vec3(b.x-uCtr.x,.01,b.y-uCtr.y))*pu)*H; float y0=hill(b);
  vec3 p=vec3(b.x,y0,b.y)+bd*s*s+vec3(0,H*s*(1.-.28*dot(bd,bd)/max(H*H,1e-5)*s),0); vec3 V=normalize(uCamPos-p); vec3 sde=normalize(cross(vec3(0,1,0),V)*.7+vec3(-d.z,0,d.x)*.5); p+=sde*sd*W*(1.-s*s*.96)*step(s,.99); vW=p; vN=normalize(cross(sde,vec3(0,1,0)+bd/max(H,1e-3)*s)); vU=vec2(sd,s); vC=vec4(h.zw,cl,pu); gl_Position=proj(p); }

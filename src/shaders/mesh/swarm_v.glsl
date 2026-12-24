#include common
// One instanced mesh, many societies: phyllotaxis, plasma grid, helix, swirl torus, sponge, spiked sphere.
layout(location=0) in vec3 iV; layout(location=1) in vec3 iN;
uniform mat3 uCam; uniform vec3 uCamPos; uniform float uFov,uCount; uniform int uMode;
out vec3 vP,vN,vL; out vec4 vI;
mat3 basis(vec3 n){ vec3 u=normalize(abs(n.y)<.99?cross(vec3(0,1,0),n):vec3(1,0,0)); return mat3(u,n,cross(u,n)); }
void main(){
  float i=float(gl_InstanceID),k=i/uCount; vec3 p,n=vec3(0,1,0),s=vec3(1); float hue=k,gl=0.,tw=0.; float t=uTime;
  if(uMode==0){ // sunflower: golden angle, slowly detuned
    float gold=2.39996323+.0009*sin(t*.11)*(uA.y*6.); float r=sqrt(k)*1.55; float a=i*gold+t*.08; float dome=mix(.0,1.15,uA.z)*cos(r*.95); float f=field(vec2(cos(a),sin(a))*r*.17+.5).x; float w=.5+.5*sin(r*7.-uBeat*PI*.5);
    p=vec3(r*cos(a),dome+f*.3*uFieldAmt+w*.06,r*sin(a)); n=normalize(vec3(cos(a)*r*uA.z*.9,1.,sin(a)*r*uA.z*.9)); float z=.0145+.021*sqrt(k); s=vec3(z,z*(1.+3.*f+2.*uKick*w),z*1.25); hue=r*.32+f*.2; gl=smoothstep(.6,1.,f)+w*uKick*.5; tw=a; p.y-=.45; }
  else if(uMode==1){ // plasma city
    float N=floor(sqrt(uCount)); vec2 g=vec2(mod(i,N),floor(i/N))/N*2.-1.; float f=field(g*.22+.5+t*.01).x; float r=length(g); float h=.5+.25*(sin(g.x*7.+t)+sin(g.y*6.-t*1.2)+sin((g.x+g.y)*5.+t*.7)+sin(r*11.-t*2.)); h=mix(h*.6,h*.3+f*.9,uFieldAmt)+spec(r*.6)*.5*exp(-r); h=max(h,.03);
    p=vec3(g.x*1.7,h*.42-.5,g.y*1.7); s=vec3(1.48/N,h*.42,1.48/N); hue=.1+h*.5; gl=smoothstep(.75,1.15,h); }
  else if(uMode==2){ // double helix in triplicate
    float y=(k-.5)*5.; float st=mod(i,5.); float a=y*2.6+t*.5; if(st<4.){ a+=st*PI*.5; float r=.55+.12*sin(y*3.+t); p=vec3(cos(a)*r,y,sin(a)*r); s=vec3(.045+.02*sin(y*9.+uBeat*PI)); hue=st*.17+y*.05; } else { float b=floor(y*8.)/8.*2.6+t*.5,q=h11(i)*2.-1.; float r=.55*q; p=vec3(cos(b)*r,floor(y*8.)/8.,sin(b)*r); s=vec3(.017); hue=.55; gl=.6; } n=normalize(vec3(p.x,.2,p.z)); p=p.yxz*vec3(.75,1.,1.); }
  else if(uMode==3){ // toroidal murmuration
    vec3 r=h33(vec3(i,3,7)); float u=r.x*TAU+t*(.18+.16*r.z),v=r.y*TAU+u*(2.+floor(uA.y*3.))+t*.5; float q=.46*sqrt(r.z)*(1.+.25*sin(u*3.+t)); float R0=1.; p=vec3((R0+q*cos(v))*cos(u),q*sin(v),(R0+q*cos(v))*sin(u)); p+=.16*(tn4(p*2.+t*.3).xyz-.5); n=normalize(vec3(-sin(u),.8*cos(v),cos(u))); float z=.011+.018*r.y; s=vec3(z*.7,z*3.2,z*.7); hue=q+r.x*.1+.2; gl=step(.93,r.x); }
  else if(uMode==4){ // Menger sponge breathing apart
    float N=9.; vec3 c=vec3(mod(i,N),mod(floor(i/N),N),floor(i/N/N)); bool hole=i>=729.; vec3 a=c; for(int j=0;j<2;j++){ vec3 m=step(abs(mod(a,3.)-1.),vec3(.1)); if(m.x+m.y+m.z>1.5) hole=true; a=floor(a/3.); } vec3 q=(c-4.)/4.5; float w=sat(sin(t*.45+length(q)*1.6)*1.4-.35); vec3 b=floor(c/3.)-1.; p=q*.72+b*w*.42+q*w*.25; s=hole?vec3(0):vec3(.078*(1.-.35*w)); float f=field(q.xy*.3+q.z*.2).x; hue=.1+length(q)*.4; gl=smoothstep(.55,.9,f)*uFieldAmt+.2*uKick; tw=w*2.*h11(b.x+b.y*3.+b.z*9.); }
  else { // fibonacci urchin wearing the field
    float y=1.-2.*(k+.5/uCount),r=sqrt(1.-y*y),a=i*2.39996323; n=vec3(r*cos(a),y,r*sin(a)); vec2 u=vec2(a/TAU,y*.5); vec3 q=n*.31+.5; float f=field(q.xy).x*.5+field(q.yz+.3).x*.5; float h=.1+f*.75*(1.+uKick*.5); p=n*(.62+h*.5); float z=1.25/sqrt(uCount); s=vec3(z*.75,h*.5,z*.75); hue=.15+f*.55; gl=smoothstep(.5,.9,f); }
  mat3 B=basis(n); float c=cos(tw),d=sin(tw); mat3 Y=mat3(c,0,d,0,1,0,-d,0,c); vec3 w=p+B*(Y*(iV*s)); vN=B*(Y*(iN/max(s,1e-4)*s.x)); mat2 g=rot(t*.12+uA.w*6.); w.xz*=g; vN.xz*=g; if(uMode!=0&&uMode!=1){ mat2 g2=rot(t*.09); w.xy*=g2; vN.xy*=g2; } 
  vP=w; vL=iV; vI=vec4(hue,gl,h11(i),k); vec3 q=(w-uCamPos)*uCam; float nn=.03,f=60.; gl_Position=vec4(q.x*uFov*uRes.y/uRes.x+uEye*uRes.y/uRes.x*q.z,q.y*uFov,(f+nn)/(f-nn)*q.z-2.*f*nn/(f-nn),q.z);
}

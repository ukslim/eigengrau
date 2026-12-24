#include common
#include depth
in vec3 vW,vN; in vec4 vU; layout(location=0) out vec4 o; uniform vec3 uCamPos; uniform int uPart;
void main(){ float D=length(uCamPos-vW),fg=exp(-D*.055); vec3 V=normalize(uCamPos-vW); vec3 c; float a=1.;
  if(uPart==0){ float x=vU.x*.5+.5,s=vU.y; float n=7.,b=floor(x*n); float t=b/n; c=pal(.18+t*.66); c=max(mix(vec3(lum(c)),c,1.4),0.); float e=abs(fract(x*n)-.5); c*=.7+.3*smoothstep(.5,.42,e); float ch=fract(s*.5+abs(vU.x)*.55-uBeat*.5); c*=1.+1.5*smoothstep(.12,.0,abs(ch-.5))*(.4+uKick); vec2 g=vec2(x*28.,s*14.),i=floor(g); float sp=pow(h21(i),22.)*smoothstep(.5,.1,length(fract(g)-.5))*(.5+.5*sin(uTime*5.+h21(i)*90.)); c+=pal(.5)*sp*5.; float ra=smoothstep(.93,.97,abs(vU.x)); c=mix(c,pal(.5)*(1.6+2.6*uKick*smoothstep(.2,.0,abs(fract(s*.25-uBeat*.5)-.5))),ra); vec3 r=reflect(-V,vN*sign(dot(V,vN))); c=c*.75+pal(.6+.2*r.y)*pow(1.-abs(dot(V,vN)),3.)*.8; a=.9; }
  else if(uPart==1){ float m=1.-vU.x*vU.x; c=pal(vU.y*.04+.3+.12*sin(vU.z*2.+uTime))*m*(1.3+2.8*uKick)+pal(.5)*pow(m,6.)*1.2; a=m*.6; }
  else { vec2 p=vU.xy; float r=length(p),an=atan(p.y,p.x); float st=r-.62*(.68+.32*cos(an*5.)); float m=smoothstep(.03,-.03,st); c=pal(vU.z*.6+.3)*(m*1.2+.25*exp(-max(st,0.)*6.)*smoothstep(1.,.6,r))+pal(.5)*smoothstep(-.12,-.3,st)*.6; a=m; }
  c*=fg; o=vec4(c*a,a*fg); if(uPart!=0) o.a*=.5; o=bounded(o); float k=uPart==0?1.:a*fg; deep(k,k); }

#include frag
// Soap bubbles. Colour is only path length: thin-film interference on ray-traced spheres.
vec3 sky(vec3 d){ float h=d.y; vec3 c=mix(pal(.48),uKeys[1]*.8+pal(.3)*.3,smoothstep(-.05,.8,h)); c=mix(c,mix(pal(.2),pal(.36),.5+.5*sin(d.x*5.+d.z*3.))*.55,smoothstep(.02,-.25,h)); float cl=fbm3(d*2.6+vec3(uTime*.03,0,uSeed*9.)); c=mix(c,pal(.5)*1.25,smoothstep(.5,.8,cl)*.75*smoothstep(-.1,.2,h)); c+=pal(.5)*pow(max(dot(d,normalize(vec3(.5,.6,-.6))),0.),140.)*22.; vec2 w=abs(fract(d.xy*2.2)-.5); return c; }
vec4 render(vec2 p){
  vec3 ro=vec3(.5*sin(uTime*.1),.2*sin(uTime*.13),-4.+.5*sin(uTime*.09)); mat3 cam=look(ro,vec3(0),.12*sin(uTime*.11)); eye(ro,p,cam,1.5,3.); vec3 rd=cam*normalize(vec3(p,1.5));
  vec2 bk=p*1.6; vec3 col=sky(normalize(vec3(rd.xy*.8,rd.z)))*.75; for(int k=0;k<3;k++){ vec2 u=p*(1.3+float(k)*.8)+vec2(0,-uTime*.03)+float(k)*7.; vec2 g=floor(u),f=fract(u)-.5; vec2 h=h22(g+uSeed*9.)-.5; float R=.12+.2*h21(g+5.); col+=pal(h21(g)*.9)*smoothstep(R,R-.03,length(f-h*.5))*.16; } // bokeh
  float al=0.,iz=0.; vec3 L=normalize(vec3(.5,.6,-.6));
  for(int i=0;i<26;i++){ float k=float(i); vec3 h=h33(vec3(k,2.,uSeed*77.)); float sp=.16+.24*h.y; float life=uTime*sp/6.+h.x*3.; float cy=floor(life),y=fract(life); vec3 g=h33(vec3(k,cy,5.)); float R=(i<3?.75:.16+.42*pow(g.x,2.5)); float pop=smoothstep(.985-.3*g.z,.99-.3*g.z,y); 
    vec3 c=vec3((g.y-.5)*5.4+.3*sin(uTime*.6*sp*3.+k),mix(-2.9,3.1,y),(g.z-.5)*4.); vec3 o=ro-c; float wob=1.+.03*sin(uTime*3.+k*2.)*(1.+2.*uKick); vec2 s=isph(o,rd,R*wob*(1.+pop*.4)); if(s.y<0.||s.x<0.) continue;
    if(pop>0.){ if(pop<1.){ vec3 n=(o+rd*s.x)/R; float d=pow(h31(floor(n*16.)),9.); col+=pal(.5)*d*(1.-pop)*4.; } continue; }
    for(int f=1;f>=0;f--){ vec3 q=(o+rd*(f==0?s.x:s.y)); vec3 n=q/R; n+=.012*sin(q*5./R+uTime*2.+k); n=normalize(n); if(f==1) n=-n; float ct=sat(dot(n,-rd)); vec3 m=q/R; vec3 w=vec3(tn(m*1.4+k+uTime*.09),tn(m*1.4+9.+k-uTime*.07),tn(m*1.4+21.))*1.6; float th=mix(2.6,.4,sat(m.y*.5+.5))+1.5*tn((m+w)*1.3+k)+textureLod(uField,m.xy*.15+.5,2.).x*uFieldAmt*.7; vec3 I=film(ct,th*.9); I=max(mix(vec3(lum(I)),I,1.3),0.); float F=.13+.87*pow(1.-ct,2.6); vec3 r=reflect(rd,n); vec3 e=sky(r); vec3 a=I*e*F*(f==0?1.15:.6)+I*.05; a+=I*pow(sat(dot(r,L)),220.)*9.; float kA=sat(F*.7); if(f==0) iz=max(iz,1./s.x); col=col*(1.-kA*.55)+a; al=max(al,sat(F*1.1+lum(a)*.4)); } }
  if(iz>0.) ahead(1./iz,rd,cam); return vec4(col,al); }
#include scenefoot

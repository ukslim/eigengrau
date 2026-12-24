#include frag
// CP 1919: stacked pulse profiles with hidden-line removal. Astronomy, by way of Manchester.
float H(float x,float i,float z){
  float e=exp(-x*x*mix(2.,5.,uA.x)); float n=pow(tn(vec3(x*7.+i*3.1,z*1.4,uTime*.55+i*.05)),2.)+.45*pow(tn(vec3(x*19.,z*3.3,uTime*1.2)),3.);
  float f=textureLod(uField,vec2(x*.22+.5,z*.08+uTime*.01),2.).x; float s=spec(abs(x)*.55+.02)*exp(-x*x*.8);
  return e*(n*.62+.04)+mix(0.,f*e*.42,uFieldAmt)+s*.32*(.4+e);
}
vec4 render(vec2 p){
  float persp=uA.y; mat2 R=rot(.12*sin(uTime*.13)); p=R*p; vec2 E=R*vec2(uEye,0); sS=1.; vec3 col=uKeys[0]*.06; float al=0.; float scroll=uFlow*1.1; float fr=fract(scroll);
  const int N=64;
  for(int i=0;i<N;i++){
    float k=(float(i)+fr)/float(N); float dep=mix(1.,1./(1.-.75*k)*.25*4.,0.); // front (0) to back (1)
    float zf=mix(k,1.-1./(1.+2.4*k)*1.0,persp)/mix(1.,.705,persp); float y=mix(-.93,.72,zf); float sc=mix(1.,mix(1.55,.62,zf),persp);
    float ds=1.-1.3/(1.+4.*k); float x=(p.x-E.x*ds)/sc; if(abs(x)>1.55) continue; float id=float(i)-floor(scroll);
    float h=H(x,h11(id)*20.,id*.21)*sc*1.05; float ed=smoothstep(1.5,1.2,abs(x)); float yy=y+h*ed; float d=p.y-E.y*ds-yy;
    if(d<.03){
      float e=.004; float h2=H(x+e,h11(id)*20.,id*.21)*sc*1.05*ed; float sl=(h2-h*ed)/(e*sc); float dl=abs(d)/sqrt(1.+sl*sl); float w=1.6*fine(1440.)/uRes.y;
      float ln=smoothstep(w*1.7,w*.3,dl)*ed; vec3 lc=mix(uKeys[2],pal(.35+h*.9+k*.25),uA.z)*(1.+h*3.)*(.8+1.4*uKick*step(.5,h11(id+floor(uBeat))));
      float fade=smoothstep(1.,.9,k)*smoothstep(0.,.03,k); if(ln>.01||d<0.){ if(sS==1.&&(ln>.3||d<0.)) sS=ds; col+=lc*(ln+exp(-dl*160.)*.12)*fade; if(d<0.){ col+=pal(.2+h)*.045*exp(d*7.)*fade; al=max(al,.9*fade); break; } al=max(al,ln); }
    }
  }
  return vec4(col,al);
}
#include scenefoot

uniform float uSpb; const float NB=22.,PER=8.;
struct Burst{ vec3 o; float age; vec4 h; float hue; };
Burst burst(float k){ Burst b; float off=floor(k/NB*PER*2.)*.5; float c=floor((uBeat-off)/PER); b.age=(uBeat-off-c*PER)*uSpb-.75; vec3 a=h33(vec3(k,c,uSeed*60.)),d=h33(vec3(k+50.,c,uSeed*60.)); b.o=vec3((a.x-.5)*5.6,1.15+a.y*1.35,2.2+a.z*2.6); b.h=vec4(d,h11(k*3.1+c)); b.hue=fract(d.y+.0)*.65+.28; return b; }

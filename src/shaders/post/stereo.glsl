#include frag
// Two finished pictures, one screen. uX = left eye, uY = right eye.
uniform sampler2D uX,uY; uniform int uMode; uniform float uGap; // 0 side by side, 1 swapped for crossed eyes, 2 red-cyan glasses, 3 a mirror standing on the middle of the screen, uGap of it left black
void main(){
  if(uMode<2){ float s=step(.5,vUv.x); vec2 u=vec2(vUv.x*2.-s,vUv.y); outColor=vec4((s<.5)==(uMode==0)?texture(uX,u).rgb:texture(uY,u).rgb,1); return; }
  if(uMode==3){ float x=(abs(vUv.x-.5)-uGap*.5)/(.5-uGap*.5); vec2 u=vec2(1.-x,vUv.y); outColor=vec4(x<0.?vec3(0):vUv.x<.5?texture(uX,u).rgb:texture(uY,u).rgb,1); return; } // the right eye sees its picture reflected, on top of the left one
  vec3 l=pow(sat3(texture(uX,vUv).rgb),vec3(2.2)),r=pow(sat3(texture(uY,vUv).rgb),vec3(2.2)); // clamped first: grain can dip below 0, and pow() makes NaN of that. Dubois' least-squares match for red-cyan filters
  vec3 c=l*mat3(.437,.449,.164,-.062,-.062,-.024,-.048,-.050,-.017)+r*mat3(-.011,-.032,-.007,.377,.761,.009,-.026,-.093,1.234); outColor=vec4(pow(sat3(c),vec3(1./2.2)),1);
}

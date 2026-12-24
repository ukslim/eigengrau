// a scene defines vec4 render(vec2 p): linear HDR rgb + alpha (1 = near/solid, 0 = sky, see-through)
#ifdef STEREO
layout(location=1) out vec4 outDepth; // stereo: sS beside the colour, for when both eyes have to share one picture
#endif
void main(){
  vec2 p=(gl_FragCoord.xy*2.-uRes)/uRes.y;
  vec4 c=render(p);
  c=clean(c); if(min(c.x,min(c.y,c.z))<0.) c=vec4(0.);
  outColor=vec4(min(c.rgb,vec3(40.)),sat(c.a));
#ifdef STEREO
  outDepth=vec4(clamp(sS,-8.,2.),1,0,1);
#endif
}

#include frag
#include depth
// Soft backdrop behind geometry: vignette glow, faint dust.
uniform float uGlow;
void main(){ vec2 p=(gl_FragCoord.xy*2.-uRes)/uRes.y; p.x-=uEye; float r=length(p); vec3 c=mix(pal(.12),uKeys[0],smoothstep(0.,1.5,r))*.16*uGlow; c+=pal(.7)*pow(fbm3(vec3(p*1.3,uTime*.05+uSeed*9.)),3.)*.12*uGlow; outColor=vec4(c,0.); deepAt(1.,lum(c)+.02,1.); }

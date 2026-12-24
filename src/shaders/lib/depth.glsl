// Stereo, for geometry: writes depth beside the colour. w = how much this pixel counts for, a = how much it covers, blended just as the colour is.
uniform float uD; // the distance that lands on the screen
#ifdef STEREO
layout(location=1) out vec4 outDepth;
void deepAt(float s,float w,float a){ outDepth=vec4(max(s,-8.)*w,w,0,a); }
#else
void deepAt(float s,float w,float a){}
#endif
void deep(float w,float a){ deepAt(1.-uD*gl_FragCoord.w,w,a); }

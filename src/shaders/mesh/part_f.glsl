in vec3 vCol; in float vSoft,vDeep; layout(location=0) out vec4 o;
#ifdef STEREO
layout(location=1) out vec4 outDepth;
#endif
void main(){ vec2 d=gl_PointCoord*2.-1.; float r=dot(d,d); float a=vSoft<2.5?1.:smoothstep(1.,.75,r)*(.75+.5*r); o=vec4(vCol*a,dot(vCol,vec3(.8))*a);
#ifdef STEREO
  float w=dot(vCol,vec3(.33))*a; outDepth=vec4(vDeep*w,w,0,0);
#endif
}

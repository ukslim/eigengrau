#include common
in vec2 vUv;
layout(location=0) out vec4 outColor;
uniform sampler2D uState;
uniform float uFrame, uInit;
uniform vec4 uK, uK2;

#version 440
#extension GL_GOOGLE_include_directive : require

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(binding = 1) uniform sampler2D backdrop;

layout(std140, binding = 0) uniform OpalUniforms {
    mat4 qt_Matrix;
    float qt_Opacity;
    float radius;
    vec2 paneSize;
    vec2 backdropSize;
    vec2 backdropOrigin;
    vec4 tintAndNight;
    vec4 optics;
    vec4 mineral;
    vec4 surface;
    vec4 gemstone;
    float viewAngle;
} u;

vec3 sampleOpalBackdrop(vec2 uv) {
    return texture(backdrop, uv).rgb;
}

#include "../../static/opalGL/opal.glsl"

void main() {
    vec2 local = qt_TexCoord0 * u.paneSize;
    vec4 color = shadeOpal(local, u.paneSize * .5, u.radius, u.backdropOrigin + local,
        u.backdropSize, OpalMaterial(u.tintAndNight, u.optics, u.mineral, u.surface),
        u.gemstone, u.viewAngle);
    fragColor = vec4(color.rgb * color.a, color.a) * u.qt_Opacity;
}

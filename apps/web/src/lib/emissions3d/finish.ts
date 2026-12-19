import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

/** Sample the resolved depth of the actual scene, including instanced leaves and
 * cutouts. Paired samples on opposite sides cancel the slope of flat ground.
 * Relative range limits keep the horizon from casting a shadow on the yard. */
const fragmentShader = /* glsl */ `
uniform sampler2D colour;
uniform sampler2D depth;
uniform vec2 pixel;
uniform vec2 clip;
uniform float focal;
uniform vec4 tile;
varying vec2 coords;
float distanceAt(vec2 uv) {
  float d = texture2D(depth,uv).x;
  return clip.x * clip.y / (clip.y + d * (clip.x - clip.y));
}
float horizon(vec2 delta, float z, float span) {
  float dz = z - distanceAt(coords + delta);
  return dz * inversesqrt(span*span+dz*dz) * (1.0-smoothstep(0.65,3.2,abs(dz)));
}
float occlusion(float z) {
  float footprint = z * pixel.y / focal;
  float radius = clamp(1.7 / footprint, 4.0, 32.0);
  float spin = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(0.06711,0.005837)))) * 3.14159;
  vec2 axis = vec2(cos(spin),sin(spin));
  float sum = 0.0;
  for(int i=0; i<TAPS; i++) {
    float t=(float(i)+0.5)/float(TAPS);
    float r = 1.5 + t*t*radius;
    vec2 delta = axis * pixel * r;
    float pair = horizon(delta,z,r*footprint) + horizon(-delta,z,r*footprint);
    sum += clamp(pair-0.09,0.0,1.0);
    axis = mat2(-0.7374,0.6755,-0.6755,-0.7374)*axis;
  }
  return sum / float(TAPS);
}
void main(){
  vec3 c = texture2D(colour,coords).rgb;
  float z=distanceAt(coords);
  if(z<185.0) {
    float ao = occlusion(z)*(1.0-smoothstep(80.0,185.0,z));
    c *= exp(-ao * vec3(1.35,1.46,1.55));
  }
  // A small diffusion halo on hot metal, the sky and specular highlights.
  vec3 glow = vec3(0.0);
  for(int i=0;i<4;i++) {
    vec2 uv = vec2(i<2?-1.0:1.0, i%2==0?-1.0:1.0);
    glow += max(texture2D(colour,coords+uv*pixel*2.5).rgb-1.0,0.0);
  }
  c += min(glow,vec3(6.0))*0.024;
  float lum=dot(c,vec3(0.2126,0.7152,0.0722));
  c *= mix(vec3(0.90,0.98,1.04),vec3(1.05,1.01,0.94),smoothstep(0.0,0.68,lum));
  c = mix(vec3(lum), c, 0.92);
  vec2 v = tile.xy+coords*tile.zw-0.5;
  c *= 1.055 - dot(v,v)*0.50;
  gl_FragColor=vec4(max(c,0.0),1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <dithering_fragment>
}`;

export function createFinish(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  light: boolean,
) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? THREE.HalfFloatType
      : THREE.UnsignedByteType,
    samples: light ? 2 : 4,
    depthTexture: new THREE.DepthTexture(1, 1),
  });
  const pixel = new THREE.Vector2();
  const tile = new THREE.Vector4(0, 0, 1, 1);
  const focal = { value: 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) };
  const material = new THREE.ShaderMaterial({
    uniforms: {
      colour: { value: target.texture },
      depth: { value: target.depthTexture },
      pixel: { value: pixel },
      clip: { value: new THREE.Vector2(camera.near, camera.far) },
      tile: { value: tile },
      focal,
    },
    defines: { TAPS: light ? 4 : 9 },
    depthTest: false,
    depthWrite: false,
    dithering: true,
    vertexShader: `varying vec2 coords; void main(){coords=uv;gl_Position=vec4(position.xy,0.0,1.0);}`,
    fragmentShader: "#include <common>\n#include <dithering_pars_fragment>\n" + fragmentShader,
  });
  const quad = new FullScreenQuad(material);
  return {
    setSize() {
      const { x, y } = renderer.getDrawingBufferSize(pixel);
      target.setSize(x, y);
      pixel.set(1 / x, 1 / y);
      const view = camera.view;
      if (view?.enabled) {
        tile.set(
          view.offsetX / view.fullWidth,
          1 - (view.offsetY + y) / view.fullHeight,
          x / view.fullWidth,
          y / view.fullHeight,
        );
      } else tile.set(0, 0, 1, 1);
      focal.value = 0.5 / (tile.w * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    },
    render() {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      quad.render(renderer);
    },
    dispose() {
      target.dispose();
      material.dispose();
      quad.dispose();
    },
  };
}

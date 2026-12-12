/**
 * Leaf and frond cards are cut out of their texture at an alpha threshold. Smaller mipmaps
 * average the leaves with the gaps between them, so far off fewer texels pass the threshold and
 * a crown thins to scattered dots that shimmer as it moves. Raising alpha with the mip level in
 * use keeps far crowns as full as near ones.
 */
export function keepCoverage(shader: { fragmentShader: string }): void {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    `#include <map_fragment>
    {
      vec2 texel = vMapUv * vec2(textureSize(map, 0));
      vec2 across = dFdx(texel);
      vec2 down = dFdy(texel);
      float mip = max(0.0, 0.5 * log2(max(dot(across, across), dot(down, down))));
      diffuseColor.a *= 1.0 + mip * 0.25;
    }`,
  );
}

/**
 * Shaded foliage takes its light from the blue sky, and with a photographed leaf texture that can
 * turn a crown in shadow navy blue. Light that has passed through and between leaves stays green,
 * so the shade under a crown is never bluer than it is green.
 */
export function keepGreen(shader: { fragmentShader: string }): void {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `outgoingLight.b = min( outgoingLight.b, outgoingLight.g * 0.8 );
    #include <opaque_fragment>`,
  );
}

/** Both steps, for every leaf, frond and grass card. */
export function shadeFoliage(shader: { fragmentShader: string }): void {
  keepCoverage(shader);
  keepGreen(shader);
}

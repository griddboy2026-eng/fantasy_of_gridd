Drop your Sketchfab / custom 3D foliage .glb files into this exact folder:
  public/assets/foliage/

Supported filenames (automatically served by Vite at /assets/foliage/*.glb):
  - tree.glb
  - bush.glb
  - grass.glb
  - mushroom.glb
  - flower.glb

Any slot without a .glb file here automatically falls back to the built-in
instanced procedural Gridd foliage mesh. You can also load .glb / .gltf files
at runtime from your device via Settings -> Custom .GLB Foliage Loader.

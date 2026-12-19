Drop custom Sketchfab or Blender .glb/.gltf NPC models into this folder to automatically replace procedural NPCs on startup:

- villager.glb    -> Village townsfolk (gardeners, porters, sweepers, stewards, neighbors)
- blacksmith.glb  -> Blacksmiths & Merchants (Old Torven, Brannick Ironveil, Craftswoman Orla, forge apprentices)
- guard.glb       -> Village & Ridge Guards (Reeve Aldric, Watchman Corin, Sentinel Mara, Hearthguard Thane)
- elder.glb       -> Elders & Mages (Elder Maren, Blue Hermit, River Seer, Starless One, Scribe Aldis)
- companion.glb   -> Companion / Creature (Lantern-Keeper Lyra, familiar/creature companion)

Tips:
- Models are automatically centered on X/Z, grounded firmly at Y = 0, shadow-enabled, and normalized to ~1.75m height (adjustable per slot in Settings).
- Embedded skeletal animations matching Idle, Walk, Run, or Work/Attack automatically cross-fade via THREE.AnimationMixer.
- Static meshes without animations automatically receive subtle breathing, head-bob, and walking tilt.
- Multi-NPC pack .glb files can also be split and assigned per character inside Settings -> Custom .GLB NPC Loader.

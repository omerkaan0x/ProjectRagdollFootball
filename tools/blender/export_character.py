"""Exports the currently opened character .blend to a web-ready .glb (Y up, facing +Z).

Never saves the .blend. Run through `npm run assets:character`.
"""
import sys

import bpy

output_path = sys.argv[sys.argv.index("--") + 1]

bpy.ops.export_scene.gltf(
    filepath=output_path,
    export_format="GLB",
    export_yup=True,
    export_apply=False,
    export_skins=True,
    export_animations=False,
    export_cameras=False,
    export_lights=False,
)

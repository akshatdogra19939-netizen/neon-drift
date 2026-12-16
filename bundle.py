"""Build a self-contained offline page with just Python 3."""
from pathlib import Path
from base64 import b64encode
import re
def data(path, mime):
    return 'data:'+mime+';base64,'+b64encode(Path(path).read_bytes()).decode()
html=Path('index.html').read_text()
js=Path('city.js').read_text()
for name in ('engine.js','wheels.mjs','drive.mjs','audio.mjs'):
    js=js.replace('./'+name,data(name,'text/javascript'))
js=js.replace('Vortex.glb',data('Vortex.glb','model/gltf-binary'))
html=html.replace('<script type="module" src="city.js"></script>','<script type="module">\n'+js+'\n</script>')
assert 'src="city.js"' not in html and 'base64,' in html
Path('Neon-Drift.html').write_text(html+'\n<!--\n'+Path('Three-LICENSE.txt').read_text()+'\n-->')

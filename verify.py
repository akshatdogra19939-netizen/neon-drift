import struct,json
with open('Vortex.glb','rb') as f:
    magic,version,size,length,typ=struct.unpack('<4s4I',f.read(20))
    assert magic==b'glTF' and version==2
    g=json.loads(f.read(length))
nodes={n['name']:n for n in g['nodes']}
for c in ['FL','FR','RL','RR']:
    n=nodes['Steer_'+c]
    assert nodes['Spin_'+c] in [g['nodes'][i] for i in n['children']]
    print(c,n['translation'])
count=0
for n in g['nodes']:
    if 'mesh' in n:
        for p in g['meshes'][n['mesh']]['primitives']:
            assert p.get('mode',4)==4
            count+=g['accessors'][p['indices']]['count']//3
print(count,'triangles',size,'bytes')
print([m['name'] for m in g['materials'] if 'emissiveFactor' in m])

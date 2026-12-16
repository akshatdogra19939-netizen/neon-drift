// Pass GLTFLoader's gltf.scene once. Feed the returned function signed metres
// travelled since the last frame and a steering input from -1 (left) to +1.
export function bindVortex(scene) {
  function find(name) {
    const object = scene.getObjectByName(name);
    if (!object) throw new Error('Missing Vortex node ' + name);
    return object;
  }
  const hubs = ['FL', 'FR', 'RL', 'RR'].map(id => find('Spin_' + id));
  const front = ['FL', 'FR'].map(id => find('Steer_' + id));
  const wheel = find('SteeringWheel');
  const rest = wheel.quaternion.clone();
  let roll = 0;
  return function update(distance, steer) {
    roll = (roll + distance / 0.35) % (2 * Math.PI);
    const angle = -Math.max(-1, Math.min(1, steer)) * 0.38;
    for (const hub of hubs) hub.rotation.z = roll;
    for (const pivot of front) pivot.rotation.y = angle;
    wheel.quaternion.copy(rest);
    wheel.rotateX(angle * 2.95);
  };
}

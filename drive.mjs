// Body axes point forward and right. Positive yaw turns right. SI units.
export const STEP = 1 / 120
const { abs, min, max, sin, cos, sign, tanh, atan2, hypot } = Math
const clamp = (v, a, b) => min(b, max(a, v))
const blend = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * STEP))
const ramp = (a, b, v) => clamp((v - a) / (b - a), 0, 1)
export function createDrive(x, z, yaw) {
  return {
    x,
    z,
    yaw,
    u: 0,
    v: 0,
    rate: 0,
    steer: 0,
    throttle: 0,
    brake: 0,
    lock: 0,
    roll: 0,
    pitch: 0,
    score: 0,
    chain: 0,
    grace: 0,
    drifting: false,
    slip: 0,
    distance: 0,
    impact: false,
  }
}
export function tick(p, input, onRoad, grade = 0) {
  const { gas, reverse, hand, turn } = input
  const mass = 1540,
    inertia = 2520,
    a = 1.39,
    b = 1.42
  const speed = abs(p.u)
  const stopping = (reverse && p.u > 0.08) || (gas && p.u < -0.08)
  p.throttle = blend(p.throttle, stopping ? 0 : gas - reverse, stopping ? 24 : 6)
  p.brake = blend(p.brake, stopping ? 1 : 0, 16)
  p.steer = blend(p.steer, turn, turn * p.steer < 0 ? 10 : turn ? 5.7 : 8.5)
  p.lock = blend(p.lock, hand, hand ? 13 : 6)
  const delta = p.steer * (0.065 + 0.47 / (1 + (speed / 11) ** 2))
  const {power:pull,grip,top}=input.setup||{power:1,grip:1,top:265}
  const accel = pull*p.throttle * (p.throttle > 0 ? 7.3 / (1 + speed * 0.013) : 4.5)
  const resist = 0.38 + 0.00068 * speed * speed + 11.8 * p.brake + 6.5 * p.lock
  const power = p.u + (accel - 9.81 * grade * ramp(0, 2, speed)) * STEP
  let u = sign(power) * max(0, abs(power) - resist * STEP)
  // Saturating bicycle tires, load transfer and reduced rear grip under hard cornering.
  const hard = ramp(10, 22, speed) * ramp(0.42, 0.95, abs(p.steer))
  const load = clamp((resist - accel) * 0.014, -0.085, 0.105)
  const frontMax = mass * 10.8 * (0.51 + load)
  const rearMax = grip*mass * 11.4 * (0.49 - load) * (1 - 0.55 * hard) * (1 - 0.83 * p.lock)
  const slipF = atan2(p.v + a * p.rate, max(3, speed)) - delta * clamp(p.u / 3, -1, 1)
  const slipR = atan2(p.v - b * p.rate, max(3, speed))
  const F = -frontMax * tanh((97000 * slipF) / frontMax)
  const R = -rearMax * tanh((103000 * slipR) / rearMax)
  const slip = atan2(p.v, max(3, speed))
  // Yaw damping and a progressive recovery moment prevent an endless spin.
  const assist = sign(p.u) * slip * (2 + 10 * ramp(0.32, 0.65, abs(slip)))
  p.rate += ((a * F - b * R) / inertia + assist - p.rate * (0.95 + 1.3 * ramp(20, 48, speed))) * STEP
  const low = 1 - ramp(2, 7, speed)
  p.rate = blend(p.rate, (u * Math.tan(delta)) / (a + b), low * 22)
  const dy = p.rate * STEP
  let v = p.v + ((F + R) / mass) * STEP
  u += (F * -Math.sin(delta) * STEP) / mass
  p.u = clamp(u * cos(dy) + v * sin(dy), -11, top/3.6)
  p.v = (v * cos(dy) - u * sin(dy)) * Math.exp(-STEP * (low * 12 + 0.19))
  p.yaw += dy
  p.pitch = blend(p.pitch, clamp((accel - resist * sign(p.u)) * 0.0025, -0.032, 0.024), 7)
  p.roll = blend(p.roll, ((F + R) / mass) * 0.0035, 6)
  const sx = sin(p.yaw),
    cz = cos(p.yaw)
  let vx = p.u * sx + p.v * cz,
    vz = -p.u * cz + p.v * sx
  const X = p.x + vx * STEP,
    Z = p.z + vz * STEP
  p.impact = !onRoad(X, Z)
  if (!p.impact) {
    p.x = X
    p.z = Z
  } else {
    // Slide along the curb, losing the normal component of velocity.
    if (onRoad(X, p.z)) {
      p.x = X
      vz *= -0.15
    } else if (onRoad(p.x, Z)) {
      p.z = Z
      vx *= -0.15
    } else {
      vx *= -0.15
      vz *= -0.15
    }
    const tangent = vx * sx - vz * cz,
      side = vx * cz + vz * sx
    const lost = Math.abs(p.u - tangent)
    const drag = 1 - min(0.15, 0.001 + lost * 0.007)
    p.u = tangent * drag
    p.v = side * drag
    p.rate *= 0.65
    if (abs(tangent) > 1.1) p.yaw += clamp(atan2(side * sign(tangent), abs(tangent)), -0.4, 0.4) * 0.17
  }
  p.distance += p.u * STEP
  p.slip = atan2(p.v, max(0.01, abs(p.u)))
  p.drifting = !p.impact && p.u > 6 && abs(p.slip) > 0.126 && abs(p.slip) < 1.16
  if (p.drifting) {
    p.grace = 0.7
    let points = hypot(p.u, p.v) * abs(p.slip) * 24 * STEP
    p.chain += points
    p.score += points
  } else {
    p.grace -= STEP
    if (p.grace <= 0 || p.impact) p.chain = 0
  }
}

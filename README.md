# Neon Drift

[**Play Neon Drift in your browser**](https://akshatdogra19939-netizen.github.io/neon-drift/)

Explore three districts in a rain-soaked city. Choose a car, slide through the Port Zero practice yard, or press **T** for a 72-second city tour. A desktop keyboard and WebGL 2 are required.

![Car selection in Neon Drift](garage.png)

## Controls

| Keys | Action |
| --- | --- |
| W / S | Accelerate, brake and reverse |
| A / D | Steer |
| Space | Handbrake |
| C | Chase, hood, cockpit or cinematic camera |
| 1 / 2 / 3 / 4 | Downtown, port, heights or drift yard |
| M / H | Toggle map or HUD |
| B / V | Change weather or toggle sound |
| T | Start or stop the city tour |
| R / Esc | Reset or open the garage |

## Run locally

Open the downloaded `Neon-Drift.html` for offline play. To develop from the source, run `python3 -m http.server 8000 --bind 127.0.0.1` and open [the local game](http://127.0.0.1:8000/). Run `node drive-test.mjs` for physics checks and `python3 bundle.py` to regenerate the offline file.

The city uses twelve reusable building designs. The vehicles share a Blender-generated chassis with distinct body shapes and handling. The Web Audio API synthesizes the soundtrack of the street, from the engine to the rain. Traffic follows lanes without collisions. This is a free-roam game.

See [the vehicle build notes](VEHICLE.md) for the Blender workflow. The rendering library is Three.js r180 with GLTFLoader, Reflector and BufferGeometryUtils. The Three.js MIT license is included.

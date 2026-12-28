# Flat Six at Night

A night highway driving game that runs in the browser. Thread through traffic, race bots, or drive with friends.

**[Play it here](https://aimaxer404.github.io/flat-six-at-night/)**

![Sakura Hills at night](docs/cover.jpg)

- 11 cars, each with its own cockpit and exhaust sound
- A 55 km loop with 19 areas: neon city, palm bay, sakura hills, snow pass, torii forest, red canyon, lighthouse coast and more
- Race mode against seven bots
- Rooms for up to six friends
- Works on phones, held sideways

## Drive with friends

1. Press **Friends**, put in your name and press **Create a room**.
2. Send your friends the link or the 5-character code.
3. They press **Join**. The host picks the start, length and traffic, then starts a race or a cruise.

No account and nothing to install. Everybody sees the same traffic.

Players find each other through two public MQTT brokers (EMQX and HiveMQ) and then connect directly over WebRTC, so people in the same room can see each other's IP address. When a network blocks direct links, the game keeps going through the brokers. What goes through the brokers is encrypted with a key made from the room code, but a 5-character code is not a strong secret.

## Controls

| Key | Does |
| --- | --- |
| W A S D or arrows | Drive |
| Space | Handbrake |
| C | Camera |
| B | Look back |
| H | Hide display |
| T, then Q / E | Manual gears |
| L | Headlights |
| P | Pause |
| G | Garage |
| O | Friends |

![Neon City](docs/neon-city.jpg)

## Run it yourself

There is no build step. Serve the folder with any static server and open it:

```bash
python3 -m http.server 8000
```

Then go to `http://localhost:8000`.

## Made with

[three.js](https://threejs.org) and Web Audio. Five of the cars are original designs modelled in code. Other car models and the engine recordings come from other people under Creative Commons licences: see [CREDITS.md](CREDITS.md). Keep those credits if you reuse them.

This is a fan project and is not connected to any car maker.

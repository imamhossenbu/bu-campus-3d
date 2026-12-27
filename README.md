# BU Campus 3D

বরিশাল বিশ্ববিদ্যালয় ক্যাম্পাসের 3D ম্যাপ (পরীক্ষামূলক)।

**ম্যাপ দেখুন:** https://imamhossenbu.github.io/bu-campus-3d/

An interactive 3D map of the University of Barishal campus, built with Three.js. This is a test version and not an official university site. Some positions are approximate.

**হাঁটুন** বোতাম চাপলে একজন মানুষ ভোলা রোডের গেট দিয়ে ঢুকে ক্যাম্পাসে হাঁটে। তালিকা থেকে জায়গা বাছলে সেখানে হেঁটে যায়।

Walking mode (`walk.js`): follow the automatic tour, pick a destination, or walk yourself with WASD, the arrow keys or the on-screen stick. Drag to look around.

## Run locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000

## Credits

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the ODbL
- Roads, trees and fields placed with reference to Esri World Imagery; building looks based on public photos
- [Three.js](https://threejs.org)

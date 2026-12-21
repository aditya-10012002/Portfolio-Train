# Aditya Line

A personal portfolio as a little 3D railway. Scroll and the train runs from station to station: Departure, Origins, Day job, Workshop, Writing, Detours and Terminus. From the Terminus it rides on round the back of the world to the start.

**Live:** https://portfolio-train.adityakr1001.workers.dev

![Scrolling from Departure to Origins: the cream and red train pulls out of the hill-town station and runs to the next platform](docs/screenshots/ride.gif)

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/hero.jpg" alt="Departure station: station sign with the name in katakana, a polaroid portrait, and the train at the platform"><br><sub><b>Departure.</b> The station sign, a polaroid and the train waiting at the platform.</sub></td>
    <td width="50%"><img src="docs/screenshots/st-projects.jpg" alt="Workshop station: projects as paper tickets with screenshots and ink stamps, under a black hole"><br><sub><b>Workshop.</b> Each project is a ticket, stamped if it's still running.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/cab-detours.jpg" alt="Driver's view: the cab windscreen with gauges, a hanging charm and the line curving ahead at a seaside platform"><br><sub><b>Driver's view (V).</b> Ride in the cab, with a speedometer and a clock on your own time.</sub></td>
    <td><img src="docs/screenshots/walk-1.jpg" alt="Inside a green-seated coach with posters on the walls and a reading card about where it all started"><br><sub><b>Walk the coaches.</b> Five coaches, each a part of the story, from the back of the train to the cab.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/st-detours.jpg" alt="Detours station by the sea with a lighthouse, photos from Japan and station ink stamps"><br><sub><b>Detours.</b> Photos, Japan and hobbies by the lighthouse.</sub></td>
    <td align="center"><img src="docs/screenshots/phone-hero.jpg" width="230" alt="The Departure station on a phone screen"><br><sub><b>On a phone.</b></sub></td>
  </tr>
</table>

Two more ways to ride: the driver's view (V) puts you in the cab, and "Walk the coaches" lets you walk through the train while it runs on by itself, from the oldest stories at the back to the present at the front, and on into the cab. "Step off" stops the train at the next station.

Plain HTML, CSS and JavaScript with three.js r128 (vendored in `vendor/`, MIT licence). No build step: serve the folder as static files.

- `index.html`: all the content
- `style.css`: the paper and ticket look
- `main.js`: the 3D world, the train, the station board, the driver's view and the synthesised sound
- `walk.js`: the walk through the coaches ("Walk the coaches"): five coaches and the cab, built at human scale and drawn over the world from inside the moving train. Each coach's posters and cards are in `index.html`, inside `#coaches`
- `img/`: project screenshots, illustrated covers and photos

Deployed as the Cloudflare Worker `portfolio-train`; every push to `main` redeploys it.

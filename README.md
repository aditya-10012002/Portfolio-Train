# Aditya Line

A personal portfolio as a little 3D railway. Scroll and the train runs from station to station: Departure, Origins, Day job, Workshop, Writing, Detours and Terminus. From the Terminus it rides on round the back of the world to the start.

Two more ways to ride: the driver's view (V) puts you in the cab, and "Walk the coaches" lets you walk through the train while it runs on by itself, from the oldest stories at the back to the present at the front, and on into the cab. "Step off" stops the train at the next station.

Plain HTML, CSS and JavaScript with three.js r128 (vendored in `vendor/`, MIT licence). No build step: serve the folder as static files.

- `index.html`: all the content
- `style.css`: the paper and ticket look
- `main.js`: the 3D world, the train, the station board, the driver's view and the synthesised sound
- `walk.js`: the walk through the coaches ("Walk the coaches"): five coaches and the cab, built at human scale and drawn over the world from inside the moving train. Each coach's posters and cards are in `index.html`, inside `#coaches`
- `img/`: project screenshots, illustrated covers and photos

Deployed as the Cloudflare Worker `portfolio-train`; every push to `main` redeploys it.

# Aditya Line

A personal portfolio as a little 3D railway. Scroll and the train runs from station to station: Departure, Origins, Day job, Workshop, Writing, Detours and Terminus. From the Terminus it rides on round the back of the world to the start.

Plain HTML, CSS and JavaScript with three.js r128 (vendored in `vendor/`, MIT licence). No build step: serve the folder as static files.

- `index.html`: all the content
- `style.css`: the paper and ticket look
- `main.js`: the 3D world, the train, the station board and the synthesised sound
- `img/`: project screenshots, illustrated covers and photos

Deployed as the Cloudflare Worker `portfolio-train`; every push to `main` redeploys it.

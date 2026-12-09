# Theater Website

[简体中文](README.md) · English

## Grand Theater

![View of the snowy stage from a seat in the Grand Theater](docs/media/grand-theater.webp)

### Seat selection demo

Choose a seat on the glass seating plan and confirm it to watch the snow fall on stage from your seat.

![Selecting and taking a seat in the Grand Theater](docs/media/grand-seat-demo.gif)

## Small Theater

![View of the Small Theater stage from a seat](docs/media/small-theater.webp)

### Seat selection demo

Pick a seat on the floor plan to enter the theater and see the stage from that seat in 3D.

![Selecting and taking a seat in the Small Theater](docs/media/small-seat-demo.gif)

## Live co-watching and AI guidance

Create or join a room from a theater seat, or open `/#/watch`. WebSocket synchronizes the selected work, progress, chapters, and chat. Each viewer controls a 3D camera from their own seat and can toggle on-stage chat messages.

Co-watching requires both Vite and FastAPI. See the [co-watching setup](backend/README.md) for backend dependencies, DeepSeek configuration, and reverse proxy setup.

## Running locally

From the project directory, run `npm run dev`. Use `npm run build` for a production build and `npm run preview` to preview it.

- Home is at `#/`, the Small Theater overview and seating plan are at `#/shop`, and the Grand Theater is at `#/hall`.
- The Small Theater's 3D hall is at `#/shop/hall`. A seat view can be shared directly, for example `#/shop/seat/A-1-1`.
- The Small Theater floor plan and 3D hall use the same 106-seat dataset. To re-export the scene from the Blender project with materials refined in Tripo, run `tools/export_shop.py`. During export, the procedural wall base color is baked into a texture, and output paths are relative to this project.

# IsoCity

IsoCity is a 3D city builder made with Next.js, TypeScript and Three.js. Plan a street network, manage neighborhoods and follow residents as they travel through your city.

![IsoCity waterfront](src/app/opengraph-image.png)

Made with [Cursor](https://cursor.com).

## Features

-   **3D city building** — Build in the city scene, switch to an aerial view, or follow a resident or vehicle. The minimap tracks the camera.
-   **Dynamic Simulation**:
    -   **Traffic System**: Autonomous vehicles including cars, trains, planes, buses, and seaplanes.
    -   **Trains, bridges, buses, barges, and more**: Vehicles will navigate throughout your city and respect traffic lights.
    -   **Pedestrian System**: Pathfinding and crowd simulation for city inhabitants.
    -   **Economy & Resources**: Resource management, zoning (Residential, Commercial, Industrial), and city growth logic.
-   **Interactive Grid**: Tile-based placement system for buildings, roads, rail, parks, utilities, and more.
-   **State Management**: Save and load functionality for multiple cities.
-   **Responsive Design**: Mobile-friendly interface with touch friendly controls, drawers, and toolbars.

## Tech Stack

-   **Framework**: [Next.js 16](https://nextjs.org/)
-   **Language**: [TypeScript](https://www.typescriptlang.org/)
-   **Graphics** — Three.js and WebGL 2 for IsoCity. HTML5 Canvas for the minimap and terrain previews.
-   **Icons**: Lucide React icons.

## Getting Started

### Prerequisites

-   Node.js (v20.9 or higher)
-   npm
-   A browser with WebGL 2 enabled to play IsoCity

### Installation

1.  **Clone the repository**
    ```bash
    git clone https://github.com/amilich/isometric-city.git
    cd isometric-city
    ```

2.  **Install dependencies**
    ```bash
    npm install
    ```

3.  **Run the development server**
    ```bash
    npm run dev
    ```

4.  **Open the game**
    Visit [localhost:3000](http://localhost:3000) or [localhost:3000/city](http://localhost:3000/city) to start a new city, continue a save or join a co-op room.

## Contributing

Contributions, bug reports, and feature requests are welcome.

## License

Distributed under the MIT License. See `LICENSE` for more information.

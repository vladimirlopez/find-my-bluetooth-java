# Find My Bluetooth (Java)

A local Java web app inspired by Apple Find My for tracking your own Bluetooth devices from your computer.

## What it does

- Scans Bluetooth data from your host machine.
- Shows connected/disconnected status.
- Shows RSSI (signal strength) when available.
- Converts RSSI into a proximity label (`Very close` -> `Very far`).
- Lets you filter devices and hide unneeded ones.
- Includes two map modes:
  - `Radar Mode` (relative local proximity)
  - `Real Map Mode` (OpenStreetMap + browser geolocation + estimated device offset)
- Refreshes automatically every 3 seconds.

## Software used to create this project

- Primary coding assistant: **Codex (GPT-5 coding agent)**
- Runtime: Java 21
- Framework: Spring Boot 3
- Frontend: HTML/CSS/JavaScript
- Version control: Git + GitHub

## Student resources

- Reusable build workflow for any app: [`STUDENT_WORKFLOW.md`](./STUDENT_WORKFLOW.md)
- Ready-to-send explanation email: [`WORKFLOW_EMAIL_TEMPLATE.md`](./WORKFLOW_EMAIL_TEMPLATE.md)

## Run

```bash
cd /Users/vladimir.lopez/Documents/Projects/AI/Thinking Machine Sims/bluetooth-find-my-java
./mvnw spring-boot:run
```

Open:

- http://localhost:8080

## Build

```bash
./mvnw -DskipTests package
```

## Notes and limits

- Current backend implementation is **macOS-first** and uses:
  - `system_profiler SPBluetoothDataType -json`
- RSSI is not always available for every device on every scan.
- Real map mode is an **estimate** from RSSI + your current browser location.
- This app does **not** receive true GPS coordinates from Bluetooth peripherals.

## API

- `GET /api/bluetooth/scan`
- `GET /api/bluetooth/scan?target=airpods`

Returns JSON with:

- `source`
- `scannedAtEpochMs`
- `devices[]`
- `note`

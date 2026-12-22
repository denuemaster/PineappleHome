# PineappleHome

A fast, touch-first wall panel for Home Assistant, built for old wall tablets (Fire HD, cheap Android tablets, iPads in kiosk mode).
It shows dark tiles on a soft wallpaper with rooms in a sidebar. It has big sliders, a thermostat dial, a full-screen alarm keypad, and a doorbell camera that pops up when someone rings.

PineappleHome runs as a small Docker container next to Home Assistant. You set it up in a web admin area: connect it to Home Assistant, then create rooms, add and name lights, switches, blinds, thermostats, locks and sensors, and set up scenes, cameras, the alarm and the doorbell.

- **Light.** The tablet does not load the Home Assistant frontend. The panel needs about 1 MB of memory; the HA frontend needs 40 MB or more.
- **Safe on the wall.** Tablets never get the HA token. They only see the entities on the panel and can only run the actions the panel offers. The alarm can be armed with a countdown, and only a PIN turns it off.
- **Quick to set up.** Your HA areas can be imported as rooms in one step. You can then rename, reorder or remove anything.

![The home view on a wall tablet](docs/screenshots/panel-home.png)

| | |
|---|---|
| ![Light](docs/screenshots/panel-light.png) | ![Thermostat](docs/screenshots/panel-thermostat.png) |
| ![Alarm keypad](docs/screenshots/panel-alarm.png) | ![Doorbell](docs/screenshots/panel-doorbell.png) |
| ![Admin: a room](docs/screenshots/admin-room.png) | ![Admin: add a device](docs/screenshots/admin-add.png) |

The screenshots show a made-up demo home (see *Try it without Home Assistant* below).

## Run

### Docker

Save this as `docker-compose.yml` and run `docker compose up -d`:

```yaml
services:
  pineapplehome:
    image: ghcr.io/denuemaster/pineapplehome:latest
    container_name: pineapplehome
    restart: unless-stopped
    ports:
      - "8080:8080"
    volumes:
      - ./data:/data
```

Or in one line: `docker run -d --name pineapplehome --restart unless-stopped -p 8080:8080 -v ./data:/data ghcr.io/denuemaster/pineapplehome:latest`. Images are built for amd64, arm64 (Raspberry Pi 4/5) and armv7. To build the image yourself, clone the repository and use `build: .` instead of `image:`.

Open `http://<host>:8080/admin`. The first start walks you through three steps:

1. Choose an admin password.
2. Enter the Home Assistant address and a long-lived access token. To create one in HA, go to *Profile → Security → Long-lived access tokens*.
3. Import your areas as rooms, or skip this step and add devices by hand.

Next, open the **tablet link** shown on the overview page once on each wall tablet, for example as the start URL in Fully Kiosk. The tablet keeps its access in a cookie. If you create a new key, every tablet loses access and has to open the new link.

All settings are stored in `./data/config.json` (file mode 600). That file holds the token and the PIN, so back it up somewhere private.

### Proxmox (LXC container)

On the Proxmox host shell:

```sh
git clone https://github.com/denuemaster/PineappleHome.git && cd PineappleHome
bash proxmox/create-lxc.sh
```

This creates a small unprivileged Debian container (1 core, 256 MB RAM, 2 GB disk, DHCP on `vmbr0`, starts on boot) and installs PineappleHome as a systemd service. When it finishes, it prints the admin address. You can change the defaults with environment variables, for example `CTID=150 IP=192.168.1.50/24 GW=192.168.1.1 MEMORY=512 bash proxmox/create-lxc.sh`. The variables are listed at the top of the script.

To update later: `bash proxmox/create-lxc.sh update <ctid>`. Your settings in `/var/lib/pineapplehome` are kept.

To install on an existing Debian or Ubuntu system (a container, a VM or a Raspberry Pi), run `bash proxmox/install.sh` as root.

### Plain Python

Without Docker you need Python 3.9 or newer with aiohttp 3.8 or newer:

```sh
pip install -r requirements.txt
PINEAPPLEHOME_DATA=./data PORT=8080 python app/server.py
```

## Try it without Home Assistant

`scripts/demo_ha.py` is a small stand-in for Home Assistant with a made-up home: six rooms, lights, blinds, thermostats, a lock, an alarm and a camera. Switching things changes their state like in a real home.

```sh
pip install -r requirements.txt
python3 scripts/demo_ha.py &                      # demo Home Assistant on port 8124
PINEAPPLEHOME_DATA=./demo-data python3 app/server.py
```

Open `http://localhost:8080/admin` and connect to `http://127.0.0.1:8124` with any token, for example `demo`.

## Admin area

| Page | What you do there |
|---|---|
| Overview | Connection status, the tablet link, a new key, a live preview |
| Rooms | Name and icon; add devices (search, filters, HA areas); per device: name, icon, how it is shown, whether to ask before switching, move to another room, order |
| Home page | What the Home page shows: all devices or only favourites (with their own order), separated by room or as one list, cameras or not, which scenes |
| Scenes | HA scenes or scripts, or an action of your own (for example `light.turn_off` with a list of entities), with a color and an optional question before it runs |
| Cameras | HA cameras (through HA's proxy) or go2rtc streams (lighter) |
| Security | Alarm entity, tablet PIN, countdown; doorbell trigger (event, binary sensor or toggle), camera, how long the full screen stays |
| Display | Title, language, weather, outdoor temperature; sidebar (automatic: hidden in portrait, or shown or hidden at start; the button next to the title toggles it on the tablet); background (colours per room, sun, a gradient of your own or an uploaded picture, optionally darkened) |
| Home Assistant | Address, token, certificate check |

Changes save automatically, and open tablets reload by themselves.

## Security notes

- Run PineappleHome on your home network only. Do not expose it to the internet.
- The admin area uses a password (PBKDF2), a signed session cookie and a CSRF header. Five wrong passwords lock the login for a minute.
- Tablets can only call actions that are allowlisted for the entities on the panel. Disarming the alarm checks the PIN on the server.

## Licenses

PineappleHome is MIT licensed. It bundles the [Material Design Icons](https://pictogrammers.com/library/mdi/) (Apache 2.0) and the [Inter](https://rsms.me/inter/) font (SIL OFL 1.1, see `app/static/inter-LICENSE.txt`).

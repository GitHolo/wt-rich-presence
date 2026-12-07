# wt-rich-presence - war thunder discord rpc

this is a little headless discord rich presence app for war thunder that shows your current vehicle, br, nation flag, map, and gamemode without eating your fps. it's made in pure typescript with native fetch and discord-rpc. no electron, no gui bloat, just a lightweight cli loop (or a single `.exe` if you don't want to touch node).

![discord rich presence preview](img.png)

### features
- caches all 3,400+ vehicles into memory on startup so it never spams the api mid-match
- shows your current vehicle name, battle rating, and vehicle icon
- shows the actual operator country flag in the corner (with a config option to swap the ussr flag for the modern russian flag)
- detects whether you're in the hangar, test flight, or an actual match
- grabs the current map and gamemode (air rb, ground ab, etc.) and formats it cleanly
- pads rectangular vehicle icons into 1:1 squares on the fly so discord doesn't chop your plane in half

### tech stack
- typescript (logic)
- node.js (runtime)
- discord-rpc (ipc connection)
- native fetch (polling localhost:8111 and startup cache)
- pkg (standalone `.exe` bundling)

### setup (easy way)
1. grab `wt-rich-presence.exe` and `config.json` from releases and put them in the same folder
2. tweak `config.json` if you want to change `ussr_flag_style` (`"russia"` or `"ussr"`)
3. run `wt-rich-presence.exe` while war thunder and discord are open

### setup (from source)
1. clone the repo
2. run `npm install`
3. tweak `config.json` if you want to change `ussr_flag_style` (`"russia"` or `"ussr"`)
4. run `npm start` (or `npm run exe` to build the `.exe` yourself)

### misc
made by me. vehicle data and icons come from [sgambe33's war thunder vehicles api](https://github.com/Sgambe33/WarThunder-Vehicles-API), and flags are from wikimedia commons.
[![license: mit](https://img.shields.io/badge/license-mit-lightgrey.svg)](https://opensource.org/licenses/MIT)

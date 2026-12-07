<div align="center">
  <img src="assets/logo.png" alt="DashQEC" width="420">
  <p><strong>One-click autopilot for Air University QEC evaluation forms.</strong></p>
  <p>
    <img alt="version" src="https://img.shields.io/badge/version-2.3-0b0b0b?style=flat-square">
    <img alt="fork" src="https://img.shields.io/badge/fork-Kamra-d7ff3e?style=flat-square&labelColor=0b0b0b">
    <img alt="chrome" src="https://img.shields.io/badge/Chrome-MV3-8bd3ff?style=flat-square&labelColor=0b0b0b">
  </p>
  <p>A fork of <a href="https://github.com/5h3rd1l/DashQEC">DashQEC by @5h3rd1l</a>, extended for the Kamra campus portal.</p>
</div>

---

DashQEC fills every course, teacher, and online-learning evaluation form for you: pick a default grade, add exceptions, and let it run. It picks your grades, submits each form, and moves to the next one on its own.

## Features

- **Both portals, one extension** — main campus and Kamra campus are detected automatically.
- **Default grade + exceptions** — apply one grade everywhere, then override specific courses or teachers.
- **Handles Kamra's two-step teacher form** — teacher selection followed by course selection.
- **Live progress and report** — watch each form get processed, then review or export the results as CSV.
- **Quiet operation** — suppresses the portal's native alerts and confirmations while it works.

## Supported portals

| Portal       | URL                                | Flow                      |
| ------------ | ---------------------------------- | ------------------------- |
| Main campus  | `portals.au.edu.pk/qec/`           | Teacher → Online → Course |
| Kamra campus | `aackportals.au.edu.pk/Kamra_QEC/` | Course → Teacher → Online |

## Install

1. Download this repo (**Code → Download ZIP**) and extract it.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder.
4. Pin DashQEC from the extensions menu.

## Usage

1. Log in to your QEC portal and open the dashboard.
2. Open the DashQEC popup and pick a **default grade**.
3. Click **Sync portal** to load your courses and teachers.
4. Add **exceptions** for any course or teacher that should get a different grade.
5. Click **Run automation** and let it work through every form.
6. Open the **final report** when it finishes.

## Notes

- Log in to the portal before running automation.
- The extension fills and submits forms for you — review the report afterward.
- Built for Chrome/Chromium (Manifest V3).

---

<div align="center">
  <sub>Thanks to Adil <a href="https://github.com/asdadil10">@asdadil10</a>  for the help on building this. </sub>
</div>
<div align="center">
  <sub>Fork of DashQEC by <a href="https://github.com/5h3rd1l">@5h3rd1l</a></sub>
</div>

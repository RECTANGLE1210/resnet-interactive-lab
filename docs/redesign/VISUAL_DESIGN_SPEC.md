# Visual design specification

The design is an illustrated article: a warm paper background, serif headings, and one large figure per idea.

The tokens live in [index.css](../../src/styles/index.css). There were no separate static mockups. The first rendered version of each primary page served as its prototype and was then revised. Both versions are kept.

| Page | Prototype | Final |
| --- | --- | --- |
| Introduction | [first render](screenshots/first-render/overview-1440.png) | [final](screenshots/final/overview-1440.jpg) |
| Degradation | [first render](screenshots/first-render/lab1-1440.png) | [final](screenshots/final/lab1-1440.jpg) |
| Gradient Flow | [first render](screenshots/first-render/lab2-1440.png) | [final](screenshots/final/lab2-1440.jpg) |
| Loss Landscape | [first render](screenshots/first-render/lab3-1440.png) | [final](screenshots/final/lab3-1440.jpg) |
| Feature Learning | [first render](screenshots/first-render/lab4-1440.png) | [final](screenshots/final/lab4-1440.jpg) |

## Color

| Role | Value |
| --- | --- |
| Background, surface, quiet surface | `#FAFAF7`, `#FFFFFF`, `#F1F1EC` |
| Text: main, secondary, notes | `#20242B`, `#525B66`, `#68717D` |
| Divider, control border | `#E1E4E8`, `#C6CCD3` |
| Plain networks: marks, text | `#C96A3B`, `#A34B25` |
| Residual networks: marks, text | `#326FA8`, `#245783` |
| Keyboard focus | `#2563EB` |
| Switched off, wrong answer, error | `#B42318` |

- A network keeps its color on every page. A 20-layer network uses a dashed line or a lighter bar, so depth never depends on hue.
- Magnitude runs from pale yellow to dark green. Signed feature maps run from purple through a neutral tone to green. Loss and Grad-CAM use viridis. None of these scales uses the network colors.
- Missing values are hatched. They never take the color of zero.

## Type

| Use | Style |
| --- | --- |
| Page title | Source Serif 4, 44 px (Introduction 60 px), on phones 34 px (Introduction 44 px) |
| Section heading | Source Serif 4, 26–30 px |
| Body | Inter, 17 px, line height 1.65, at most 44 rem wide |
| Controls and captions | Inter, 14 px |
| Chart labels | Inter, 12–13 px |
| Layer IDs | JetBrains Mono, 13–14 px |

## Layout

- The content is at most 1,200 px wide. Text stays narrower than figures.
- A figure sits on one white surface with a thin border. On phones, the surface runs edge to edge.
- Controls sit directly above or inside the figure they change.
- Order on every experiment page: title, one or two sentences, main figure, further evidence, "In more detail".

| Page | Main figure |
| --- | --- |
| Introduction | A block drawing with the shortcut switch on the shortcut itself |
| Degradation | Final training error as bars, then the training curves, then test accuracy as arrows |
| Gradient Flow | Plain network, gradient profile and residual network on one horizontal axis |
| Loss Landscape | Two large linked plots on one scale, then a slice |
| Feature Learning | Image, four columns of feature maps and the prediction, with details of the selected channel below |

## Controls and states

| Element | Default | Active | Other states |
| --- | --- | --- | --- |
| Segmented choice | Gray track | White segment with a thin outline | Exposes `aria-pressed` |
| Switch | Dark track | Gray track when off | Disabled, with the reason next to it |
| Epoch control | Replay, Restart, slider, epoch number | Pause replaces Replay | Not rendered for final-only data |
| Feature map tile | Thin outline | 3 px dark outline | Red cross when switched off |
| Decisive channel | Red dot | Same | Named in the accessible label |
| Details | Closed line with a short hint | Open | Content loads when opened |
| Loading, error | Space reserved, message, Retry | | An error never shows older values |

## Motion

Control transitions last 150–200 ms. The two signal animations run once, when asked for, in at most 1.5 s. They are hidden when the reader prefers reduced motion. Replay moves only through recorded epochs.

## Sizes

| Width | Layout |
| --- | --- |
| 1024 px and up | Horizontal navigation, prediction beside the network |
| 768–1023 px | Menu button, landscapes side by side, prediction below the network |
| Below 768 px | One column, contour map instead of 3D by default, vertical block drawing |

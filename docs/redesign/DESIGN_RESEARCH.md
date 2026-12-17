# Design research

Twelve reference pages were opened in Chromium and captured. The text of most of them was also read separately. No code, text or artwork was copied from any of them.

| Page | What was seen | What was taken from it |
| --- | --- | --- |
| [Mechanical Watch](https://ciechanow.ski/mechanical-watch/), [Gears](https://ciechanow.ski/gears/), [GPS](https://ciechanow.ski/gps/) | Figures without frames in the flow of the text. The sentence before a figure names its control. Simplifications are admitted in the text. | Controls attached to the object they change, an instruction in one sentence, conceptual drawings labelled as such |
| [CNN Explainer](https://poloclub.github.io/cnn-explainer/) | Only the header and image gallery loaded in the test browser. The network area stayed empty. | The idea of a network made of its own activation maps, known from its publication and not from this visit |
| [Transformer Explainer](https://poloclub.github.io/transformer-explainer/) | The full model as one picture that opens locally, next to the output probabilities. An introductory tour popped up. | Prediction beside the model, details inside the selected part, no tour |
| [Distill](https://distill.pub/), [Why Momentum Really Works](https://distill.pub/2017/momentum/), [Feature Visualization](https://distill.pub/2017/feature-visualization/) | One main figure, the simple story first and the refinement later, captions naming the exact layer. | Final result first and training history second, limits in captions |
| [TensorFlow Playground](https://playground.tensorflow.org/) | Colors explained next to the network. Dense controls around it. | A legend beside every color scale. The density was avoided. |
| [Seeing Theory, Basic Probability](https://seeing-theory.brown.edu/basic-probability/index.html) | One question and one action per section. | One idea per figure |
| [MLU-Explain, Linear Regression](https://mlu-explain.github.io/linear-regression/) | Serif headings, large figures, short text. | Serif headings over a sans-serif body |
| [The Illustrated Transformer](https://jalammar.github.io/illustrated-transformer/) | Repeated shapes and colors keep their meaning through the page. | One color per network family on every page |

## Principles used here

1. **The data decides the control.** A slider exists only where a history was recorded.
2. **The object is the interface.** Select a block in the network or a feature map, not an entry in a separate list.
3. **Cause and effect stay together.** The prediction remains visible while a channel is switched off.
4. **Answer first, evidence next, method last.** Details open on demand.
5. **Color has one job at a time.** Orange and blue mean plain and residual. Numeric scales use other hues.
6. **Say what the figure cannot show,** in its caption and in plain words.

## Licences

The only new dependency is Source Serif 4 from `@fontsource-variable/source-serif-4`, under the SIL Open Font License 1.1. It is bundled with the site and loads from the same origin.

# Refinement report

Each pass consisted of looking at browser captures, listing defects, fixing them and capturing again. Final captures are in [screenshots/final](screenshots/final/). The first renders are in [screenshots/first-render](screenshots/first-render/).

## Pass 1: scientific correctness

| Defect | Correction |
| --- | --- |
| Switching off the layers of a residual block crossed out the block's output maps. The shortcut still carries a signal there, so the output is not zero. | The maps stay visible, with a note. A test covers it. |
| After a channel was switched off, the other maps looked like results of the intervention. | The page says they show the network before the switch. |
| "The test set was used once" could not be traced to the export. | Now: "It was recorded only for the finished networks". |
| "11 times higher" rounded 10.7 too far. | One decimal below 20. |
| Training error rose above the highest labelled tick. | The axis ends at a round tick above the maximum. |
| Gradient colors used a small part of the scale, so layers looked equal. | The scale follows the recorded range after epoch 0 and has more contrast. |
| Claims in draft text were checked against the data. The order of the two ResNets and the 20-layer gradient comparison were wrong. | Rewritten to match the data. |
| "The gradients can be compared directly" claimed too much. | Now: a difference in loss does not explain a difference in gradient size. |

## Pass 2: usability

| Defect | Correction |
| --- | --- |
| Introduction and Degradation scrolled sideways at 390 px, and Introduction at 768 px. | Cards stack, and bars leave room for their labels. Tests check six widths down to 320 px. |
| 3D axes stayed on top of the contour map. | The contour layout has no 3D scene. A test covers it. |
| 3D surfaces were cut off at 768 px. | Plot height follows the column width. |
| "learning rate ÷ 10" labels overlapped on phones. | A short label is used there. |
| "Epoch" and "loss" were not explained. | Each is explained where it first matters. |
| The second network in Gradient Flow started below the first screen. | A shorter header and chart. It is now visible at 1440 × 900 and starts at the lower edge at 1280 × 800. |
| An axe-core scan found unnamed images, scroll areas without keyboard access, a skipped heading level and a misplaced landmark. | All fixed. The repeat scan found no violations on seven pages at 1440 and 390 px. |

## Pass 3: visual craft

| Defect | Correction |
| --- | --- |
| The "Trained network" label was dark on dark in 3D. | A light label with a leader line. |
| Axis labels in 3D were cut off. | The camera sits further back. |
| The value `0.001` was cut off in the mobile gradient chart. | Wider margin. |
| Headings inside text had loose line spacing on phones. | Their own line height. |
| The gradient block drawing touched its controls. | Added space. |
| The red dot was explained even where no channel had one. | The note appears only when it applies. |
| Confusion matrix headings were cut to five letters. | Full names on wide screens. |

## Beginner walkthrough

This was my own walkthrough, page by page, in the role of a student who knows what a neural network is and has not met ResNets. No students were involved.

| Page | Question | Can it be answered from the page? |
| --- | --- | --- |
| Introduction | What does the shortcut add? | Yes. Set F(x) to zero and switch the shortcut off and on. |
| Degradation | Does more depth always help? | Yes. The first figure shows 0.38% against 4.02%. |
| Gradient Flow | What differs near the image? | Yes, in the opening view. Understanding why needs the drawing beside the title. |
| Loss Landscape | What is this surface? | Mostly. "Nudge all its weights in two directions" remains the hardest idea on the site. |
| Feature Learning | Why did the answer change? | Yes. One switch and one changed prediction. What a channel represents is left open, as it should be. |

## Self-assessment

These scores are my own judgement after pass 3. They are not user ratings.

| Criterion | Before | After | Reason for the remaining gap |
| --- | --- | --- | --- |
| Scientific accuracy | 3/5 | 5/5 | |
| Controls match the data | 2/5 | 5/5 | |
| First-minute clarity | 3/5 | 4/5 | The landscape idea is still abstract. |
| Interaction | 3/5 | 4/5 | On phones, the large prediction sits below the switch. The result is repeated next to it. |
| Visual quality | 2/5 | 4/5 | 3D plots keep some of Plotly's look. |
| Responsive layout | 3/5 | 4/5 | Wide tables scroll inside their frame on phones. |
| Accessibility | 3/5 | 4/5 | Scanned with axe and tested by keyboard, but not with a screen reader. |

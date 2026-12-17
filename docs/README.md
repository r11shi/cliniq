# Project documents

| File | What it is |
|---|---|
| `presentation/ClinIQ-Presentation.pptx` | 21-slide deck with the architecture diagram; speaker notes name the presenter of each slide |
| `presentation/ClinIQ-Presentation-Plan.pdf` | Who presents what: running order, talking points, hand-over lines, likely questions |
| `presentation/ClinIQ-Project-Report.pdf` | Full report split into the four parts, with screenshots, backend flow and ML methodology |
| `presentation/screenshots/` | Screenshots of the live app used in the documents |
| `testing/ClinIQ-Test-Guide.pdf` | Test cases with expected results and a pass/fail column |
| `testing/sample-report-*.pdf` | Four fictional lab reports for testing (marked as samples; no real patient data) |

Presenter names live in `build/team.js`. To rebuild after changing them:

```bash
node docs/build/test-reports.js
IMG=<folder of resized .jpg screenshots + arch.jpg> node docs/build/docs.js
NODE_PATH=<node_modules with pptxgenjs, react, react-dom, react-icons, sharp> IMG=<same folder> APPLY_THEME=<pptx skill>/scripts/apply_theme.js node docs/build/deck.js
```

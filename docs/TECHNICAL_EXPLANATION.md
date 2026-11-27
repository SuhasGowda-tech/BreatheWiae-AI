# Technical Explanation — BreatheWise AI

## Core Algorithmic Details
- **CPCB NAQI Sub-index Linear Interpolation**: Implemented in `src/utils/cpcbAqi.ts` using official breakpoint intervals.
- **Statistical Trend Prediction**: Implemented in `src/utils/predictionEngine.ts` utilizing damped linear regression, diurnal offset mapping, meteorological dispersion adjustment (wind, humidity, temperature, rainfall), and residual median absolute deviation (MAD) uncertainty intervals.
- **PDF Report Rendering**: Implemented in `src/utils/pdfReportGenerator.ts` using `jspdf` vector primitives to draw headers, tables, provenance badges, and Recharts-style bar charts across multi-page A4 documents.

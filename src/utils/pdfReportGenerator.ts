import { jsPDF } from 'jspdf';
import { getAqiCategory } from '../data/demoAirQualityData';
import { getCpcbCategoryColorHex } from './cpcbAqi';
import {
  AnalyticsMetricsSummary,
  ComparisonCitySnapshot,
  DailyPoint,
  DataProvenance,
  HourlyPoint,
  PollutantReading,
  PollutionPredictionResult,
  RemixSuggestion,
  ReportCustomizationConfig,
  ScheduleActivity,
  UrbanLocationDemo,
  WeatherSnapshot,
} from '../types/airQuality';

export interface PdfReportInput {
  city: UrbanLocationDemo;
  aqi: number;
  dominantPollutant: string;
  provenance: DataProvenance;
  weather: WeatherSnapshot;
  pollutants: PollutantReading[];
  hourlyTrend: HourlyPoint[];
  weeklyForecast: DailyPoint[];
  analytics: AnalyticsMetricsSummary;
  config: ReportCustomizationConfig;
  comparisonCities?: ComparisonCitySnapshot[];
  plannerActivities?: ScheduleActivity[];
  plannerSuggestions?: RemixSuggestion[];
  simulatorSummary?: {
    scenarioTitle: string;
    preference: string;
    topOptionTitle: string;
    topOptionAqi: number;
  };
  prediction?: PollutionPredictionResult | null;
}

export interface GeneratedPdfOutput {
  doc: jsPDF;
  fileName: string;
  pageCount: number;
  byteLength: number;
  arrayBuffer: ArrayBuffer;
}

function safeAscii(text: string): string {
  // jsPDF standard Helvetica handles Latin-1; normalize Unicode subscripts/symbols cleanly
  return text
    .replace(/₂/g, '2')
    .replace(/₃/g, '3')
    .replace(/µ/g, 'u')
    .replace(/°/g, ' deg ')
    .replace(/[–—]/g, '-')
    .replace(/[→]/g, '->')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [16, 185, 129];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 16,
    Number.isFinite(g) ? g : 185,
    Number.isFinite(b) ? b : 129,
  ];
}

/**
 * Generates a formatted multi-page A4 PDF report using jsPDF.
 * Yields back to the event loop during generation so UI remains responsive.
 */
export async function buildBreatheWisePdfDoc(
  input: PdfReportInput
): Promise<GeneratedPdfOutput> {
  // Yield microtask so loading spinner renders cleanly before CPU PDF work
  await new Promise((resolve) => setTimeout(resolve, 10));

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  let cursorY = 16;

  const isVerified =
    input.provenance.status === 'live_verified' ||
    input.provenance.status === 'historical_verified';
  const statusTag =
    input.provenance.status === 'live_verified'
      ? 'LIVE VERIFIED DATA (OPEN-METEO / CAMS)'
      : input.provenance.status === 'historical_verified'
      ? 'HISTORICAL VERIFIED DATA (OPEN-METEO / CAMS)'
      : input.provenance.status === 'fallback_demo'
      ? 'SIMULATED DEMO FALLBACK (ILLUSTRATIVE ONLY)'
      : 'SIMULATED DEMONSTRATION DATA (NOT LIVE TELEMETRY)';

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > pageHeight - 18) {
      doc.addPage();
      cursorY = 18;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(safeAscii(title), marginX, cursorY);
    cursorY += 2;
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.5);
    doc.line(marginX, cursorY, marginX + contentWidth, cursorY);
    cursorY += 5;
  };

  const drawWrappedText = (text: string, fontSize = 9.5, color: [number, number, number] = [51, 65, 85]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(safeAscii(text), contentWidth) as string[];
    const blockHeight = lines.length * (fontSize * 0.44) + 2;
    ensureSpace(blockHeight);
    doc.text(lines, marginX, cursorY);
    cursorY += blockHeight;
  };

  // --- Cover / Top Banner ---
  doc.setFillColor(7, 11, 18);
  doc.rect(0, 0, pageWidth, 38, 'F');
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 36.5, pageWidth, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('BreatheWise AI', marginX, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(167, 243, 208);
  doc.text('Air Quality Intelligence & Daily Planning Report', marginX, 22);

  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  const generatedStr = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());
  doc.text(
    safeAscii(`Generated: ${generatedStr} IST | Period: ${input.config.periodLabel}`),
    marginX,
    29
  );

  cursorY = 46;

  // Provenance Banner Box
  if (isVerified) {
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(16, 185, 129);
  } else {
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(245, 158, 11);
  }
  doc.roundedRect(marginX, cursorY, contentWidth, 15, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(isVerified ? 6 : 146, isVerified ? 95 : 64, isVerified ? 70 : 14);
  doc.text(safeAscii(statusTag), marginX + 3, cursorY + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(
    safeAscii(
      `Source: ${input.provenance.providerName} | Observed: ${input.provenance.observedAtDisplay}`
    ),
    marginX + 3,
    cursorY + 11.5
  );
  cursorY += 21;

  // --- Section 1: City & Executive Summary ---
  const aqiCat = getAqiCategory(input.aqi);
  if (input.config.sections.overview_location) {
    drawSectionHeading(`Executive Summary - ${input.city.city}, ${input.city.state}`);
    const [r, g, b] = hexToRgb(aqiCat.accentHex);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(marginX, cursorY, contentWidth, 24, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(r, g, b);
    doc.text(String(input.aqi), marginX + 5, cursorY + 12);

    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(
      safeAscii(`CPCB NAQI Category: ${aqiCat.label} (${aqiCat.range})`),
      marginX + 30,
      cursorY + 9
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(71, 85, 105);
    doc.text(
      safeAscii(
        `Location: ${input.city.city} (${input.city.district}) | Coordinates: ${input.city.coordinatesLabel}`
      ),
      marginX + 30,
      cursorY + 15
    );
    doc.text(
      safeAscii(
        `Dominant Pollutant: ${input.dominantPollutant} | Valid Hourly Slots: ${input.analytics.validHourlyCount}/24`
      ),
      marginX + 30,
      cursorY + 20.5
    );
    cursorY += 29;

    drawWrappedText(
      `${aqiCat.label} guidance: ${aqiCat.description} Everyday context: ${aqiCat.everydayExample}`
    );

    if (input.analytics.averageAqi !== null) {
      drawWrappedText(
        `Period Analytics: Average NAQI ${input.analytics.averageAqi} | Highest ${input.analytics.highestAqi?.value ?? 'N/A'} (${input.analytics.highestAqi?.label ?? 'N/A'}) | Lowest ${input.analytics.lowestAqi?.value ?? 'N/A'} (${input.analytics.lowestAqi?.label ?? 'N/A'}). ${input.analytics.dataCompatibilityNote}`,
        9
      );
    }
  }

  // --- Section 2: Weather ---
  if (input.config.sections.weather) {
    drawSectionHeading('Meteorological Context');
    drawWrappedText(
      `Temperature: ${input.weather.tempC} C | Humidity: ${input.weather.humidityPct}% | Wind: ${input.weather.windKmh} km/h (${input.weather.windDirection}) | Pressure: ${input.weather.pressureHpa} hPa | UV Index: ${input.weather.uvIndex}`
    );
  }

  // --- Section 3: Pollutants ---
  if (input.config.sections.pollutants && input.pollutants.length > 0) {
    drawSectionHeading('Validated Pollutant Concentrations (CPCB NAQI)');
    ensureSpace(12 + input.pollutants.length * 7);

    // Table header
    doc.setFillColor(241, 245, 249);
    doc.rect(marginX, cursorY, contentWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Pollutant', marginX + 2, cursorY + 4.8);
    doc.text('Reading', marginX + 58, cursorY + 4.8);
    doc.text('CPCB Std', marginX + 92, cursorY + 4.8);
    doc.text('WHO Guide', marginX + 122, cursorY + 4.8);
    doc.text('Sub-Index', marginX + 154, cursorY + 4.8);
    cursorY += 7;

    doc.setFont('helvetica', 'normal');
    for (const p of input.pollutants) {
      ensureSpace(7);
      doc.setDrawColor(226, 232, 240);
      doc.line(marginX, cursorY + 6.2, marginX + contentWidth, cursorY + 6.2);
      doc.setTextColor(30, 41, 59);
      doc.text(safeAscii(`${p.symbol} (${p.name})`).slice(0, 32), marginX + 2, cursorY + 4.5);
      doc.text(safeAscii(`${p.value} ${p.unit}`), marginX + 58, cursorY + 4.5);
      doc.text(safeAscii(`${p.cpcbLimit} ${p.unit}`), marginX + 92, cursorY + 4.5);
      doc.text(safeAscii(`${p.whoGuideline} ${p.unit}`), marginX + 122, cursorY + 4.5);
      doc.text(String(p.subIndexAqi), marginX + 154, cursorY + 4.5);
      cursorY += 6.5;
    }
    cursorY += 4;
  }

  // --- Section 4: Hourly Trend + Vector Chart ---
  if (input.config.sections.hourly_trend && input.hourlyTrend.length > 0) {
    drawSectionHeading('24-Hour AQI Pattern');
    const validHours = input.hourlyTrend.filter((h) => Number.isFinite(h.aqi) && h.aqi > 0);
    if (input.config.includeCharts && validHours.length >= 4) {
      ensureSpace(46);
      const chartX = marginX;
      const chartY = cursorY + 2;
      const chartW = contentWidth;
      const chartH = 34;
      const maxVal = Math.max(100, ...validHours.map((h) => h.aqi));

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.rect(chartX, chartY, chartW, chartH, 'FD');

      const barSlotW = chartW / validHours.length;
      validHours.forEach((pt, idx) => {
        const barH = Math.max(2, (pt.aqi / maxVal) * (chartH - 8));
        const [r, g, b] = hexToRgb(getCpcbCategoryColorHex(pt.aqi));
        doc.setFillColor(r, g, b);
        doc.rect(
          chartX + idx * barSlotW + 0.6,
          chartY + chartH - barH - 4,
          Math.max(1.5, barSlotW - 1.2),
          barH,
          'F'
        );
        if (idx % 4 === 0) {
          doc.setFontSize(6.5);
          doc.setTextColor(71, 85, 105);
          doc.text(pt.hourLabel.slice(0, 2), chartX + idx * barSlotW + 0.5, chartY + chartH - 1);
        }
      });
      cursorY = chartY + chartH + 6;
    } else if (validHours.length === 0) {
      drawWrappedText('No valid hourly AQI data available for chart rendering.');
    }
  }

  // --- Section 5: Weekly Trend ---
  if (input.config.sections.weekly_trend && input.weeklyForecast.length > 0) {
    drawSectionHeading('7-Day / Multi-Day Trend');
    for (const day of input.weeklyForecast.slice(0, 7)) {
      drawWrappedText(
        `${day.dayLabel} (${day.dateLabel}): NAQI ${day.aqi} (Range ${day.aqiLow}-${day.aqiHigh}) | Dominant ${day.dominantPollutant} | ${day.condition}`,
        8.8
      );
    }
  }

  // --- Section 6: Multi-City Comparison ---
  if (
    input.config.sections.city_comparison &&
    input.comparisonCities &&
    input.comparisonCities.length > 0
  ) {
    drawSectionHeading('Multi-City Comparison Summary');
    for (const item of input.comparisonCities) {
      const catText = item.aqi !== null ? getAqiCategory(item.aqi).shortLabel : 'Unavailable';
      drawWrappedText(
        `${item.city.city} (${item.provenance.status}): NAQI ${item.aqi ?? 'Unavailable'} (${catText}) | Dominant ${item.dominantPollutant} | PM2.5 ${item.pollutants.pm25 ?? 'N/A'} | PM10 ${item.pollutants.pm10 ?? 'N/A'} | Observed: ${item.provenance.observedAtDisplay}`,
        8.8
      );
    }
  }

  // --- Section 7: AI Daily Planner ---
  if (input.config.sections.ai_planner) {
    drawSectionHeading('AI Daily Planner Summary');
    if (input.plannerSuggestions && input.plannerSuggestions.length > 0) {
      for (const s of input.plannerSuggestions) {
        drawWrappedText(
          `${s.originalTime} -> ${s.suggestedTime} | ${s.originalTitle} (${s.status}) | NAQI ${s.originalAqi ?? 'N/A'} -> ${s.suggestedAqi ?? 'N/A'} | ${s.reason}`,
          8.6
        );
      }
    } else if (input.plannerActivities && input.plannerActivities.length > 0) {
      for (const a of input.plannerActivities) {
        drawWrappedText(
          `${a.timeSlot} (${a.durationMinutes}m): ${a.title} | ${a.environment} | Priority: ${a.priority} | ${a.timeConstraint}`,
          8.6
        );
      }
    } else {
      drawWrappedText('No daily planner activities recorded.');
    }
  }

  // --- Section 8: Trade-off Simulator ---
  if (input.config.sections.tradeoff_simulator && input.simulatorSummary) {
    drawSectionHeading('Trade-off Simulator Summary');
    drawWrappedText(
      `Active Scenario: ${input.simulatorSummary.scenarioTitle} | Priority: ${input.simulatorSummary.preference} | Highlighted Fit: ${input.simulatorSummary.topOptionTitle} (Slot NAQI ${input.simulatorSummary.topOptionAqi}).`
    );
  }

  // --- Section 9: Prediction Engine ---
  if (input.config.sections.aqi_prediction) {
    drawSectionHeading('AQI Trend Prediction & Methodology');
    if (input.prediction && input.prediction.canPredict) {
      drawWrappedText(
        `Model: ${input.prediction.modelType} | Horizon: +${input.prediction.horizonHours}h | Trend Direction: ${input.prediction.trendDirection.replace(/_/g, ' ')} | Current Observed: ${input.prediction.currentObservedAqi} | Predicted Range: ${input.prediction.predictedLowAqi}-${input.prediction.predictedPeakAqi} (+/-${input.prediction.uncertaintyHalfWidth} NAQI band).`,
        9
      );
      for (const lim of input.prediction.limitations) {
        drawWrappedText(`Limitation: ${lim}`, 8.5, [100, 116, 139]);
      }
    } else {
      drawWrappedText(
        input.prediction?.insufficiencyReason ||
          'Prediction data not generated or insufficient valid historical observations.'
      );
    }
  }

  // --- Limitations & Attribution Footer on every page ---
  drawSectionHeading('Data Provenance & Scientific Disclaimer');
  drawWrappedText(
    `${input.provenance.attribution} ${input.provenance.limitations} Note: BreatheWise AI provides educational environmental intelligence and schedule-planning guidance only; it does not diagnose medical risk or guarantee air-quality safety.`,
    8.5,
    [71, 85, 105]
  );

  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 12, marginX + contentWidth, pageHeight - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      safeAscii(`BreatheWise AI | ${input.city.city} | ${isVerified ? 'Verified Feed' : 'Simulated Demo'}`),
      marginX,
      pageHeight - 7
    );
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - marginX, pageHeight - 7, {
      align: 'right',
    });
  }

  const arrayBuffer = doc.output('arraybuffer');
  const slug = input.city.city.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const datePart = new Date().toISOString().slice(0, 10);
  const fileName = `BreatheWise-${slug}-${datePart}.pdf`;

  return {
    doc,
    fileName,
    pageCount,
    byteLength: arrayBuffer.byteLength,
    arrayBuffer,
  };
}

export async function downloadBreatheWisePdf(
  input: PdfReportInput
): Promise<{ fileName: string; pageCount: number; byteLength: number }> {
  const result = await buildBreatheWisePdfDoc(input);
  result.doc.save(result.fileName);
  return {
    fileName: result.fileName,
    pageCount: result.pageCount,
    byteLength: result.byteLength,
  };
}

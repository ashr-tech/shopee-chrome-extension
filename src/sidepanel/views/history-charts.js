import { DAY_MS, fromDayKey } from '../../shared/time.js';
import { chartCard, responsiveChart } from '../charts/chart-card.js';
import { drawColumnChart } from '../charts/column-chart.js';
import { dataTable } from '../charts/data-table.js';
import { drawLineChart } from '../charts/line-chart.js';
import { formatAverage, formatCount, formatDate, formatShortDate } from '../utils/format.js';

const CHART_HEIGHT = 168;

export function historyLineCard({ id, title, subtitle, points, read, format, formatChange }) {
  const series = points.filter((point) => read(point) != null);

  if (series.length < 2) {
    return null;
  }

  const changeText = (index) => (index > 0 ? formatChange(read(series[index]) - read(series[index - 1])) : '–');

  return chartCard({
    id,
    title,
    subtitle,
    renderChart: () => responsiveChart(CHART_HEIGHT, (width) => drawLineChart(width, {
      height: CHART_HEIGHT,
      ariaLabel: title,
      points: series.map((point, index) => ({
        x: fromDayKey(point.day),
        value: read(point),
        axisLabel: formatShortDate(fromDayKey(point.day)),
        tooltip: {
          value: format(read(point)),
          label: formatDate(fromDayKey(point.day)),
          details: index > 0 ? [`${changeText(index)} since the previous record`] : [],
        },
      })),
    })),
    renderTable: () => dataTable({
      caption: title,
      columns: [{ label: 'Day' }, { label: 'Value', numeric: true }, { label: 'Change', numeric: true }],
      rows: series.map((point, index) => [formatDate(fromDayKey(point.day)), format(read(point)), changeText(index)]),
    }),
  });
}

function salesFromHistory(points) {
  const sales = [];

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];

    if (previous.historicalSold == null || current.historicalSold == null) {
      continue;
    }

    const days = Math.max(1, Math.round((fromDayKey(current.day) - fromDayKey(previous.day)) / DAY_MS));
    const sold = Math.max(0, current.historicalSold - previous.historicalSold);

    sales.push({ day: current.day, sold, days, perDay: sold / days });
  }

  return sales;
}

export function dailySalesCard({ id, points }) {
  const sales = salesFromHistory(points);

  if (sales.length === 0) {
    return null;
  }

  const title = 'Units sold per day';

  return chartCard({
    id,
    title,
    subtitle: 'From the change in total sold between the days this page was opened',
    renderChart: () => responsiveChart(CHART_HEIGHT, (width) => drawColumnChart(width, {
      height: CHART_HEIGHT,
      ariaLabel: title,
      points: sales.map((entry) => ({
        value: entry.perDay,
        axisLabel: formatShortDate(fromDayKey(entry.day)),
        tooltip: {
          value: `${formatAverage(entry.perDay)} a day`,
          label: formatDate(fromDayKey(entry.day)),
          details: [entry.days > 1 ? `${formatCount(entry.sold)} sold over ${entry.days} days` : `${formatCount(entry.sold)} sold`],
        },
      })),
    })),
    renderTable: () => dataTable({
      caption: title,
      columns: [{ label: 'Day' }, { label: 'Sold', numeric: true }, { label: 'Days', numeric: true }, { label: 'Per day', numeric: true }],
      rows: sales.map((entry) => [formatDate(fromDayKey(entry.day)), formatCount(entry.sold), formatCount(entry.days), formatAverage(entry.perDay)]),
    }),
  });
}

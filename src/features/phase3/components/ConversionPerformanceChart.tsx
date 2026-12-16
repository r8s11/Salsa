import { ConversionChartSection } from "./ConversionChartSection";

export interface ConversionStage {
  key: string;
  label: string;
}

export interface ConversionPerformanceChartProps {
  /** Stages with labels; shown with denominators when supplied via stage definitions. */
  stages?: Array<{ key: string; label: string; denominator?: number | null }>;
  /** Conversion values keyed by stage key; supplied only for selected stages. */
  conversions?: Record<string, number | null>;
  /** Selected metric selector key; the parent decides. */
  metricKey?: string | null;
  /** Called when the metric selector changes. */
  onMetricKeyChange?: (metricKey: string) => void;
  /** Stage definitions; shown only when supplied. */
  stageDefinitions?: Record<string, string>;
  /** Reporting period; shown only when supplied. */
  reportingPeriod?: string | null;
  loading?: boolean;
  error?: string | null;
}

export function ConversionPerformanceChart({
  stages,
  conversions,
  metricKey,
  onMetricKeyChange,
  stageDefinitions,
  reportingPeriod,
  loading = false,
  error = null,
}: ConversionPerformanceChartProps) {
  if (loading) return <p role="status">Loading conversion performance chart…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!stages || stages.length === 0) {
    return <p role="status">No conversion stages supplied.</p>;
  }

  return (
    <ConversionChartSection
      onMetricKeyChange={onMetricKeyChange}
      metricKey={metricKey}
      stages={stages}
      conversions={conversions}
      stageDefinitions={stageDefinitions}
      reportingPeriod={reportingPeriod}
    />
  );
}

export default ConversionPerformanceChart;

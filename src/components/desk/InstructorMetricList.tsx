import type { ReactNode } from "react";
import type { InstructorMetric, AdminInstructorMetricKey, OwnerInstructorMetricKey } from "../../shared/analytics/instructorStats";
import "./instructorStats.css";

const METRIC_LABELS = {
  view: ["Profile visits", "Distinct eligible visitors per day."],
  inquiries: ["Inquiries", "New inquiries created in this period."],
  replied: ["Replied", "Inquiries with a first provider reply in this period."],
  two_way: ["Two-way conversations", "Inquiries where the student first replied after a provider reply in this period."],
  appearance: ["Search appearances", "Times the listing appeared in directory results."],
  book_click: ["Book Instructor clicks", "Clicks that opened the inquiry form."],
  accepted: ["Accepted", "Inquiries marked Accepted by the instructor. Not reservations."],
  completed: ["Marked completed", "Inquiries marked Completed by the instructor. Not verified attendance."],
} satisfies Partial<Record<OwnerInstructorMetricKey | AdminInstructorMetricKey, [string, string]>>
  & Record<AdminInstructorMetricKey, [string, string]>;

const UNMEASURED_LABELS = {
  not_tracked: "Not tracked yet",
  no_denominator: "No inquiries to measure yet",
  suppressed: "Too few to show",
};

const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const countFormatter = new Intl.NumberFormat("en-US");

export default function InstructorMetricList<Key extends OwnerInstructorMetricKey | AdminInstructorMetricKey>({ keys, metrics, afterValue }: {
  keys: readonly Key[];
  metrics: Record<Key, InstructorMetric>;
  afterValue?: (key: Key) => ReactNode;
}) {
  return (
    <dl className="instructor-metrics">
      {keys.map((key) => {
        const [label, description] = METRIC_LABELS[key];
        const metric = metrics[key];
        return (
          <div className="instructor-metrics__row" key={key}>
            <dt><strong>{label}</strong><span className="instructor-metrics__detail">{description}</span></dt>
            <dd>
              <div className={afterValue && key === "book_click" ? "instructor-metrics__pair" : undefined}>
                <div>
                  <strong className="instructor-metrics__value">
                    {metric.state === "measured" ? countFormatter.format(metric.value) : UNMEASURED_LABELS[metric.state]}
                  </strong>
                  {metric.state === "measured" && (
                    <span className="instructor-metrics__detail">
                      Counting since <time dateTime={metric.since}>{dateFormatter.format(new Date(metric.since))}</time>
                    </span>
                  )}
                </div>
                {afterValue?.(key)}
              </div>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

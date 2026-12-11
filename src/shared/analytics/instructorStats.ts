export type InstructorMetric =
  | { state: "measured"; value: number; since: string }
  | { state: "not_tracked" | "no_denominator" | "suppressed"; value: null; since: null };

export type AdminInstructorMetricKey = "inquiries" | "replied" | "accepted" | "completed";
export type OwnerInstructorMetricKey = AdminInstructorMetricKey | "view" | "two_way" | "appearance" | "book_click";

type InstructorStats<Key extends string> = Record<"days_7" | "days_30", Record<Key, InstructorMetric>>;
export type InstructorOwnerStats = InstructorStats<OwnerInstructorMetricKey>;
export type AdminInstructorStats = InstructorStats<AdminInstructorMetricKey>;

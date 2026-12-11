import type { EntityDetail } from "../../features/entities/model";

export function buildEntityStructuredData(detail: EntityDetail | null | undefined, origin: string): Record<string, unknown> | null;

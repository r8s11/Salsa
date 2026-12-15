
export interface LoadingSkeletonProps {
  [key: string]: unknown;
}

export function LoadingSkeleton(props: LoadingSkeletonProps = {}) {
  return <div data-component="LoadingSkeleton">{String(props.label ?? "LoadingSkeleton")}</div>;
}

export default LoadingSkeleton;

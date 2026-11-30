export default function Codicon({
  name,
  size = 16,
  className = "",
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  return (
    <i
      className={`codicon codicon-${name} ${className}`}
      style={{ fontSize: size }}
      aria-hidden="true"
    />
  );
}

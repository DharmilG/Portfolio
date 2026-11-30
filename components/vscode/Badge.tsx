export default function Badge({
  count,
  className = "",
}: {
  count: number;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-vscode-badge-bg px-[5px] text-[11px] font-semibold leading-none text-vscode-badge-fg ${className}`}
    >
      {count}
    </span>
  );
}

/** Small inline SVG flags (emoji flags render as letters on Windows). 30×20, 3:2. */
export function Flag({ code }: { code: "en" | "pt" | "es" }) {
  const common = { width: 30, height: 20, viewBox: "0 0 30 20", "aria-hidden": true, className: "block rounded-[3px] shadow-sm" } as const;
  if (code === "pt")
    return (
      <svg {...common}>
        <rect width="30" height="20" fill="#009c3b" />
        <path d="M15 2.2 27.2 10 15 17.8 2.8 10z" fill="#ffdf00" />
        <circle cx="15" cy="10" r="4.6" fill="#002776" />
        <path d="M10.6 9.1c2.9-.5 6.1.1 8.7 1.6" stroke="#fff" strokeWidth=".8" fill="none" />
      </svg>
    );
  if (code === "es")
    return (
      <svg {...common}>
        <rect width="30" height="20" fill="#aa151b" />
        <rect y="5" width="30" height="10" fill="#f1bf00" />
      </svg>
    );
  // en → United States
  return (
    <svg {...common}>
      <rect width="30" height="20" fill="#fff" />
      {[0, 2, 4, 6, 8, 10, 12].map((i) => (
        <rect key={i} y={(i * 20) / 13} width="30" height={20 / 13} fill="#b22234" />
      ))}
      <rect width="12.5" height={(20 / 13) * 7} fill="#3c3b6e" />
      {[1.6, 4.2, 6.8, 9.4].map((y, r) =>
        [1.6, 4.1, 6.6, 9.1, 11.0].slice(0, r % 2 ? 4 : 5).map((x) => <circle key={`${x}-${y}`} cx={r % 2 ? x + 1.25 : x} cy={y} r=".55" fill="#fff" />),
      )}
    </svg>
  );
}

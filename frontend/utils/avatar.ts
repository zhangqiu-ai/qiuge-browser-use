const escapeSvgText = (value: string) =>
  value.replace(/[&<>"']/g, (char) => {
    const replacements: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return replacements[char] || char;
  });

export const getDefaultAvatarDataUrl = (name?: string | null) => {
  const label = (name || "QG").trim().slice(0, 2).toUpperCase() || "QG";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256" role="img" aria-label="QiuGe avatar">
  <defs>
    <linearGradient id="bg" x1="40" y1="24" x2="216" y2="232" gradientUnits="userSpaceOnUse">
      <stop stop-color="#fff7d6"/>
      <stop offset="0.48" stop-color="#dff7ef"/>
      <stop offset="1" stop-color="#e6edff"/>
    </linearGradient>
  </defs>
  <rect width="256" height="256" rx="128" fill="url(#bg)"/>
  <circle cx="87" cy="105" r="18" fill="#111827"/>
  <circle cx="169" cy="105" r="18" fill="#111827"/>
  <path d="M86 154c18 22 66 22 84 0" fill="none" stroke="#111827" stroke-width="14" stroke-linecap="round"/>
  <text x="128" y="220" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="34" font-weight="700" fill="#111827">${escapeSvgText(label)}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

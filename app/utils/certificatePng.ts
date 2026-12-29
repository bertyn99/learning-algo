export interface CertificatePngPayload {
  brand: string;
  title: string;
  subtitle: string;
  recipientName: string;
  rankLabel: string;
  worldsLine: string;
  isGrandArchmage: boolean;
  stats: ReadonlyArray<{ label: string; value: string }>;
  footerLine: string;
}

/**
 * Generates and downloads a 1200x800 PNG mastery certificate client-side.
 * Dynamically imported so canvas drawing code stays out of the initial bundle.
 */
export function downloadCertificatePng(payload: CertificatePngPayload): void {
  if (typeof document === "undefined") {
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 800;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Deep Sanctum Background
  const bg = ctx.createLinearGradient(0, 0, 1200, 800);
  bg.addColorStop(0, "#0B0E17");
  bg.addColorStop(0.5, "#131A2D");
  bg.addColorStop(1, "#0B0E17");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 800);

  // Outer & Inner Ornate Borders
  ctx.strokeStyle = payload.isGrandArchmage ? "#FBBF24" : "#8CE5C6";
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, 1128, 728);
  ctx.strokeStyle = "rgba(140, 229, 198, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(52, 52, 1096, 696);

  // Brand Header
  ctx.textAlign = "center";
  ctx.fillStyle = "#8CE5C6";
  ctx.font = "bold 24px monospace";
  ctx.fillText(payload.brand, 600, 120);

  // Main Title
  ctx.fillStyle = payload.isGrandArchmage ? "#FDE68A" : "#FFFFFF";
  ctx.font = "bold 46px sans-serif";
  ctx.fillText(payload.title, 600, 192);

  // Subtitle
  ctx.fillStyle = "#A8A29E";
  ctx.font = "22px sans-serif";
  ctx.fillText(payload.subtitle, 600, 255);

  // Recipient Name
  ctx.fillStyle = "#8CE5C6";
  ctx.font = "bold 56px sans-serif";
  ctx.fillText(payload.recipientName, 600, 338);

  // Rank Pill
  ctx.fillStyle = payload.isGrandArchmage ? "#FBBF24" : "#C4B5FD";
  ctx.font = "bold 24px monospace";
  ctx.fillText(payload.rankLabel, 600, 396);

  // Mastered Worlds
  ctx.fillStyle = "#E7E5E4";
  ctx.font = "20px sans-serif";
  ctx.fillText(payload.worldsLine, 600, 458);

  // Stats Row
  payload.stats.forEach((box, idx) => {
    const cx = 280 + idx * 320;
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    ctx.fillRect(cx - 125, 515, 250, 110);
    ctx.strokeStyle = "rgba(140,229,198,0.28)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 125, 515, 250, 110);

    ctx.fillStyle = "#8CE5C6";
    ctx.font = "bold 34px monospace";
    ctx.fillText(box.value, cx, 568);

    ctx.fillStyle = "#A8A29E";
    ctx.font = "16px sans-serif";
    ctx.fillText(box.label.toUpperCase(), cx, 604);
  });

  // Footer Date
  ctx.fillStyle = "#78716C";
  ctx.font = "18px monospace";
  ctx.fillText(payload.footerLine, 600, 706);

  const link = document.createElement("a");
  link.download = "algorune-mastery-certificate.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

import { ProductBlueprintDTO } from "../types/ai-product-copilot.types";
import { escapeHtml } from "@/shared/lib/html-escape";

function escapePdfText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

export function synthesizePdfDocument(blueprint: ProductBlueprintDTO): Buffer {
  const lines: string[] = [
    `Title: ${blueprint.title}`,
    `Subtitle: ${blueprint.subtitle}`,
    `Target Audience: ${blueprint.targetAudience}`,
    "",
    "--- Table of Contents ---",
    ...blueprint.chapters.map((c) => `Chapter ${c.chapterNumber}: ${c.title}`),
    "",
    "--- Content & Summaries ---",
    ...blueprint.chapters.flatMap((c) => [
      `[Chapter ${c.chapterNumber}] ${c.title}`,
      `Summary: ${c.summary}`,
      `Key Points: ${c.keyTakeaways.join(" | ")}`,
      "",
    ]),
  ];

  let streamContent = "BT\n/F1 12 Tf\n50 740 Td\n18 TL\n";
  for (const line of lines.slice(0, 36)) {
    const escaped = escapePdfText(line.trim());
    streamContent += `(${escaped}) '\n`;
  }
  streamContent += "ET\n";

  const streamBuf = Buffer.from(streamContent, "utf-8");

  const obj1 = "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n";
  const obj2 = "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n";
  const obj3 =
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n";
  const obj4 = `4 0 obj\n<< /Length ${streamBuf.length} >>\nstream\n${streamContent}endstream\nendobj\n`;
  const obj5 = "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n";

  const header = "%PDF-1.4\n";
  const offsets = [0];

  let currentOffset = header.length;
  offsets.push(currentOffset);
  currentOffset += obj1.length;
  offsets.push(currentOffset);
  currentOffset += obj2.length;
  offsets.push(currentOffset);
  currentOffset += obj3.length;
  offsets.push(currentOffset);
  currentOffset += obj4.length;
  offsets.push(currentOffset);
  currentOffset += obj5.length;

  const xrefOffset = currentOffset;
  let xref = `xref\n0 6\n0000000000 65535 f \n`;
  for (let i = 1; i <= 5; i++) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  const fullPdfStr = header + obj1 + obj2 + obj3 + obj4 + obj5 + xref + trailer;

  return Buffer.from(fullPdfStr, "utf-8");
}

export function renderBlueprintHtmlGuide(
  blueprint: ProductBlueprintDTO,
  creatorName = "AN LINKS Creator"
): string {
  const chaptersHtml = blueprint.chapters
    .map(
      (ch) => `
      <section style="margin-bottom:28px;padding:20px;border:1px solid #e2e8f0;border-radius:12px;background:#ffffff;break-inside:avoid;">
        <h2 style="margin:0 0 8px 0;color:#0f172a;font-size:18px;">الفصل ${ch.chapterNumber}: ${escapeHtml(ch.title)}</h2>
        <p style="margin:0 0 12px 0;color:#475569;line-height:1.7;">${escapeHtml(ch.summary)}</p>
        <ul style="margin:0 0 12px 0;padding-right:20px;color:#0f172a;">
          ${ch.keyTakeaways.map((k) => `<li style="margin-bottom:4px;">${escapeHtml(k)}</li>`).join("")}
        </ul>
        <div style="white-space:pre-wrap;font-size:14px;line-height:1.8;color:#334155;background:#f8fafc;padding:12px;border-radius:8px;">${escapeHtml(ch.contentMarkdown)}</div>
      </section>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(blueprint.title)} | AN LINKS</title>
  <style>
    body { font-family: system-ui, -apple-system, 'Cairo', Tahoma, sans-serif; background:#f1f5f9; color:#0f172a; margin:0; padding:24px; }
    .container { max-width:820px; margin:0 auto; }
    .toolbar { display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; }
    .btn { background:#10b981; color:#052e16; border:none; padding:10px 18px; border-radius:10px; font-weight:700; cursor:pointer; }
    @media print { .toolbar { display:none; } body { background:#fff; padding:0; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="toolbar">
      <span style="font-size:12px;color:#64748b;">بواسطة: ${escapeHtml(creatorName)} • AN LINKS Digital Edition</span>
      <button class="btn" onclick="window.print()">حفظ / طباعة كملف PDF</button>
    </div>
    <header style="padding:28px;border-radius:16px;background:linear-gradient(135deg,#0f172a,#1e293b);color:#f8fafc;margin-bottom:24px;">
      <h1 style="margin:0 0 8px 0;font-size:26px;color:#4edea3;">${escapeHtml(blueprint.title)}</h1>
      <p style="margin:0 0 12px 0;font-size:15px;color:#cbd5e1;">${escapeHtml(blueprint.subtitle)}</p>
      <span style="font-size:12px;background:rgba(78,222,163,0.15);color:#4edea3;padding:4px 10px;border-radius:999px;">الفئة المستهدفة: ${escapeHtml(blueprint.targetAudience)}</span>
    </header>
    ${chaptersHtml}
  </div>
</body>
</html>`;
}

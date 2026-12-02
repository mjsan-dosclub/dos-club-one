import "server-only";
import path from "node:path";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { PDFDocument } from "pdf-lib";
import QRCode from "qrcode";
import { printedName, sessionDateLong, verifyUrl } from "@/lib/certificate";
import palette from "./palette.json";

// Draws the Participation certificate over the approved background (docs/certificate/SPEC.md, spike OQ-41).
// Positions are the spec's CSS pixels on a 1308 x 924 page; everything is drawn at SCALE x for a sharp file.
const W = 1308;
const H = 924;
const SCALE = 2;
const ROOT = process.cwd();
const fontsReady = (() => {
  let done = false;
  return () => {
    if (done) return;
    GlobalFonts.registerFromPath(path.join(ROOT, "assets/fonts/Lora-VF.ttf"), "Lora");
    GlobalFonts.registerFromPath(path.join(ROOT, "assets/fonts/Poppins-Bold.ttf"), "Poppins");
    done = true;
  };
})();

export type CertificateFace = { kind?: "PARTICIPATION" | "RECOGNITION"; certificateId: string; recipientName: string; certificateTitle: string; sessionDate: string };

export async function renderCertificatePng(c: CertificateFace): Promise<Buffer> {
  fontsReady();
  const canvas = createCanvas(W * SCALE, H * SCALE);
  const x = canvas.getContext("2d");
  x.scale(SCALE, SCALE);
  x.drawImage(await loadImage(path.join(ROOT, "assets/certificate-bg.png")), 0, 0, W, H);
  const line = (text: string, top: number, size: number, weight: number, color: string, spacing = 0, family = "Lora") => {
    x.font = `${weight} ${size}px ${family}`;
    x.fillStyle = color;
    x.letterSpacing = `${spacing}px`;
    x.textBaseline = "top";
    x.textAlign = "left";
    const w = x.measureText(text).width - spacing; // centre the visible letters, not the trailing space
    x.fillText(text, (W - w) / 2, top);
  };
  const speaker = c.kind === "RECOGNITION";
  line(speaker ? "RECOGNITION" : "PARTICIPATION", 196, 70, 400, palette.title, 5);
  line("CERTIFICATE", 274, 66, 700, palette.certificateWord, 4);
  line("THIS CERTIFICATE IS PRESENTED TO", 376, 21, 400, palette.body, 3.5);
  line(printedName(c.recipientName), 424, 52, 700, palette.recipient, 1, "Poppins");
  x.fillStyle = palette.rule;
  x.fillRect(237, 495, 833, 3);
  for (const left of [232, 1065]) {
    x.beginPath();
    x.arc(left + 5.5, 496.5, 4.25, 0, Math.PI * 2);
    x.fillStyle = palette.white;
    x.fill();
    x.lineWidth = 2.5;
    x.strokeStyle = palette.rule;
    x.stroke();
  }
  if (speaker) {
    line("in recognition of your valuable contribution as a speaker", 522, 19, 400, palette.body);
    line("at Opensource Friday Session on", 548, 19, 400, palette.body);
    line(c.certificateTitle, 580, 25, 700, palette.certificateTitle);
    line(`on ${sessionDateLong(c.sessionDate)}, with thanks for sharing your knowledge`, 620, 19, 400, palette.body);
    line("with the Descience Opensource Club community.", 646, 19, 400, palette.body);
  } else {
    line("for participating at Opensource Friday Session on", 545, 19, 400, palette.body);
    line(c.certificateTitle, 572, 25, 700, palette.certificateTitle);
    line(`on ${sessionDateLong(c.sessionDate)} via Zoom Meeting, organized by Descience Opensource Club.`, 612, 19, 400, palette.body);
  }
  const qr = await QRCode.toBuffer(verifyUrl(c.certificateId), { margin: 0, width: 56 * SCALE });
  x.drawImage(await loadImage(qr), 630, 858, 56, 56);
  x.font = "400 10px Lora";
  x.letterSpacing = "0px";
  x.fillStyle = palette.body;
  x.textAlign = "left";
  x.fillText(`Verify: ${c.certificateId}`, 696, 876);
  return canvas.toBuffer("image/png");
}

export async function renderCertificatePdf(c: CertificateFace, title: string): Promise<Uint8Array> {
  const png = await renderCertificatePng(c);
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setCreator("DOS Club One");
  const page = pdf.addPage([W, H]);
  page.drawImage(await pdf.embedPng(png), { x: 0, y: 0, width: W, height: H });
  return pdf.save();
}

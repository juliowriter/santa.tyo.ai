import { originFor } from "./site";
import { escapeHtml } from "./alerts";
import { sendEmail } from "./messaging/email";
import type { Kid, Order } from "./orders";
import type { Lang } from "@/domain/catalog";

const T: Record<Lang, {
  subject: (names: string) => string; hello: string; ready: (names: string) => string; watch: (n: string) => string;
  tip: string; tv: string; giftSubject: (from: string) => string; giftIntro: (from: string) => string; keep: string; footer: string;
}> = {
  en: {
    subject: (n) => `🎅 Santa's video for ${n} is ready!`,
    hello: "Ho ho ho!",
    ready: (n) => `Santa recorded a special message for ${n}. Tap below to watch.`,
    watch: (n) => `Watch ${n}'s video`,
    tip: "Tip: film the reaction! It's the best part. 📱",
    tv: "Watch on TV: open the link on your phone and tap the AirPlay or Chromecast icon in the player, or download the MP4.",
    giftSubject: (f) => `🎁 ${f} sent a message from Santa!`,
    giftIntro: (f) => `${f} asked Santa to record a special message. Open it together on Christmas Eve!`,
    keep: "Your video stays online until January 31 — download the MP4 to keep it forever.",
    footer: "Questions? Just reply to this email.",
  },
  pt: {
    subject: (n) => `🎅 O vídeo do Papai Noel para ${n} está pronto!`,
    hello: "Ho ho ho!",
    ready: (n) => `O Papai Noel gravou uma mensagem especial para ${n}. Toque abaixo para assistir.`,
    watch: (n) => `Assistir ao vídeo de ${n}`,
    tip: "Dica: filme a reação! É a melhor parte. 📱",
    tv: "Ver na TV: abra o link no celular e toque no ícone de AirPlay ou Chromecast do player, ou baixe o MP4.",
    giftSubject: (f) => `🎁 ${f} mandou uma mensagem do Papai Noel!`,
    giftIntro: (f) => `${f} pediu ao Papai Noel uma mensagem especial. Abram juntos na noite de Natal!`,
    keep: "O vídeo fica no ar até 31 de janeiro — baixe o MP4 para guardar para sempre.",
    footer: "Dúvidas? É só responder este e-mail.",
  },
  es: {
    subject: (n) => `🎅 ¡El video de Santa para ${n} está listo!`,
    hello: "¡Jo, jo, jo!",
    ready: (n) => `Santa grabó un mensaje especial para ${n}. Toca abajo para verlo.`,
    watch: (n) => `Ver el video de ${n}`,
    tip: "Consejo: ¡graba la reacción! Es la mejor parte. 📱",
    tv: "Ver en la TV: abre el enlace en tu teléfono y toca el ícono de AirPlay o Chromecast del reproductor, o descarga el MP4.",
    giftSubject: (f) => `🎁 ¡${f} te envió un mensaje de Santa!`,
    giftIntro: (f) => `${f} le pidió a Santa un mensaje especial. ¡Ábranlo juntos en Nochebuena!`,
    keep: "El video estará disponible hasta el 31 de enero — descarga el MP4 para guardarlo para siempre.",
    footer: "¿Preguntas? Solo responde este correo.",
  },
};

const lang = (l: string): Lang => (l === "pt" || l === "es" ? l : "en");
const joinNames = (ns: string[], l: Lang) => (ns.length <= 1 ? ns.join("") : `${ns.slice(0, -1).join(", ")} ${l === "en" ? "and" : l === "pt" ? "e" : "y"} ${ns.at(-1)}`);

function layout(body: string) {
  return `<!doctype html><html><body style="margin:0;background:#0f1a2e;font-family:Georgia,'Times New Roman',serif;color:#fdf6e3">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">${body}</div></body></html>`;
}

function button(href: string, label: string) {
  return `<p style="margin:18px 0"><a href="${href}" style="display:inline-block;background:#c8102e;color:#fff;text-decoration:none;padding:14px 22px;border-radius:999px;font-family:Arial,sans-serif;font-weight:bold;font-size:16px">▶ ${escapeHtml(label)}</a></p>`;
}

export async function sendOrderEmails(order: Order, kids: Kid[]) {
  const l = lang(order.locale);
  const t = T[l];
  const app = originFor(order.host);
  const ready = kids.filter((k) => k.status === "ready");
  const names = joinNames(ready.map((k) => k.name), l);
  const buttons = ready.map((k) => button(`${app}/v/${k.id}`, t.watch(k.name))).join("");
  const p = (s: string) => `<p style="font-size:17px;line-height:1.5">${s}</p>`;
  const small = (s: string) => `<p style="font-size:13px;line-height:1.5;color:#c9c2ae">${s}</p>`;

  const buyer = layout(
    `<h1 style="color:#f3d58a;font-weight:normal">${t.hello}</h1>${p(escapeHtml(t.ready(names)))}${buttons}${p(escapeHtml(t.tip))}${small(escapeHtml(t.tv))}${small(escapeHtml(t.keep))}` +
      `${small(`<a style="color:#f3d58a" href="${app}/o/${order.id}">${app.replace(/^https?:\/\//, "")}/o/${order.id}</a>`)}${small(escapeHtml(t.footer))}`,
  );
  const r1 = await sendEmail(order.email, t.subject(names), buyer, { kind: "order_ready", orderId: order.id });
  if (!r1.ok) throw new Error(`buyer email failed: ${r1.error}`);

  if (order.giftToEmail) {
    const from = order.giftFrom || order.email.split("@")[0];
    const note = order.giftNote ? `<blockquote style="border-left:3px solid #f3d58a;margin:16px 0;padding:4px 14px;font-style:italic;font-size:17px">${escapeHtml(order.giftNote)}<br>— ${escapeHtml(from)}</blockquote>` : "";
    const gift = layout(`<h1 style="color:#f3d58a;font-weight:normal">🎁</h1>${p(escapeHtml(t.giftIntro(from)))}${note}${buttons}${p(escapeHtml(t.tip))}${small(escapeHtml(t.tv))}${small(escapeHtml(t.keep))}`);
    const r2 = await sendEmail(order.giftToEmail, t.giftSubject(from), gift, { kind: "gift", orderId: order.id });
    if (!r2.ok) console.error("[email] gift email failed", order.id, r2.error); // buyer still has the link + share button
  }
}

import dotenv from "dotenv";
import { Markup, Telegraf } from "telegraf";

dotenv.config();

const { BOT_TOKEN, GROUP_CHAT_ID } = process.env;

if (!BOT_TOKEN) {
  throw new Error("BOT_TOKEN is not set. Copy .env.example to .env and fill in your token.");
}

const bot = new Telegraf(BOT_TOKEN);

const STEP_ONE_TEXT = `1-QADAM — QISQA ANKETA

Iltimos, quyidagi ma'lumotlarni yuboring:

👤 F.I.O
🎂 Bola yoshi
📍 Yashash shahri
📞 Telefon raqam`;

const STEP_TWO_TEXT = `2-QADAM — VIDEO YUBORISH

📌 Iltimos, farzandingiz ishtirokida 1-2 daqiqalik video yozib, shu bot orqali yuboring.

VIDEO MAZMUNI:

Bola o'z hayotidan bitta rost va qiziqarli voqeani aytib beradi.

👉 Video quyidagi formatlarda bo'lishi mumkin:
- bola mustaqil hikoya qiladi
- yoki ota-ona bilan suhbat shaklida (savol-javob tarzida)

Quyidagi yo'nalishlardan biri bo'lishi mumkin:
- kulgili holat
- xato qilgan vaziyat
- noqulay holat
- yoki "men shunaqa qilib qo'ygandim..." degan voqea

VIDEO TALABLARI:

✅ bola kadrda aniq ko'rinsin (yuz ochiq)
✅ ovoz tushunarli bo'lsin
✅ bola tabiiy va erkin gapirsin
✅ ota-ona savol berishi mumkin, lekin javoblar boladan chiqishi kerak
❌ matn yodlab aytilmasin
✅ davomiyligi: 1-2 daqiqa

MUHIM:

✨ Video samimiy va tabiiy bo'lishi kerak.
✨ Ortiqcha tayyorgarlik va rolli ijro tavsiya etilmaydi.`;

const VIDEO_ACCEPTED_TEXT = `✅ Video qabul qilindi.

Rahmat. Videongiz muvaffaqiyatli qabul qilindi. Tez orada ko'rib chiqiladi.`;

const QUESTION_FLOW = [
  { key: "fullName", prompt: "👤 F.I.O ni yuboring:" },
  { key: "childAge", prompt: "🎂 Bola yoshini yuboring:" },
  { key: "city", prompt: "📍 Yashash shahrini yuboring:" },
  { key: "phone", prompt: "📞 Telefon raqamni yuboring:" }
];

const UZBEKISTAN_CITIES = [
  "Toshkent shahri",
  "Toshkent viloyati",
  "Andijon",
  "Buxoro",
  "Farg'ona",
  "Jizzax",
  "Xorazm",
  "Namangan",
  "Navoiy",
  "Qashqadaryo",
  "Qoraqalpog'iston",
  "Samarqand",
  "Sirdaryo",
  "Surxondaryo"
];

const sessions = new Map();

const cityKeyboard = Markup.keyboard(
  UZBEKISTAN_CITIES.map((city) => [city])
)
  .resize()
  .oneTime();

function buildChatIdText(ctx) {
  const chat = ctx.chat ?? {};
  const chatTitle = chat.title ?? chat.username ?? "Private chat";
  const chatId = chat.id ?? "yo'q";

  return `🆔 Chat ID: ${chatId}
📍 Chat: ${chatTitle}
🗂️ Type: ${chat.type ?? "unknown"}`;
}

function buildUserSummary(ctx) {
  const from = ctx.from ?? {};
  const fullName = [from.first_name, from.last_name].filter(Boolean).join(" ") || "Noma'lum foydalanuvchi";
  const username = from.username ? `@${from.username}` : "yo'q";
  const userId = from.id ?? "yo'q";

  return { fullName, username, userId };
}

function getSession(userId) {
  if (!sessions.has(userId)) {
    sessions.set(userId, {
      stepIndex: 0,
      form: {},
      completedForm: false
    });
  }

  return sessions.get(userId);
}

function resetSession(userId) {
  sessions.set(userId, {
    stepIndex: 0,
    form: {},
    completedForm: false
  });
}

function getPromptOptions(stepIndex) {
  if (QUESTION_FLOW[stepIndex]?.key === "city") {
    return cityKeyboard;
  }

  return Markup.removeKeyboard();
}

function buildApplicationText(ctx, form) {
  const { fullName, username, userId } = buildUserSummary(ctx);

  return `📝 Yangi anketa

👤 Foydalanuvchi: ${fullName}
🆔 User ID: ${userId}
🔗 Username: ${username}

👤 F.I.O: ${form.fullName}
🎂 Bola yoshi: ${form.childAge}
📍 Yashash shahri: ${form.city}
📞 Telefon raqam: ${form.phone}`;
}

async function sendApplicationToGroup(ctx) {
  if (!GROUP_CHAT_ID) {
    await ctx.reply("GROUP_CHAT_ID hali sozlanmagan. Botni guruhga qo'shing yoki /chatid buyrug'i orqali ID ni oling.");
    return false;
  }

  return true;
}

bot.start(async (ctx) => {
  resetSession(ctx.from.id);
  await ctx.reply(STEP_ONE_TEXT, Markup.removeKeyboard());
  await ctx.reply(QUESTION_FLOW[0].prompt, getPromptOptions(0));
});

bot.command("chatid", async (ctx) => {
  await ctx.reply(buildChatIdText(ctx));
});

bot.on("new_chat_members", async (ctx) => {
  const botInfo = await ctx.telegram.getMe();
  const addedBot = ctx.message.new_chat_members.some((member) => member.id === botInfo.id);

  if (!addedBot) {
    return;
  }

  await ctx.reply(
    `Bot guruhga qo'shildi.\n\n${buildChatIdText(ctx)}\n\nUshbu ID'ni .env ichidagi GROUP_CHAT_ID ga yozing.`
  );
});

bot.on("text", async (ctx) => {
  if (ctx.message.text.startsWith("/")) {
    return;
  }

  const session = getSession(ctx.from.id);

  if (session.completedForm) {
    await ctx.reply("Anketa allaqachon qabul qilingan. Endi videoni yuborishingiz mumkin.");
    return;
  }

  const currentQuestion = QUESTION_FLOW[session.stepIndex];

  if (!currentQuestion) {
    await ctx.reply("Anketa allaqachon to'ldirilgan. Endi videoni yuboring.");
    return;
  }

  const answer = ctx.message.text.trim();

  if (currentQuestion.key === "city" && !UZBEKISTAN_CITIES.includes(answer)) {
    await ctx.reply("Shaharni pastdagi tugmalar orqali tanlang.", getPromptOptions(session.stepIndex));
    return;
  }

  session.form[currentQuestion.key] = answer;
  session.stepIndex += 1;

  if (session.stepIndex < QUESTION_FLOW.length) {
    await ctx.reply(QUESTION_FLOW[session.stepIndex].prompt, getPromptOptions(session.stepIndex));
    return;
  }

  if (!(await sendApplicationToGroup(ctx))) {
    session.stepIndex = QUESTION_FLOW.length - 1;
    return;
  }

  session.completedForm = true;
  await ctx.reply("✅ Anketa qabul qilindi.", Markup.removeKeyboard());
  await ctx.reply(STEP_TWO_TEXT, Markup.removeKeyboard());
});

bot.on(["video", "video_note"], async (ctx) => {
  const session = getSession(ctx.from.id);

  if (!session.completedForm) {
    await ctx.reply("Avval anketani to'liq to'ldiring.");
    await ctx.reply(QUESTION_FLOW[session.stepIndex].prompt, getPromptOptions(session.stepIndex));
    return;
  }

  if (!GROUP_CHAT_ID) {
    await ctx.reply("GROUP_CHAT_ID hali sozlanmagan. Botni guruhga qo'shing yoki /chatid buyrug'i orqali ID ni oling.");
    return;
  }

  await ctx.copyMessage(GROUP_CHAT_ID, {
    caption: `${buildApplicationText(ctx, session.form)}

🎥 Video`
  });

  await ctx.reply(VIDEO_ACCEPTED_TEXT);
});

bot.on("message", async (ctx) => {
  const session = getSession(ctx.from.id);
  await ctx.reply(
    "Iltimos, anketani to'g'ri formatda yuboring yoki videoni fayl sifatida yuboring.",
    getPromptOptions(session.stepIndex)
  );
});

bot.launch();

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));

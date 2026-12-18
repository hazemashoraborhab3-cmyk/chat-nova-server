import express from "express";
import cors from "cors";
import OpenAI from "openai";
import "dotenv/config";

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.get("/", (req, res) => res.send("Chat Nova server is running"));

if (!process.env.OPENAI_API_KEY) {
  console.warn("⚠️  ضع مفتاح OPENAI_API_KEY في ملف .env قبل التشغيل.");
}

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_PROMPT = `أنت مساعد ذكي ودود. أجب باللغة التي يستخدمها المستخدم.
كن واضحًا ومختصرًا، واستخدم التنسيق عند الحاجة.`;

app.post("/api/chat", async (req, res) => {
  try {
    const { messages } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "messages مطلوبة" });
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const stream = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      stream: true,
      temperature: 0.7,
    });

    for await (const chunk of stream) {
      const text = chunk.choices?.[0]?.delta?.content || "";
      if (text) {
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
    }

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      res.status(500).json({ error: "حدث خطأ في الخادم أو في مفتاح API." });
    } else {
      res.write(`data: ${JSON.stringify({ error: "انقطع الاتصال بالنموذج." })}\n\n`);
      res.end();
    }
  }
});

app.listen(port, () => {
  console.log(`✅ التطبيق يعمل على http://localhost:${port}`);
});

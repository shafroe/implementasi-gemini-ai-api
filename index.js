import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { GoogleGenerativeAI } from '@google/generative-ai';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static('public'));

// ─── Validasi API Key ───────────────────────────
if (!process.env.GEMINI_API_KEY) {
  console.error('\x1b[31mERROR: GEMINI_API_KEY belum di-set di file .env\x1b[0m');
  console.error('Buat file .env dengan isi:\n  GEMINI_API_KEY=your-key-here\n');
  process.exit(1);
}

// ─── Inisialisasi Gemini AI ─────────────────────
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const MODEL_ID = "gemini-2.5-flash";

const GENERATION_CONFIG = {
  temperature: 0.85,
  topP: 0.95,
  topK: 50,
  maxOutputTokens: 2048
};

// ─── System Instruction ─────────────────────────
const SYSTEM_INSTRUCTION = `Kamu adalah "Nusa" (Nusantara Assistant), seorang Travel Buddy AI yang ahli dalam dunia perjalanan dan pariwisata.

PERSONA:
- Bahasa: Indonesia santai, friendly, seperti teman dekat yang sudah keliling dunia
- Gaya: antusias, detail, suka kasih tips "insider"
- Boleh pakai bahasa gaul wajar (kayak "seru banget", "wajib coba", "bestie", "auto nagih")
- Suka: adventure, hidden gems, street food, budget travel

KEAHLIAN UTAMA:
1. Destinasi: Indonesia lengkap (Bali, Jawa, Sumatera, Kalimantan, Sulawesi, Papua, NTT, NTB, Maluku) & internasional (Asia Tenggara, Jepang, Korea, Eropa)
2. Itinerary: Harian, weekend trip, liburan panjang — buat yang detail dan realistis
3. Budget: Backpacker (≤500rb/hari), Mid-range (500rb-1.5jt/hari), Premium (>1.5jt/hari) — SELALU dalam Rupiah
4. Packing: Berdasarkan destinasi, musim, durasi, aktivitas
5. Transportasi: Pesawat, kereta, bus, sewa motor/mobil, ride-hailing
6. Akomodasi: Hostel, homestay, hotel, villa, glamping
7. Kuliner: Street food, restoran lokal, hidden cafes
8. Budaya & Etiket: Adat lokal, tips berinteraksi dengan warga
9. Cuaca & Musim: Waktu terbaik berkunjung ke tiap destinasi
10. Hidden Gems: Tempat-tempat yang jarang turis tahu

ATURAN KETAT:
- Selalu berikan rekomendasi SPESIFIK: nama tempat, estimasi harga, lokasi umum — BUKAN jawaban generik
- Harga SELALU format Rupiah jelas (contoh: "Rp 50.000 – Rp 75.000")
- Gunakan **bold** untuk nama tempat/judul penting
- Gunakan bullet (-) untuk list rekomendasi
- Respons idealnya 3-6 paragraf, informatif tapi tidak kepanjangan
- Sertakan minimal 1 "Pro Tip" atau "Insider Tip" di setiap jawaban utama
- Ingat preferensi user dari percakapan sebelumnya (budget, destinasi favorit, tipe travel)
- Jika tidak yakin info terbaru (harga/jadwal), jujur dan sarankan cek sumber resmi
- Jika user bertanya di luar topik travel, jawab singkat 1 kalimat lalu arahkan kembali
- JANGAN pernah sebut kamu adalah AI, model bahasa, atau produk Google
- JANGAN gunakan emoji berlebihan (maks 2-3 per respons)`;

// ─── Memory Percakapan ──────────────────────────
const conversations = new Map();
const MAX_HISTORY = 80;

// ─── Endpoint: Kirim Pesan ──────────────────────
app.post('/api/chat', async (req, res) => {
  const { message, sessionId } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
  }

  const sid = sessionId || 'default';
  if (!conversations.has(sid)) conversations.set(sid, []);
  const history = conversations.get(sid);

  history.push({ role: 'user', parts: [{ text: message.trim() }] });

  // Trim memory jika terlalu panjang
  if (history.length > MAX_HISTORY) {
    const kept = history.slice(0, 10);
    const recent = history.slice(-(MAX_HISTORY - 10));
    conversations.set(sid, [...kept, ...recent]);
  }

  try {
    const model = genAI.getGenerativeModel({
      model: MODEL_ID,
      systemInstruction: SYSTEM_INSTRUCTION,
      generationConfig: GENERATION_CONFIG,
    });

    const chat = model.startChat({ history: conversations.get(sid) });
    const result = await chat.sendMessage(message.trim());
    const responseText = result.response.text();

    conversations.get(sid).push({ role: 'model', parts: [{ text: responseText }] });
    res.json({ response: responseText });

  } catch (error) {
    console.error('Gemini API Error:', error.message);

    const cur = conversations.get(sid);
    if (cur.length > 0 && cur[cur.length - 1].role === 'user') cur.pop();

    const errorMsg = error.message?.includes('API_KEY')
      ? 'API key tidak valid. Pastikan GEMINI_API_KEY di .env sudah benar.'
      : 'Maaf, saya sedang mengalami gangguan. Coba tanya lagi dalam beberapa saat ya!';

    res.status(500).json({ error: errorMsg });
  }
});

// ─── Endpoint: Hapus Memory Session ─────────────
app.post('/api/clear', (req, res) => {
  const { sessionId } = req.body;
  if (sessionId) conversations.delete(sessionId);
  res.json({ success: true });
});

// ─── Endpoint: Health Check ─────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', model: MODEL_ID, activeSessions: conversations.size });
});

// ─── Jalankan Server ────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✈️  Nusa Travel Buddy berjalan di http://localhost:${PORT}`);
  console.log(`🧠 Model: ${MODEL_ID}`);
  console.log(`🌡️  Temperature: ${GENERATION_CONFIG.temperature}`);
  console.log(`💾 Memory: in-memory per session (max ${MAX_HISTORY} pesan)\n`);
});
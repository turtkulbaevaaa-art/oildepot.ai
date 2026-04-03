const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

if (!fs.existsSync('./uploads')) fs.mkdirSync('./uploads');
if (!fs.existsSync('./data')) fs.mkdirSync('./data');
if (!fs.existsSync('./data/reports.json')) fs.writeFileSync('./data/reports.json', '[]');

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage: storage });

app.get('/api/reports', (req, res) => {
    const reports = JSON.parse(fs.readFileSync('./data/reports.json'));
    res.json(reports);
});

app.post('/api/report', upload.fields([{ name: 'photo' }, { name: 'audio' }]), (req, res) => {
    const { title, priority } = req.body;
    const reports = JSON.parse(fs.readFileSync('./data/reports.json'));
    const photoFile = req.files['photo'] ? `/uploads/${req.files['photo'][0].filename}` : null;
    const audioFile = req.files['audio'] ? `/uploads/${req.files['audio'][0].filename}` : null;

    const newReport = {
        id: Date.now(), title, priority: priority || 'low', photo: photoFile, audio: audioFile,
        createdAt: new Date().toLocaleString('kk-KZ')
    };
    reports.push(newReport);
    fs.writeFileSync('./data/reports.json', JSON.stringify(reports, null, 2));
    res.json({ success: true });
});

// 💬 ТЕГІН CLOUD AI МОДЕЛІ
app.post('/api/chat', async (req, res) => {
    const { prompt } = req.body;
    const query = prompt.toLowerCase();

    try {
        const response = await fetch("https://api-inference.huggingface.co/models/Qwen/Qwen2.5-72B-Instruct", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                inputs: `<|im_start|>system\nСен мұнай өндірісі және қауіпсіздік техникасы бойынша ақылды көмекшісің. Қолданушы саған проблема айтқанда, нақты қадамдармен, қазақ тілінде нұсқаулық бер. Жауабың қысқа әрі түсінікті болсын.<|im_end|>\n<|im_start|>user\n${prompt}<|im_end|>\n<|im_start|>assistant\n`,
                parameters: { max_new_tokens: 500, temperature: 0.7 }
            })
        });

        const data = await response.json();
        if (data && data[0] && data[0].generated_text) {
            let fullText = data[0].generated_text;
            let reply = fullText.split("<|im_start|>assistant\n")[1] || fullText;
            reply = reply.replace("<|im_end|>", "").trim();
            return res.json({ reply: reply });
        }
    } catch (error) {
        console.error("AI қатесі:", error);
    }

    // Интернет болмай қалған жағдайдағы жауаптар:
    let fallbackReply = "Байланыс үзілді. Егер төтенше жағдай болса, тез арада 101-ге хабарласып, басты диспетчерге ескертіңіз!";
    if (query.includes('өрт')) fallbackReply = "🚨 Өрт кезінде: Өрт сөндіргішті қолданыңыз және 101-ге хабарласыңыз.";
    else if (query.includes('қысым')) fallbackReply = "⚠️ Қысым көтерілсе, сақтандырғыш клапандарды ашып, қысымды түсіріңіз.";

    res.json({ reply: fallbackReply });
});

app.listen(PORT, () => { console.log(`🚀 Сервер мына адресте жұмыс істеп тұр: http://localhost:${PORT}`); });
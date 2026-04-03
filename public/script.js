let isLogin = true;
let mediaRecorder;
let audioChunks = [];
let audioBlob;
let isRecording = false;
let aiModel = null;

// 1. АВТОРИЗАЦИЯ ЛОГИКАСЫ
function handleAuth() {
    const user = document.getElementById('username').value;
    if (user === "") { alert("Қолданушы атын енгізіңіз!"); return; }
    localStorage.setItem('currentUser', user);
    window.location.href = "dashboard.html";
}

function toggleAuth() {
    isLogin = !isLogin;
    const title = document.getElementById('auth-title');
    const btn = document.getElementById('authBtn');
    const toggleText = document.getElementById('toggleText');
    
    if (!isLogin) {
        title.innerText = "ЖАҢА ТІРКЕЛУ"; btn.innerText = "Тіркелу"; toggleText.innerText = "Кіру";
    } else {
        title.innerText = "ЖҮЙЕГЕ КІРУ"; btn.innerText = "Кіру"; toggleText.innerText = "Тіркелу";
    }
}

function logout() { localStorage.removeItem('currentUser'); window.location.href = "index.html"; }

// 2. СУРЕТ ТАЛДАЙТЫН AI МОДЕЛІН ЖҮКТЕУ
async function loadAIModel() {
    const statusText = document.getElementById('recordStatus');
    if (!statusText) return;
    statusText.innerText = "🤖 AI Моделі жүктелуде...";
    try {
        aiModel = await cocoSsd.load();
        statusText.innerText = "✅ AI Дайын. Сурет жүктеңіз.";
    } catch (error) { statusText.innerText = "❌ AI жүктелмеді."; }
}

function previewImage(input) {
    const container = document.getElementById('imagePreviewContainer');
    const img = document.getElementById('imgPreview');
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) { img.src = e.target.result; container.style.display = 'block'; }
        reader.readAsDataURL(input.files[0]);
    }
}

async function runAIDetection() {
    const img = document.getElementById('imgPreview');
    const titleInput = document.getElementById('reportTitle');
    const statusText = document.getElementById('recordStatus');

    if (!aiModel) { alert("AI Моделі әлі жүктелген жоқ!"); return; }
    statusText.innerText = "🤖 AI Суретті талдауда...";
    
    const predictions = await aiModel.detect(img);

    if (predictions.length > 0) {
        const objectName = predictions[0].class; 
        const score = Math.round(predictions[0].score * 100); 
        titleInput.value = `AI: ${objectName} анықталды (${score}%)`;
        statusText.innerText = `✅ Анықталды: ${objectName}`;
    } else {
        titleInput.value = "AI: Ештеңе анықталмады.";
        statusText.innerText = "❌ AI ештеңе таппады.";
    }
}

// 3. АУДИО ЖАЗУ
async function toggleRecording() {
    const recordBtn = document.getElementById('recordBtn');
    const status = document.getElementById('recordStatus');
    const playback = document.getElementById('audioPlayback');

    if (!isRecording) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];
        mediaRecorder.ondataavailable = event => { audioChunks.push(event.data); };
        mediaRecorder.onstop = () => {
            audioBlob = new Blob(audioChunks, { type: 'audio/mp3' });
            playback.src = URL.createObjectURL(audioBlob);
            playback.style.display = 'block';
            status.innerText = "Аудио дайын!";
        };
        mediaRecorder.start();
        isRecording = true; recordBtn.innerText = "🛑 Тоқтату"; status.innerText = "Жазылуда...";
    } else {
        mediaRecorder.stop(); isRecording = false; recordBtn.innerText = "🎤 Қайта жазу";
    }
}

// 🤖 4. БӨЛЕК БАТЫРМАМЕН ЖҰМЫС ІСТЕЙТІН AI БОТ
async function askCloudAI() {
    const input = document.getElementById('aiBotInput');
    const replyBox = document.getElementById('aiBotReply');
    const promptText = input.value.trim();

    if (promptText === "") { alert("Сұрақ жазыңыз!"); return; }

    replyBox.style.display = "block";
    replyBox.innerHTML = "🤖 <i>AI ойланып жатыр, күте тұрыңыз...</i>";

    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: promptText })
        });
        
        const data = await response.json();
        replyBox.innerHTML = `<strong>🤖 AI Жауабы:</strong><br>${data.reply}`;
    } catch (error) {
        replyBox.innerHTML = "❌ Қате: Серверден жауап келмеді.";
    }
}

// 5. DASHBOARD ЖУРНАЛЫ
if (window.location.pathname.includes('dashboard.html')) {
    const user = localStorage.getItem('currentUser');
    if (!user) { window.location.href = "index.html"; }
    else { document.getElementById('userDisplay').innerText = `Оператор: ${user}`; }
    loadAIModel();

    const reportForm = document.getElementById('reportForm');
    const reportsList = document.getElementById('reportsList');

    async function loadReports() {
        const response = await fetch('/api/reports');
        const reports = await response.json();
        reportsList.innerHTML = '';
        reports.reverse().forEach(report => {
            reportsList.innerHTML += `
                <div class="report-card priority-${report.priority}">
                    <h4 style="color:#00f2fe; margin-top:0;">${report.title}</h4>
                    <p><small>Уақыты: ${report.createdAt}</small></p>
                    ${report.audio ? `<p>🎤 Аудио:</p><audio controls src="${report.audio}" style="width:100%;"></audio>` : ''}
                    ${report.photo ? `<img src="${report.photo}" style="max-width:100%; border-radius:12px; margin-top:10px; border:1px solid var(--border-line);">` : ''}
                </div>`;
        });
    }

    reportForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(reportForm);
        if (audioBlob) formData.append('audio', audioBlob, 'report_audio.mp3');
        const response = await fetch('/api/report', { method: 'POST', body: formData });
        const result = await response.json();
        if(result.success) { alert('Сәтті тіркелді!'); reportForm.reset(); loadReports(); }
    });
    loadReports();
}
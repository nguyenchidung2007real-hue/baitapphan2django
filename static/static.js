// 1. Cấu hình Voice-to-Text (Nhận diện giọng nói)
const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
recognition.lang = 'vi-VN'; 
recognition.interimResults = false;

function startVoiceInput() {
    recognition.start();
    console.log("Hệ thống đang nghe...");
}

recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    // Giả sử textarea nhập liệu của bạn có id là "text_content"
    document.getElementById('text_content').value = transcript;
};

// 2. Cấu hình Text-to-Voice (Đọc kết quả từ Backend trả về)
async function playResultVoice(text) {
    try {
        const response = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: text })
        });
        const data = await response.json();
        
        if (data.status === 'success') {
            const audio = new Audio("data:audio/mp3;base64," + data.audio);
            audio.play();
        }
    } catch (error) {
        console.error("Lỗi đọc giọng nói:", error);
    }
}
function updateUI(data) {
    // 1. Hiển thị gợi ý AI
    document.getElementById('ai-suggestion').innerHTML = `
        <div class="alert alert-info">
            <strong>💡 Gợi ý từ AI:</strong> ${data.suggestion} ${data.emoji || ''}
        </div>
    `;

    // 2. Hiển thị phân tích khía cạnh (Aspects)
    let aspectHTML = '<ul>';
    data.aspects.forEach(a => {
        aspectHTML += `<li>${a.feature}: <strong>${a.sentiment}</strong> (${a.score}%)</li>`;
    });
    document.getElementById('aspect-list').innerHTML = aspectHTML + '</ul>';

    // 3. Vẽ biểu đồ Chart.js (Kết quả mô phỏng)
    const ctx = document.getElementById('resultChart').getContext('2d');
    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Tích cực', 'Tiêu cực', 'Trung tính'],
            datasets: [{
                data: [data.thong_ke.so_luong['Tích cực'], data.thong_ke.so_luong['Tiêu cực'], data.thong_ke.so_luong['Trung Tính']],
                backgroundColor: ['#28a745', '#dc3545', '#6c757d']
            }]
        }
    });
}
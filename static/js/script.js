document.addEventListener('DOMContentLoaded', function() {
    let emotionChart = null;

    // Initialize Chart
    const initChart = (dataVals) => {
        const ctx = document.getElementById('emotionChart');
        if (!ctx) return;
        
        const hasData = dataVals.some(v => v > 0);
        
        if (emotionChart) {
            emotionChart.data.datasets[0].data = hasData ? dataVals : [1];
            emotionChart.data.datasets[0].backgroundColor = hasData ? ['#10b981', '#6366f1', '#ef4444'] : ['rgba(255, 255, 255, 0.1)'];
            emotionChart.options.plugins.legend.display = hasData;
            emotionChart.options.plugins.tooltip.enabled = hasData;
            emotionChart.update();
            return;
        }

        emotionChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Tích cực', 'Trung tính', 'Tiêu cực'],
                datasets: [{
                    data: hasData ? dataVals : [1],
                    backgroundColor: hasData ? ['#10b981', '#6366f1', '#ef4444'] : ['rgba(255, 255, 255, 0.1)'],
                    borderWidth: 0,
                    hoverOffset: hasData ? 4 : 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: hasData,
                        position: 'bottom',
                        labels: {
                            color: '#f8fafc',
                            padding: 20,
                            font: { family: "'Outfit', sans-serif", size: 13 }
                        }
                    },
                    tooltip: { enabled: hasData }
                },
                cutout: '75%'
            }
        });
    };

    const updateStatsUI = (tk) => {
        document.getElementById('total-processed').innerText = tk.tong_so;
        
        document.getElementById('pos-count').innerText = tk.so_luong['Tích cực'];
        document.getElementById('pos-percent').innerText = tk['Tích cực'];
        document.getElementById('pos-bar').style.width = tk['Tích cực'];

        document.getElementById('neu-count').innerText = tk.so_luong['Trung Tính'];
        document.getElementById('neu-percent').innerText = tk['Trung Tính'];
        document.getElementById('neu-bar').style.width = tk['Trung Tính'];

        document.getElementById('neg-count').innerText = tk.so_luong['Tiêu cực'];
        document.getElementById('neg-percent').innerText = tk['Tiêu cực'];
        document.getElementById('neg-bar').style.width = tk['Tiêu cực'];

        initChart([
            tk.so_luong['Tích cực'],
            tk.so_luong['Trung Tính'],
            tk.so_luong['Tiêu cực']
        ]);
    };

    // Initialize empty stats
    updateStatsUI({
        'Tích cực': '0%', 'Tiêu cực': '0%', 'Trung Tính': '0%', 'tong_so': 0,
        'so_luong': {'Tích cực': 0, 'Tiêu cực': 0, 'Trung Tính': 0}
    });

    // Speech Synthesis (Dùng Backend API /api/tts để không bị ngọng)
    const playVoiceBtn = document.getElementById('play-voice-btn');
    let currentAudio = null;
    
    playVoiceBtn.addEventListener('click', async () => {
        if (currentAudio && !currentAudio.paused) {
            currentAudio.pause();
            currentAudio.currentTime = 0;
            playVoiceBtn.classList.remove('playing');
            return;
        }
        
        const labelStr = document.getElementById('result-label').innerText;
        const reasonStr = document.getElementById('result-reason').innerText;
        
        if (!labelStr || labelStr === '___') return;
        
        const textToSpeak = `Kết quả là ${labelStr}. ${reasonStr}`;
        
        playVoiceBtn.classList.add('playing');
        try {
            const response = await fetch('/api/tts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: textToSpeak })
            });
            const res = await response.json();
            
            if (res.status === 'success' && res.audio) {
                currentAudio = new Audio('data:audio/mp3;base64,' + res.audio);
                currentAudio.onended = () => { playVoiceBtn.classList.remove('playing'); };
                currentAudio.onerror = () => { playVoiceBtn.classList.remove('playing'); };
                currentAudio.play();
            } else {
                console.error('Lỗi TTS:', res.message);
                playVoiceBtn.classList.remove('playing');
            }
        } catch (error) {
            console.error('Lỗi gọi API TTS:', error);
            playVoiceBtn.classList.remove('playing');
        }
    });

    // Speech Recognition (Nhập văn bản từ giọng nói)
    const voiceInputBtn = document.getElementById('voice-input-btn');
    const textInput = document.getElementById('text-input');
    let recognition;
    
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        recognition = new SpeechRecognition();
        recognition.lang = 'vi-VN';
        recognition.continuous = false;
        recognition.interimResults = false;
        
        recognition.onstart = function() {
            voiceInputBtn.innerHTML = '<i class="fa-solid fa-microphone-lines fa-beat"></i> Đang nghe...';
            voiceInputBtn.style.color = '#ef4444';
            voiceInputBtn.style.borderColor = '#ef4444';
        };
        
        recognition.onresult = function(event) {
            const transcript = event.results[0][0].transcript;
            textInput.value = textInput.value ? textInput.value + ' ' + transcript : transcript;
        };
        
        recognition.onerror = function(event) {
            console.error("Lỗi nhận diện giọng nói: ", event.error);
        };
        
        recognition.onend = function() {
            voiceInputBtn.innerHTML = '<i class="fa-solid fa-microphone"></i> Nhập bằng giọng nói';
            voiceInputBtn.style.color = '';
            voiceInputBtn.style.borderColor = '';
        };
        
        voiceInputBtn.addEventListener('click', () => {
            try {
                recognition.start();
            } catch (e) {
                recognition.stop();
            }
        });
    } else {
        if (voiceInputBtn) voiceInputBtn.style.display = 'none';
        console.warn("Trình duyệt không hỗ trợ nhận diện giọng nói.");
    }

    // Handle Analyze Form Submit
    const form = document.getElementById('analyze-form');
    const analyzeBtn = document.getElementById('analyze-btn');
    const resetBtn = document.getElementById('reset-btn');
    const resultArea = document.getElementById('result-area');
    const statusBadge = document.getElementById('status');
    const emptyState = document.getElementById('empty-state');
    const resultContent = document.getElementById('result-content');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = document.getElementById('text-input').value.trim();
        const nTimes = parseInt(document.getElementById('n-times').value) || 5000;
        
        if (!text) return;

        if (currentAudio && !currentAudio.paused) currentAudio.pause();
        currentAudio = null;
        if (playVoiceBtn) playVoiceBtn.classList.remove('playing');

        // UI loading state
        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Đang xử lý</span>';
        statusBadge.innerText = 'Đang phân tích...';
        
        resultArea.className = 'glass-card result-container'; // reset classes

        try {
            const response = await fetch('/api/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text_content: text, n_times: nTimes })
            });
            
            const res = await response.json();

            if (res.status === 'success') {
                const data = res.data;
                
                statusBadge.innerText = res.message;
                emptyState.style.display = 'none';
                resultContent.style.display = 'block';

                document.getElementById('result-label').innerText = data.label;
                document.getElementById('result-score').innerText = 'Độ tự tin: ' + data.score;
                document.getElementById('result-reason').innerText = data.reason;
                document.getElementById('result-suggestion').innerText = data.suggestion || "Không có gợi ý.";

                // Render Aspects (Phân tích khía cạnh)
                const aspectsContainer = document.getElementById('result-aspects');
                if (aspectsContainer) {
                    aspectsContainer.innerHTML = ''; // clear
                    if (data.aspects && data.aspects.length > 0) {
                        data.aspects.forEach(aspect => {
                            const pill = document.createElement('div');
                            pill.className = 'aspect-pill';
                            
                            let colorClass = 'neutral-txt';
                            let iconClass = 'fa-circle-minus';
                            if (aspect.sentiment === 'Positive') { colorClass = 'pos-txt'; iconClass = 'fa-circle-check'; }
                            else if (aspect.sentiment === 'Negative') { colorClass = 'neg-txt'; iconClass = 'fa-circle-xmark'; }
                            
                            pill.innerHTML = `<span class="${colorClass}"><i class="fa-solid ${iconClass}"></i> <strong>${aspect.name}</strong></span> <span style="font-size:13px; color:#cbd5e1; margin-left: 5px;">${aspect.reason || ''}</span>`;
                            aspectsContainer.appendChild(pill);
                        });
                        document.getElementById('aspects-section').style.display = 'block';
                    } else {
                        document.getElementById('aspects-section').style.display = 'none';
                    }
                }

                document.getElementById('res-pos-bar').style.width = data.positive_score + '%';
                document.getElementById('res-pos-val').innerText = data.positive_score + '%';
                document.getElementById('res-neu-bar').style.width = data.neutral_score + '%';
                document.getElementById('res-neu-val').innerText = data.neutral_score + '%';
                document.getElementById('res-neg-bar').style.width = data.negative_score + '%';
                document.getElementById('res-neg-val').innerText = data.negative_score + '%';

                // Change result container theme & emoji
                const resultEmojiIcon = document.querySelector('#result-emoji');
                
                if (data.emoji) {
                    resultEmojiIcon.innerHTML = `<span>${data.emoji}</span>`;
                } else {
                    if (data.label === 'Tích cực') resultEmojiIcon.innerHTML = `<i class="fa-solid fa-face-smile"></i>`;
                    else if (data.label === 'Tiêu cực') resultEmojiIcon.innerHTML = `<i class="fa-solid fa-face-frown"></i>`;
                    else resultEmojiIcon.innerHTML = `<i class="fa-solid fa-face-meh"></i>`;
                }

                if (data.label === 'Tích cực') {
                    resultArea.classList.add('positive', 'show');
                } else if (data.label === 'Tiêu cực') {
                    resultArea.classList.add('negative', 'show');
                } else {
                    resultArea.classList.add('neutral', 'show');
                }

                // update global stats
                updateStatsUI(data.thong_ke);
            } else {
                statusBadge.innerText = res.message || 'Có lỗi xảy ra';
            }
        } catch (error) {
            console.error("Lỗi:", error);
            statusBadge.innerText = 'Lỗi kết nối máy chủ';
        } finally {
            analyzeBtn.disabled = false;
            analyzeBtn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> <span>Phân tích</span>';
        }
    });

    // Handle Reset
    resetBtn.addEventListener('click', () => {
        if (currentAudio && !currentAudio.paused) currentAudio.pause();
        currentAudio = null;
        if (playVoiceBtn) playVoiceBtn.classList.remove('playing');

        document.getElementById('text-input').value = '';
        document.getElementById('n-times').value = '5000';
        statusBadge.innerText = 'Chờ nhập dữ liệu';
        emptyState.style.display = 'flex';
        resultContent.style.display = 'none';
        resultArea.className = 'glass-card result-container';

        updateStatsUI({
            'Tích cực': '0%', 'Tiêu cực': '0%', 'Trung Tính': '0%', 'tong_so': 0,
            'so_luong': {'Tích cực': 0, 'Tiêu cực': 0, 'Trung Tính': 0}
        });
    });
});

import os
import json
import io
import base64
import random
import traceback
from datetime import timedelta
from django.utils import timezone
from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from gtts import gTTS
import google.generativeai as genai

from .models import SentimentHistory

api_key = os.getenv("GEMINI_API_KEY")
model = None
if api_key:
    genai.configure(api_key=api_key)
    model = genai.GenerativeModel("gemini-2.5-flash")

def analyze_sentiment(text: str):
    """Hàm gọi Gemini API"""
    current_key = os.getenv("GEMINI_API_KEY")
    if not current_key:
        raise ValueError("KHÔNG tìm thấy GEMINI_API_KEY trong file .env")
    
    global model
    if not model:
        genai.configure(api_key=current_key)
        model = genai.GenerativeModel("gemini-2.5-flash")
        
    prompt = f"""
Bạn là một chuyên gia phân tích ngôn ngữ tự nhiên (NLP) am hiểu sâu sắc về ngữ điệu, mánh khóe ngôn từ và tâm lý tại Việt Nam. 
    Nhiệm vụ của bạn là phân tích chuyên sâu cảm xúc của đoạn văn sau: "{text}"
    
    YÊU CẦU PHÂN TÍCH CHUYÊN SÂU:
    1. Nhận diện các sắc thái ẩn: Chú ý kỹ đến yếu tố mỉa mai, châm biếm, cách dùng từ lóng chê bai/khen ngợi, hoặc các cảm xúc trái ngược đan xem. Đánh giá dựa trên ngữ cảnh toàn diện chứ không chỉ bắt từ khóa bề mặt.
    2. Đánh trọng số chính xác: Tuyệt đối đảm bảo tính chân thực (positive + negative + neutral = 100). 
       - Nếu câu mang tính trung lập, mô tả sự thật khách quan, hãy cho điểm neutral cao. 
       - Nếu là câu mỉa mai (ví dụ: dùng từ khen nhưng hàm ý chê), điểm negative phải chiếm ưu thế.
    
    Hãy trả về kết quả theo cấu trúc JSON hợp lệ và CHÍNH XÁC như sau:
    {{
       "label": "Positive", "Negative", hoặc "Neutral",
       "label_name": "Tích cực", "Tiêu cực", hoặc "Trung Tính",
       "explanation": "Câu giải thích sâu sắc (chỉ ra tính mỉa mai / sắc thái từ vựng) bảo vệ cho kết quả này.",
       "suggestion": "Tự động gợi ý hành động, suy nghĩ dựa theo phân tích văn bản.",
       "emoji": "1 emoji siêu tóm tắt (ví dụ: 😊, 😡, 🤔, 😢).",
       "aspects": [
            {{ "name": "tên khía cạnh (ví dụ: dịch vụ, pin, thái độ,...)", "sentiment": "Positive/Negative/Neutral", "reason": "Tại sao" }}
       ],
       "score": {{
            "positive": <số nguyên 0-100>,
            "negative": <số nguyên 0-100>,
            "neutral": <số nguyên 0-100>
       }}
    }}
    Lưu ý TUYỆT ĐỐI: 
    - Tổng của positive + negative + neutral phải ĐÚNG bằng 100.
    - Trả về DUY NHẤT chuỗi JSON hợp lệ, tuyệt đối không dùng code block Markdown (ví dụ: ```json) và không giải thích gì thêm ở ngoài JSON.
"""
    try:
        response = model.generate_content(prompt)
        raw = response.text.strip()
        print("📥 Raw response:", raw)  
        
        raw = raw.replace("```json", "").replace("```", "").strip()
        data = json.loads(raw, strict=False)
        return data
        
    except Exception as e:
        print(f"Lỗi khi gọi API Gemini: {e}")
        raise e

def tinh_ty_le_thong_ke(thong_ke_dict):
    """Hàm hỗ trợ để tính toán % thống kê"""
    tong = thong_ke_dict['tong_so']
    if tong == 0:
         return {
            'Tích cực': '0%', 
            'Tiêu cực': '0%', 
            'Trung Tính': '0%', 
            'tong_so': 0,
            'so_luong': thong_ke_dict
        }
    
    return {
        'Tích cực': f"{round((thong_ke_dict['Tích cực'] / tong) * 100, 1)}%",
        'Tiêu cực': f"{round((thong_ke_dict['Tiêu cực'] / tong) * 100, 1)}%",
        'Trung Tính': f"{round((thong_ke_dict['Trung Tính'] / tong) * 100, 1)}%",
        'tong_so': tong,
        'so_luong': thong_ke_dict
    }

def index(request):
    """Route chính - Trang chủ"""
    return render(request, "index.html")

@csrf_exempt
def api_analyze(request):
    """API Endpoint phân tích cảm xúc"""
    if request.method != "POST":
        return JsonResponse({"status": "error", "message": "Method not allowed"}, status=405)
        
    try:
        data = json.loads(request.body) if request.body else {}
        if not data or "text_content" not in data:
            return JsonResponse({"status": "error", "message": "Vui lòng truyền 'text_content'"}, status=400)
        
        user_input = data["text_content"]
        n_times = data.get("n_times", 5000)
        
        try:
            n_times = max(1, min(10000, int(n_times)))
        except (ValueError, TypeError):
            n_times = 5000
            
        if user_input.strip() == "":
            return JsonResponse({"status": "error", "message": "Văn bản không được để trống"}, status=400)

        result = analyze_sentiment(user_input)
        
        label = result.get("label_name", result.get("label", "Trung Tính"))
        if label in ['Positive', 'positive']: label = 'Tích cực'
        elif label in ['Negative', 'negative']: label = 'Tiêu cực'
        elif label in ['Neutral', 'neutral']: label = 'Trung Tính'
        elif label not in ['Tích cực', 'Tiêu cực', 'Trung Tính']: label = 'Trung Tính'
        
        scores = result.get("score", {})
        pos = scores.get("positive", 0)
        neg = scores.get("negative", 0)
        neu = scores.get("neutral", 0)
        
        total_score = pos + neg + neu
        if total_score != 100 and total_score > 0:
            pos = int(round((pos / total_score) * 100))
            neg = int(round((neg / total_score) * 100))
            neu = 100 - (pos + neg)

        weights = [pos, neg, neu]
        if sum(weights) == 0:
            weights = [33, 33, 34]
        
        danh_sach_nhan = ['Tích cực', 'Tiêu cực', 'Trung Tính']
        
        thong_ke_lan_nay = {
            'Tích cực': 0,
            'Tiêu cực': 0,
            'Trung Tính': 0,
            'tong_so': 0
        }
        
        for _ in range(n_times):
            nhan_mo_phong = random.choices(danh_sach_nhan, weights=weights, k=1)[0]
            thong_ke_lan_nay[nhan_mo_phong] += 1
            thong_ke_lan_nay['tong_so'] += 1
            
        final_label = label
        if n_times > 1:
            sorted_stats = sorted(thong_ke_lan_nay.items(), key=lambda item: item[1] if item[0] != 'tong_so' else -1, reverse=True)
            final_label = sorted_stats[0][0]
        
        if final_label == 'Tích cực':
            final_score = pos
        elif final_label == 'Tiêu cực':
            final_score = neg
        else:
            final_score = neu
            
        score_str = f"{final_score}%" if final_score > 0 else "N/A"
            
        reason = result.get("explanation", result.get("reason", ""))
        suggestion = result.get("suggestion", "")
        emoji = result.get("emoji", "")
        aspects = result.get("aspects", [])
        
        message = "Phân tích thành công!"
        if n_times > 1:
            message = f"Hoàn thành mô phỏng {n_times} lần!"
            
        try:
            SentimentHistory.objects.create(
                text_input=user_input,
                label=final_label,
                score=score_str,
                suggestion=suggestion,
                aspects=aspects,
                emoji=emoji
            )
        except Exception as db_e:
            print(f"Lỗi lưu DB: {db_e}")

        return JsonResponse({
            "status": "success",
            "message": message,
            "data": {
                "label": final_label,
                "score": score_str,
                "positive_score": pos,
                "negative_score": neg,
                "neutral_score": neu,
                "reason": reason,
                "suggestion": suggestion,
                "aspects": aspects,
                "emoji": emoji,
                "thong_ke": tinh_ty_le_thong_ke(thong_ke_lan_nay)
            }
        })

    except Exception as e:
        traceback.print_exc()
        return JsonResponse({"status": "error", "message": f"Lỗi server: {str(e)}"}, status=500)

def health(request):
    return JsonResponse({
        "status": "success",
        "message": "Server hoạt động bình thường"
    })

def check_env(request):
    current_key = os.getenv("GEMINI_API_KEY")
    if current_key:
        return JsonResponse({
            "status": "success",
            "message": "API key đã được cấu hình",
            "api_key_prefix": current_key[:10] + "..." 
        })
    else:
        return JsonResponse({
            "status": "error",
            "message": "Thiếu API key"
        }, status=500)

@csrf_exempt
def text_to_speech(request):
    """Chuyển đổi kết quả phân tích thành giọng nói"""
    if request.method != "POST":
        return JsonResponse({"status": "error", "message": "Method not allowed"}, status=405)
        
    try:
        data = json.loads(request.body) if request.body else {}
        text = data.get("text", "")
        if not text:
            return JsonResponse({"status": "error", "message": "Không có văn bản để đọc"}, status=400)

        tts = gTTS(text=text, lang='vi', slow=False)
        fp = io.BytesIO()
        tts.write_to_fp(fp)
        fp.seek(0)
        
        audio_base64 = base64.b64encode(fp.read()).decode('utf-8')
        
        return JsonResponse({
            "status": "success",
            "audio": audio_base64
        })
    except Exception as e:
        return JsonResponse({"status": "error", "message": str(e)}, status=500)

def show_history(request):
    all_history = SentimentHistory.objects.all().order_by('-timestamp')
    
    chart_data = []
    thirty_days_ago = timezone.now() - timedelta(days=30)
    month_stats = {"Tích cực": 0, "Tiêu cực": 0, "Trung Tính": 0}

    sorted_history = sorted(all_history, key=lambda x: x.timestamp)
    for h in sorted_history: 
        chart_data.append({
            "timestamp": h.timestamp.strftime('%H:%M %d/%m'),
            "label": h.label
        })
        if h.timestamp >= thirty_days_ago:
            if h.label in month_stats:
                month_stats[h.label] += 1
            else:
                month_stats["Trung Tính"] += 1
        
    return render(request, "history.html", {
        "history": all_history, 
        "history_json": json.dumps(chart_data), 
        "month_stats_json": json.dumps(month_stats)
    })


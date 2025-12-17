# backend/model_loader/views.py
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from .model_loader import load_custom_model
import os

UPLOAD_FOLDER = os.path.join(os.path.dirname(__file__), '../weights')
ALLOWED_EXTENSIONS = {'pth'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@csrf_exempt
def upload_model(request):
    if request.method == 'POST' and 'file' in request.FILES:
        file = request.FILES['file']
        if file and allowed_file(file.name):
            filename = file.name
            save_path = os.path.join(UPLOAD_FOLDER, filename)
            with open(save_path, 'wb') as f:
                for chunk in file.chunks():
                    f.write(chunk)
            input_dim = int(request.POST.get('input_dim', 128))
            hidden_dim = int(request.POST.get('hidden_dim', 64))
            output_dim = int(request.POST.get('output_dim', 10))
            success, msg = load_custom_model(save_path, input_dim, hidden_dim, output_dim)
            return JsonResponse({"success": success, "message": msg})
        else:
            return JsonResponse({"success": False, "message": "Invalid file type."})
    return JsonResponse({"success": False, "message": "No file uploaded."})


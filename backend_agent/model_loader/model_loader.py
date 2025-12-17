# backend/model_loader/model_loader.py
try:
    import torch
    from .model_definition import SuggestionModel
    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False
    torch = None
    SuggestionModel = None

_model_instance = None

def get_model(input_dim, hidden_dim, output_dim, device='cpu'):
    global _model_instance
    if not TORCH_AVAILABLE:
        raise ImportError("PyTorch is not available. Please install torch to use custom models.")
    
    if _model_instance is None:
        _model_instance = SuggestionModel(input_dim, hidden_dim, output_dim).to(device)
        try:
            _model_instance.load_state_dict(torch.load("weights/default_model.pth", map_location=device))
            _model_instance.eval()
        except FileNotFoundError:
            print("Default weights not found, using random init.")
    return _model_instance

def load_custom_model(weights_path, input_dim, hidden_dim, output_dim, device='cpu'):
    global _model_instance
    if not TORCH_AVAILABLE:
        return False, "PyTorch is not available. Please install torch to use custom models."
    
    try:
        _model_instance = SuggestionModel(input_dim, hidden_dim, output_dim).to(device)
        _model_instance.load_state_dict(torch.load(weights_path, map_location=device))
        _model_instance.eval()
        return True, "Custom model loaded successfully."
    except Exception as e:
        return False, f"Failed to load custom model: {e}"

import axios from 'axios';
import { config } from './config';
import type {
  Review,
  Prompt,
  UploadResponse,
  ProcessResponse,
  FeedbackRequest,
  FeedbackResponse,
  PromptUpdateRequest,
  PromptUpdateResponse,
  Cluster,
} from './types';

const api = axios.create({
  baseURL: config.backendUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

//watermelon are tasty
// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Handle network errors more gracefully
    if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
      console.error('Backend server is not running. Please start the Django server:');
      console.error('cd backend_agent && python manage.py runserver');
      return Promise.reject(new Error('Backend server is not accessible. Make sure Django server is running on http://localhost:8000'));
    }
    return Promise.reject(error);
  }
);

export const apiService = {
  // Reviews API
  uploadReviews: async (file: File, selectedModel?: string): Promise<UploadResponse> => {
    const formData = new FormData();
    formData.append('csv_file', file);
    if (selectedModel) {
      formData.append('model', selectedModel);
    }
    
    const response = await api.post('/api/reviews/upload/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  processReviews: async (selectedModel?: string, useMemory?: boolean): Promise<ProcessResponse> => {
    const data: any = {};
    if (selectedModel) {
      data.model = selectedModel;
    }
    if (useMemory !== undefined) {
      data.use_memory = useMemory;
    }
    const response = await api.post('/api/reviews/process/', data);
    return response.data;
  },

  getReviews: async (params?: { verdict?: string; cluster_id?: number }): Promise<Review[]> => {
    const response = await api.get('/api/reviews/', { params });
    return response.data;
  },

  submitFeedback: async (feedback: FeedbackRequest): Promise<FeedbackResponse> => {
    console.log('API: Sending feedback data:', feedback);
    const response = await api.post('/api/reviews/feedback/', feedback);
    console.log('API: Received response:', response.data);
    return response.data;
  },


  // Prompts API
  updatePrompts: async (promptData: PromptUpdateRequest): Promise<PromptUpdateResponse> => {
    const response = await api.post('/api/reviews/improve/', promptData);
    return response.data;
  },


  getPrompts: async (params?: { type?: string }): Promise<Prompt[]> => {
    const response = await api.get('/api/prompts/', { params });
    return response.data;
  },

  // Clusters API (derived from reviews)
  getClusters: async (): Promise<Cluster[]> => {
    const reviews = await apiService.getReviews();
    
    // Group reviews by cluster_id
    const clusterMap = new Map<number, Review[]>();
    
    reviews.forEach((review) => {
      if (review.cluster_id !== null) {
        if (!clusterMap.has(review.cluster_id)) {
          clusterMap.set(review.cluster_id, []);
        }
        clusterMap.get(review.cluster_id)!.push(review);
      }
    });

    // Convert to Cluster array
    const clusters: Cluster[] = Array.from(clusterMap.entries()).map(([clusterId, clusterReviews]) => ({
      cluster_id: clusterId,
      reviews: clusterReviews,
      suggestions: clusterReviews
        .map(review => review.extracted_suggestion)
        .filter((suggestion): suggestion is string => suggestion !== null && suggestion.trim() !== ''),
    }));

    return clusters.sort((a, b) => a.cluster_id - b.cluster_id);
  },

  getAvailableModels: async (): Promise<{ models: string[]; default_model: string }> => {
    const response = await api.get('/api/models/');
    return response.data;
  },

  // Model Upload API
  uploadCustomModel: async (file: File, inputDim: number, hiddenDim: number, outputDim: number): Promise<{ success: boolean; message: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('input_dim', inputDim.toString());
    formData.append('hidden_dim', hiddenDim.toString());
    formData.append('output_dim', outputDim.toString());
    
    const response = await api.post('/api/model/upload/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // Memory management API
  setMemoryPreference: async (useMemory: boolean): Promise<{ success: boolean; use_memory: boolean; session_id: string; message: string }> => {
    try {
      const response = await api.post('/api/memory/preference/', { use_memory: useMemory });
      return response.data;
    } catch (error: any) {
      console.error('Failed to set memory preference:', error);
      // Return a fallback response if backend is not available
      if (error.message?.includes('Backend server')) {
        throw error;
      }
      // For other errors, still throw but with better message
      throw new Error(`Failed to set memory preference: ${error.message || 'Unknown error'}`);
    }
  },

  getMemoryStats: async (): Promise<{ memory_enabled: boolean; session_id?: string; stats?: any; message?: string }> => {
    try {
      const response = await api.get('/api/memory/stats/');
      return response.data;
    } catch (error: any) {
      // Return default response if backend is not available
      if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
        return { memory_enabled: false, message: 'Backend not available' };
      }
      throw error;
    }
  },

  clearMemory: async (clearAll: boolean = false): Promise<{ success: boolean; cleared_count: number; message: string }> => {
    const response = await api.post('/api/memory/clear/', { clear_all: clearAll });
    return response.data;
  },

  getMemoryData: async (): Promise<{
    sqlite_entries: any[];
    chromadb_entries: any[];
    stats: any;
    total_sqlite_entries: number;
    total_chromadb_entries: number;
  }> => {
    const response = await api.get('/api/memory/data/');
    return response.data;
  },

};

export default api;
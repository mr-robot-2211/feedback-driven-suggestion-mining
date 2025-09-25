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

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(error)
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

  processReviews: async (selectedModel?: string): Promise<ProcessResponse> => {
    const data = selectedModel ? { model: selectedModel } : {};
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

};

export default api;
export interface Review {
  id: number;
  text: string;
  extracted_suggestion: string | null;
  verdict: 'Yes' | 'No' | null;
  cluster_id: number | null;
  feedback_val: boolean | null;
  feedback_comment: string | null;
  needs_improvement: boolean;
  improvement_comment: string | null;
  created_at: string;
  updated_at: string;
}

export interface Prompt {
  id: number;
  type: 'classification' | 'extraction' | 'filtering' | 'clustering';
  content: string;
  created_at: string;
  updated_at: string;
}

export interface UploadResponse {
  message: string;
  reviews: Review[];
}

export interface ProcessResponse {
  message: string;
  processed_count: number;
  total_count: number;
  reviews: Review[];
  memory_enabled?: boolean;
  session_id?: string;
  memory_stats?: {
    total_entries: number;
    type_distribution: Record<string, number>;
    max_size: number;
    current_size: number;
  };
  errors?: Array<{
    review_id: number;
    error: string;
  }>;
}

export interface FeedbackRequest {
  review_id: number;
  is_accurate: boolean;
  accuracy_comment?: string;
  needs_improvement?: boolean;
  improvement_comment?: string;
  model?: string;
  use_memory?: boolean;
}

export interface FeedbackResponse {
  message: string;
  review: Review;
  prompt_improved: boolean;
  feedback_used?: {
    total_feedback: number;
    accurate_count: number;
    inaccurate_count: number;
    improvement_requests: number;
  };
  before_prompt?: {
    content: string;
    version: number;
  };
  after_prompt?: {
    content: string;
    version: number;
  };
  re_extracted_count?: number;
  reviews?: Review[];
  memory_enabled?: boolean;
  session_id?: string;
  memory_stats?: {
    total_entries: number;
    type_distribution: Record<string, number>;
    max_size: number;
    current_size: number;
  };
}

export interface PromptUpdateRequest {
  prompt: string;
  val: boolean;
  comment?: string;
}

export interface PromptUpdateResponse {
  message: string;
  prompt: Prompt;
  grok_response: any;
}

export interface PromptComparison {
  id: number;
  type: string;
  content: string;
  version: number;
  is_active: boolean;
  performance_score?: number;
}

export interface ImprovePromptsResponse {
  message: string;
  analysis: {
    total_count: number;
    accurate_count: number;
    inaccurate_count: number;
    accuracy_rate: number;
    needs_improvement: boolean;
  };
  improvement_count: number;
  re_extracted_count: number;
  session: any;
  before_prompt: {
    content: string;
    version: number;
    type: string;
  };
  after_prompt: {
    content: string;
    version: number;
    type: string;
    performance_score?: number;
  };
  reviews: Review[];
}

export interface Cluster {
  cluster_id: number;
  reviews: Review[];
  suggestions: string[];
}
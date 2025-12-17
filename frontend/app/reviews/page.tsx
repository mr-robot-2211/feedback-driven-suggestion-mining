'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiService } from '@/lib/api';
import type { Review, FeedbackRequest } from '@/lib/types';
import ModelUpload from '@/components/ModelUpload';

// Form validation schema
const feedbackSchema = z.object({
  review_id: z.number(),
  is_accurate: z.boolean(),
  accuracy_comment: z.string().optional(),
  needs_improvement: z.boolean().optional(),
  improvement_comment: z.string().optional(),
});

type FeedbackFormData = z.infer<typeof feedbackSchema>;

// Component props
interface ReviewRowProps {
  review: Review;
  onSubmitFeedback: (data: FeedbackFormData) => void;
  isSubmitting: boolean;
  onTrainingComplete?: (reviewId: number) => void;
}

// Individual review row component
function ReviewRow({ review, onSubmitFeedback, isSubmitting, onTrainingComplete }: ReviewRowProps) {
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [isAccurate, setIsAccurate] = useState<boolean | null>(null);
  const [needsImprovement, setNeedsImprovement] = useState(false);
  const [accuracyComment, setAccuracyComment] = useState('');
  const [improvementComment, setImprovementComment] = useState('');
  const [isTraining, setIsTraining] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
  } = useForm<FeedbackFormData>({
    resolver: zodResolver(feedbackSchema),
    defaultValues: {
      review_id: review.id,
      is_accurate: false,
      accuracy_comment: '',
      needs_improvement: false,
      improvement_comment: '',
    },
  });

  const handleAccuracyChange = (value: boolean) => {
    setIsAccurate(value);
    if (value) {
      setAccuracyComment(''); // Clear comment for positive feedback
    }
  };

  const onSubmit = async (data: FeedbackFormData) => {
    console.log('🚀 onSubmit called with data:', data);
    console.log('🚀 Current state values:', { isAccurate, accuracyComment, needsImprovement, improvementComment });
    
    // Validate that accuracy is selected
    if (isAccurate === null) {
      console.error('Please select accuracy assessment');
      return;
    }

    const feedbackData = {
      review_id: review.id,
      is_accurate: isAccurate,
      accuracy_comment: accuracyComment,
      needs_improvement: needsImprovement,
      improvement_comment: improvementComment,
    };
    
    console.log('Form data from react-hook-form:', data);
    console.log('State values:', { isAccurate, accuracyComment, needsImprovement, improvementComment });
    console.log('Final feedback data being sent:', feedbackData);
    
    setIsTraining(true);
    await onSubmitFeedback(feedbackData);
    
    // Reset form
    setIsAccurate(null);
    setNeedsImprovement(false);
    setAccuracyComment('');
    setImprovementComment('');
    setShowFeedbackForm(false);
    setFeedbackSubmitted(true);
    setIsTraining(false);
    
    if (onTrainingComplete) {
      onTrainingComplete(review.id);
    }
  };

  return (
    <>
      <tr className="border-b border-gray-200 hover:bg-gray-50">
        <td className="px-6 py-4 text-sm text-gray-900 max-w-md">
          <div className="break-words">
            {review.text}
          </div>
        </td>
        <td className="px-6 py-4 text-sm text-gray-900 max-w-md">
          <div className="break-words">
            {review.extracted_suggestion || (
              <span className="text-gray-400 italic">No suggestion extracted</span>
            )}
          </div>
        </td>
        <td className="px-6 py-4 text-sm text-gray-900">
          <div className="flex flex-col space-y-2">
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
              review.verdict === 'Yes' 
                ? 'bg-green-100 text-green-800' 
                : review.verdict === 'No'
                ? 'bg-red-100 text-red-800'
                : 'bg-gray-100 text-gray-800'
            }`}>
              {review.verdict || 'Pending'}
            </span>
            {review.cluster_id && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                Cluster {review.cluster_id}
              </span>
            )}
          </div>
        </td>
        <td className="px-6 py-4 text-sm text-gray-900">
          <div className="flex flex-col space-y-2">
            {!showFeedbackForm && !feedbackSubmitted && (
              <button
                onClick={() => setShowFeedbackForm(true)}
                className="inline-flex items-center px-3 py-1 border border-transparent text-xs font-medium rounded text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                💬 Give Feedback
              </button>
            )}
            
            {feedbackSubmitted && (
              <div className="flex items-center text-green-600 text-xs">
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Feedback Submitted
              </div>
            )}
            
            {isTraining && (
              <div className="flex items-center text-blue-600 text-xs">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-1"></div>
                AI Training...
              </div>
            )}
          </div>
        </td>
      </tr>
      
      {/* Feedback Form Row */}
      {showFeedbackForm && !feedbackSubmitted && (
        <tr className="bg-blue-50 border-b border-gray-200">
          <td colSpan={4} className="px-6 py-4">
            <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
              <h4 className="text-sm font-medium text-gray-900 mb-4">Provide Feedback for AI Training</h4>
              
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {/* Accuracy Assessment */}
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-2 block">Is the extracted suggestion accurate?</label>
                  <div className="flex items-center space-x-4">
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="is_accurate"
                        checked={isAccurate === true}
                        onChange={() => handleAccuracyChange(true)}
                        className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300"
                      />
                      <span className="ml-2 text-green-600 font-medium">✅ Accurate</span>
                    </label>
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="is_accurate"
                        checked={isAccurate === false}
                        onChange={() => handleAccuracyChange(false)}
                        className="h-4 w-4 text-red-600 focus:ring-red-500 border-gray-300"
                      />
                      <span className="ml-2 text-red-600 font-medium">❌ Inaccurate</span>
                    </label>
                  </div>
                  
                  {isAccurate === false && (
                    <div className="mt-2">
                      <textarea
                        value={accuracyComment}
                        onChange={(e) => setAccuracyComment(e.target.value)}
                        placeholder="Please explain why this suggestion is inaccurate..."
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-sm"
                        rows={2}
                      />
                    </div>
                  )}
                </div>

                {/* Improvement Assessment */}
                <div>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={needsImprovement}
                      onChange={(e) => setNeedsImprovement(e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <span className="ml-2 text-blue-600 font-medium">🔧 Needs Improvement</span>
                  </label>
                  
                  {needsImprovement && (
                    <div className="mt-2">
                      <textarea
                        value={improvementComment}
                        onChange={(e) => setImprovementComment(e.target.value)}
                        placeholder="Please explain what improvements are needed..."
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-sm"
                        rows={2}
                      />
                    </div>
                  )}
                </div>

                {/* Validation Message */}
                {isAccurate === null && (
                  <div className="text-red-600 text-sm bg-red-50 p-2 rounded-md">
                    ⚠️ Please select whether the suggestion is accurate or not
                  </div>
                )}

                {/* Submit Buttons */}
                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowFeedbackForm(false)}
                    className="px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isAccurate === null || isSubmitting || isTraining}
                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? 'Submitting...' : isTraining ? 'Training AI...' : isAccurate === null ? 'Select Accuracy First' : 'Submit Feedback'}
                  </button>
                </div>
              </form>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// Main component
export default function ReviewTable() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showImprovementModal, setShowImprovementModal] = useState(false);
  const [improvementStatus, setImprovementStatus] = useState<string>('');
  const [beforePrompts, setBeforePrompts] = useState<any[]>([]);
  const [afterPrompts, setAfterPrompts] = useState<any[]>([]);
  const [showPromptComparison, setShowPromptComparison] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [availableModels, setAvailableModels] = useState<{models: string[], default_model: string}>({models: [], default_model: ''});
  const [useMemory, setUseMemory] = useState<boolean>(false);

  const feedbackCount = reviews.filter(r => r.feedback_val !== null).length;

  const fetchReviews = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiService.getReviews();
      setReviews(data);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to fetch reviews');
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailableModels = async () => {
    try {
      const models = await apiService.getAvailableModels();
      setAvailableModels(models);
      setSelectedModel(models.default_model);
    } catch (err: any) {
      console.error('Failed to fetch available models:', err);
    }
  };

  const checkMemoryPreference = async () => {
    try {
      const stats = await apiService.getMemoryStats();
      setUseMemory(stats.memory_enabled || false);
    } catch (error: any) {
      // Memory not enabled or not available
      console.log('Memory not enabled for this session');
      setUseMemory(false);
    }
  };

  useEffect(() => {
    fetchReviews();
    fetchAvailableModels();
    checkMemoryPreference();
  }, []);

  const handleSubmitFeedback = async (feedbackData: FeedbackFormData) => {
    try {
      setSubmitting(true);
      setError(null);
      setSuccessMessage(null);
      
      // Convert to API format
      const apiData = {
        review_id: feedbackData.review_id,
        is_accurate: feedbackData.is_accurate,
        accuracy_comment: feedbackData.accuracy_comment || '',
        needs_improvement: feedbackData.needs_improvement || false,
        improvement_comment: feedbackData.improvement_comment || '',
        model: selectedModel, // Include selected model for re-extraction
        use_memory: useMemory, // Use memory if it was enabled during upload
      };
      
      const response = await apiService.submitFeedback(apiData);
      
      // Check if prompt was improved
      if (response.prompt_improved) {
        // Show improvement modal
        setShowImprovementModal(true);
        setImprovementStatus('AI is learning from your feedback...');
        
        // Set before/after prompts for comparison
        setBeforePrompts([response.before_prompt]);
        setAfterPrompts([response.after_prompt]);
        
        // Update reviews with re-extracted suggestions
        if (response.reviews) {
          setReviews(response.reviews);
        }
        
        // Show detailed feedback information
        const feedbackInfo = response.feedback_used;
        const feedbackDetails = feedbackInfo ? 
          ` (Used ${feedbackInfo.total_feedback} feedback entries: ${feedbackInfo.accurate_count} accurate, ${feedbackInfo.inaccurate_count} inaccurate, ${feedbackInfo.improvement_requests} improvement requests)` : '';
        
        setSuccessMessage(`🎯 ${response.message}${feedbackDetails}`);
        
        // Show comparison after a brief delay
        setTimeout(() => {
          setShowImprovementModal(false);
          setShowPromptComparison(true);
          setImprovementStatus('');
        }, 2000);
      } else {
        // Just show success message for first feedback
        setSuccessMessage(`✅ ${response.message}`);
      }
      
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to submit feedback');
      throw err; // Re-throw to let the row component handle it
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrainingComplete = (reviewId: number) => {
    console.log(`Training completed for review ${reviewId}`);
  };

  const handleRefresh = () => {
    fetchReviews();
  };

  const handleDownloadCSV = async () => {
    try {
      // Fetch clusters to include in CSV
      const clustersData = await apiService.getClusters();
      
      // Prepare CSV data combining reviews and clusters
      const csvRows: string[] = [];
      
      // Add reviews section first
      csvRows.push('=== REVIEWS DATA ===');
      const reviewHeaders = ['ID', 'Review Text', 'Extracted Suggestion', 'Verdict', 'Cluster ID', 'Feedback Value', 'Feedback Comment', 'Needs Improvement', 'Improvement Comment', 'Created At', 'Updated At'];
      csvRows.push(reviewHeaders.join(','));

      reviews.forEach(review => {
        const row = [
          review.id.toString(),
          `"${(review.text || '').replace(/"/g, '""')}"`, // Escape quotes
          `"${(review.extracted_suggestion || '').replace(/"/g, '""')}"`,
          review.verdict || '',
          review.cluster_id?.toString() || '',
          review.feedback_val !== null ? review.feedback_val.toString() : '',
          `"${(review.feedback_comment || '').replace(/"/g, '""')}"`,
          review.needs_improvement ? 'true' : 'false',
          `"${(review.improvement_comment || '').replace(/"/g, '""')}"`,
          review.created_at || '',
          review.updated_at || ''
        ];
        csvRows.push(row.join(','));
      });
      
      // Add separator
      csvRows.push('');
      csvRows.push('=== CLUSTERS DATA ===');
      csvRows.push('Cluster ID,Number of Reviews,Number of Suggestions,Suggestions (pipe-separated),Review IDs (pipe-separated)');
      
      clustersData.forEach(cluster => {
        const suggestions = cluster.suggestions.join(' | ');
        const reviewIds = cluster.reviews.map(r => r.id.toString()).join(' | ');
        csvRows.push([
          cluster.cluster_id.toString(),
          cluster.reviews.length.toString(),
          cluster.suggestions.length.toString(),
          `"${suggestions.replace(/"/g, '""')}"`,
          reviewIds
        ].join(','));
      });
      
      // Create and download CSV
      const csvContent = csvRows.join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `reviews_and_clusters_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      console.error('Failed to download CSV:', err);
      alert('Failed to download CSV. Please try again.');
    }
  };


  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading reviews...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Review Management</h1>
                <p className="mt-1 text-sm text-gray-600">
                  Provide feedback to help the AI learn and improve continuously
                </p>
              </div>
              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <p className="text-sm text-gray-500">Feedback Collected</p>
                  <p className="text-2xl font-bold text-blue-600">{feedbackCount}</p>
                </div>
                
                {/* Model Selection Dropdown */}
                <div className="text-right">
                  <p className="text-sm text-gray-500 mb-1">Re-extraction Model</p>
                  <select
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    {availableModels.models.map((model) => (
                      <option key={model} value={model}>
                        {model.split('/').pop() || model}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-400 mt-1">Or upload custom model below</p>
                </div>
                
                <button
                  onClick={handleDownloadCSV}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 mr-2"
                >
                  <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Download CSV
                </button>
                <button
                  onClick={handleRefresh}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Refresh
                </button>
              </div>
            </div>
            
          </div>

          {/* Messages */}
          {error && (
            <div className="mx-6 mt-4 p-4 bg-red-50 border border-red-200 rounded-md">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              </div>
            </div>
          )}

          {successMessage && (
            <div className="mx-6 mt-4 p-4 bg-green-50 border border-green-200 rounded-md">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3 flex-1">
                  <p className="text-sm text-green-800">{successMessage}</p>
                </div>
              </div>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Review Text
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Extracted Suggestion
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status & Cluster
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    AI Training Feedback
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {reviews.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                      No reviews found. Upload a CSV file to get started.
                    </td>
                  </tr>
                ) : (
                  reviews.map((review) => (
                    <ReviewRow
                      key={review.id}
                      review={review}
                      onSubmitFeedback={handleSubmitFeedback}
                      isSubmitting={submitting}
                      onTrainingComplete={handleTrainingComplete}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>

        {/* Summary */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200">
          <div className="flex justify-between text-sm text-gray-600">
            <span>Total Reviews: {reviews.length}</span>
            <span>Feedback Provided: {feedbackCount}</span>
          </div>
        </div>
      </div>

      {/* Custom Model Upload Section */}
      <div className="mt-8">
        <ModelUpload 
          onUploadSuccess={(message) => {
            setSuccessMessage(`🎯 ${message}`);
            // Refresh available models after successful upload
            fetchAvailableModels();
            // Set the uploaded custom model as selected
            setSelectedModel('custom_model');
          }}
          onUploadError={(error) => {
            setError(`Model upload failed: ${error}`);
          }}
          showTitle={true}
        />
      </div>

        {/* Improvement Modal */}
        {showImprovementModal && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
              <div className="mt-3 text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-blue-100">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mt-4">AI Learning in Progress</h3>
                <div className="mt-2 px-7 py-3">
                  <p className="text-sm text-gray-500">{improvementStatus}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Prompt Comparison Modal */}
        {showPromptComparison && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-10 mx-auto p-5 border w-11/12 max-w-6xl shadow-lg rounded-md bg-white">
              <div className="mt-3">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-900">Prompt Improvement Results</h3>
                  <button
                    onClick={() => setShowPromptComparison(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Before Prompts */}
                  <div>
                    <h4 className="text-md font-semibold text-red-600 mb-3">Before Improvement</h4>
                    <div className="space-y-4">
                      {beforePrompts.map((prompt, index) => (
                        <div key={index} className="border border-red-200 rounded-lg p-4 bg-red-50">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-sm font-medium text-red-800 capitalize">{prompt.type} Prompt</span>
                            <span className="text-xs text-red-600">Old Version</span>
                          </div>
                          <p className="text-sm text-red-700 bg-white p-3 rounded border">
                            {prompt.content}
                          </p>
                          <div className="text-xs text-red-600 mt-1">
                            Version {prompt.version}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* After Prompts */}
                  <div>
                    <h4 className="text-md font-semibold text-green-600 mb-3">After Improvement</h4>
                    <div className="space-y-4">
                      {afterPrompts.map((prompt, index) => (
                        <div key={index} className="border border-green-200 rounded-lg p-4 bg-green-50">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-sm font-medium text-green-800 capitalize">{prompt.type} Prompt</span>
                            <span className="text-xs text-green-600">Improved Version</span>
                          </div>
                          <p className="text-sm text-green-700 bg-white p-3 rounded border">
                            {prompt.content}
                          </p>
                          <div className="text-xs text-green-600 mt-1">
                            Version {prompt.version}
                            {prompt.performance_score && ` • ${prompt.performance_score.toFixed(1)}% accuracy`}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-6 text-center">
                  <button
                    onClick={() => setShowPromptComparison(false)}
                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
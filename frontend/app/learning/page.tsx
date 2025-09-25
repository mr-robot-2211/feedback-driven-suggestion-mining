'use client';

import { useState, useEffect } from 'react';
import { apiService } from '@/lib/api';
import type { Review, Prompt } from '@/lib/types';

export default function LearningWorkflow() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [reviewsData, promptsData] = await Promise.all([
        apiService.getReviews(),
        apiService.getPrompts()
      ]);
      setReviews(reviewsData);
      setPrompts(promptsData);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const feedbackCount = reviews.filter(r => r.feedback_val !== null).length;
  const improvementCount = reviews.filter(r => r.needs_improvement).length;


  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading learning workflow...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="bg-white shadow rounded-lg mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">AI Learning Workflow</h1>
              <p className="mt-1 text-sm text-gray-600">
                See how your feedback continuously improves the AI system
              </p>
            </div>
          </div>
        </div>


        {/* Learning Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white shadow rounded-lg p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                  <span className="text-blue-600 font-bold">📊</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total Feedback</p>
                <p className="text-2xl font-bold text-gray-900">{feedbackCount}</p>
              </div>
            </div>
          </div>

          <div className="bg-white shadow rounded-lg p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                  <span className="text-green-600 font-bold">🎯</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Improvement Requests</p>
                <p className="text-2xl font-bold text-gray-900">{improvementCount}</p>
              </div>
            </div>
          </div>

          <div className="bg-white shadow rounded-lg p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                  <span className="text-purple-600 font-bold">🔄</span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Learning Cycles</p>
                <p className="text-2xl font-bold text-gray-900">{Math.floor(feedbackCount / 3)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Learning Process Steps */}
        <div className="bg-white shadow rounded-lg mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">How Your Feedback Improves the AI</h2>
          </div>
          <div className="p-6">
            <div className="space-y-8">
              {/* Step 1 */}
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
                    <span className="text-white font-bold">1</span>
                  </div>
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-medium text-gray-900">Feedback Collection</h3>
                  <p className="mt-1 text-gray-600">
                    You provide accuracy feedback (✅ Accurate / ❌ Inaccurate) and improvement suggestions for each extracted suggestion.
                  </p>
                  <div className="mt-2 text-sm text-gray-500">
                    <strong>Current Status:</strong> {feedbackCount} feedback entries collected
                  </div>
                </div>
              </div>

              {/* Step 2 */}
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <div className="w-10 h-10 bg-green-600 rounded-full flex items-center justify-center">
                    <span className="text-white font-bold">2</span>
                  </div>
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-medium text-gray-900">Pattern Analysis</h3>
                  <p className="mt-1 text-gray-600">
                    The AI analyzes your feedback patterns to identify common issues and improvement areas in suggestion extraction.
                  </p>
                  <div className="mt-2 text-sm text-gray-500">
                    <strong>Analysis:</strong> {improvementCount} improvement areas identified
                  </div>
                </div>
              </div>

              {/* Step 3 */}
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <div className="w-10 h-10 bg-purple-600 rounded-full flex items-center justify-center">
                    <span className="text-white font-bold">3</span>
                  </div>
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-medium text-gray-900">Prompt Improvement</h3>
                  <p className="mt-1 text-gray-600">
                    Based on your feedback, the AI automatically updates its prompts to extract better suggestions and create more meaningful clusters.
                  </p>
                  <div className="mt-2 text-sm text-gray-500">
                    <strong>Prompts Updated:</strong> {prompts.length} prompt versions available
                  </div>
                </div>
              </div>

              {/* Step 4 */}
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <div className="w-10 h-10 bg-orange-600 rounded-full flex items-center justify-center">
                    <span className="text-white font-bold">4</span>
                  </div>
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-medium text-gray-900">Continuous Learning</h3>
                  <p className="mt-1 text-gray-600">
                    The system regenerates suggestions and clusters using the improved prompts, providing better results for future reviews.
                  </p>
                  <div className="mt-2 text-sm text-gray-500">
                    <strong>Learning Status:</strong> Active - improves after every feedback
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Current Prompts */}
        <div className="bg-white shadow rounded-lg mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Current AI Prompts</h2>
            <p className="mt-1 text-sm text-gray-600">
              These prompts are continuously improved based on your feedback
            </p>
          </div>
          <div className="p-6">
            {prompts.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No prompts available yet. Submit some feedback to see the learning process!</p>
            ) : (
              <div className="space-y-4">
                {prompts.map((prompt) => (
                  <div key={prompt.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-medium text-gray-900 capitalize">{prompt.type} Prompt</h3>
                      <span className="text-xs text-gray-500">
                        Updated: {new Date(prompt.updated_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded">
                      {prompt.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Feedback Examples */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Recent Feedback Examples</h2>
            <p className="mt-1 text-sm text-gray-600">
              See how your feedback is being used to improve the system
            </p>
          </div>
          <div className="p-6">
            {reviews.filter(r => r.feedback_val !== null).length === 0 ? (
              <p className="text-gray-500 text-center py-4">No feedback provided yet. Start by reviewing suggestions in the Reviews page!</p>
            ) : (
              <div className="space-y-4">
                {reviews
                  .filter(r => r.feedback_val !== null)
                  .slice(0, 5)
                  .map((review) => (
                    <div key={review.id} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="text-sm text-gray-600 mb-2">
                            <strong>Review:</strong> {review.text.substring(0, 100)}...
                          </p>
                          <p className="text-sm text-gray-600 mb-2">
                            <strong>Suggestion:</strong> {review.extracted_suggestion}
                          </p>
                          <div className="flex items-center space-x-4 text-sm">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              review.feedback_val 
                                ? 'bg-green-100 text-green-800' 
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {review.feedback_val ? '✅ Accurate' : '❌ Inaccurate'}
                            </span>
                            {review.needs_improvement && (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                🔧 Needs Improvement
                              </span>
                            )}
                          </div>
                          {review.feedback_comment && (
                            <p className="text-sm text-gray-500 mt-2">
                              <strong>Comment:</strong> {review.feedback_comment}
                            </p>
                          )}
                          {review.improvement_comment && (
                            <p className="text-sm text-gray-500 mt-2">
                              <strong>Improvement:</strong> {review.improvement_comment}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

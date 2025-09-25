'use client';

import { useState, useEffect } from 'react';
import { apiService } from '@/lib/api';
import type { Review, Prompt } from '@/lib/types';

interface WorkflowStatus {
  totalReviews: number;
  processedReviews: number;
  feedbackCount: number;
  promptImprovements: number;
  lastFeedbackLoop: string | null;
  pipelineStatus: 'idle' | 'running' | 'completed' | 'error';
  feedbackLoopStatus: 'idle' | 'running' | 'completed' | 'error';
}

interface LearningMetrics {
  accuracy: number;
  improvementRate: number;
  totalIterations: number;
  lastImprovement: string | null;
}

export default function DashboardPage() {
  const [workflowStatus, setWorkflowStatus] = useState<WorkflowStatus>({
    totalReviews: 0,
    processedReviews: 0,
    feedbackCount: 0,
    promptImprovements: 0,
    lastFeedbackLoop: null,
    pipelineStatus: 'idle',
    feedbackLoopStatus: 'idle'
  });

  const [learningMetrics, setLearningMetrics] = useState<LearningMetrics>({
    accuracy: 0,
    improvementRate: 0,
    totalIterations: 0,
    lastImprovement: null
  });

  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch dashboard data
  const fetchDashboardData = async () => {
    try {
      const [reviews, prompts] = await Promise.all([
        apiService.getReviews(),
        apiService.getPrompts()
      ]);

      // Calculate workflow status
      const processedReviews = reviews.filter(r => r.verdict !== null).length;
      const feedbackCount = reviews.filter(r => r.feedback_val !== null).length;
      
      setWorkflowStatus({
        totalReviews: reviews.length,
        processedReviews,
        feedbackCount,
        promptImprovements: prompts.length,
        lastFeedbackLoop: null, // This would come from backend
        pipelineStatus: 'idle',
        feedbackLoopStatus: 'idle'
      });

      // Calculate learning metrics
      const validFeedback = reviews.filter(r => r.feedback_val === true).length;
      const totalFeedback = reviews.filter(r => r.feedback_val !== null).length;
      const accuracy = totalFeedback > 0 ? (validFeedback / totalFeedback) * 100 : 0;

      setLearningMetrics({
        accuracy: Math.round(accuracy),
        improvementRate: 0, // This would be calculated from historical data
        totalIterations: 0,
        lastImprovement: null
      });

      // Generate recent activity
      const activity = reviews.slice(0, 10).map(review => ({
        id: review.id,
        type: 'review_processed',
        message: `Review ${review.id} processed: ${review.verdict === 'Yes' ? 'Suggestion found' : 'No suggestion'}`,
        timestamp: new Date(review.updated_at).toLocaleString(),
        status: 'completed'
      }));

      setRecentActivity(activity);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 5000); // Refresh every 5 seconds
    return () => clearInterval(interval);
  }, []);

  const triggerFeedbackLoop = async () => {
    try {
      setWorkflowStatus(prev => ({ ...prev, feedbackLoopStatus: 'running' }));
      // This would call the actual feedback loop endpoint
      await new Promise(resolve => setTimeout(resolve, 2000)); // Simulate processing
      setWorkflowStatus(prev => ({ ...prev, feedbackLoopStatus: 'completed' }));
      fetchDashboardData();
    } catch (error) {
      setWorkflowStatus(prev => ({ ...prev, feedbackLoopStatus: 'error' }));
    }
  };

  const triggerPipeline = async () => {
    try {
      setWorkflowStatus(prev => ({ ...prev, pipelineStatus: 'running' }));
      await apiService.processReviews();
      setWorkflowStatus(prev => ({ ...prev, pipelineStatus: 'completed' }));
      fetchDashboardData();
    } catch (error) {
      setWorkflowStatus(prev => ({ ...prev, pipelineStatus: 'error' }));
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">AI Agentic Workflow Dashboard</h1>
          <p className="mt-2 text-gray-600">Real-time monitoring of continuous learning and improvement</p>
        </div>

        {/* Workflow Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total Reviews</p>
                <p className="text-2xl font-semibold text-gray-900">{workflowStatus.totalReviews}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Processed</p>
                <p className="text-2xl font-semibold text-gray-900">{workflowStatus.processedReviews}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Feedback Received</p>
                <p className="text-2xl font-semibold text-gray-900">{workflowStatus.feedbackCount}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Prompt Improvements</p>
                <p className="text-2xl font-semibold text-gray-900">{workflowStatus.promptImprovements}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Learning Metrics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Learning Metrics</h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Accuracy Rate</span>
                <div className="flex items-center">
                  <div className="w-32 bg-gray-200 rounded-full h-2 mr-3">
                    <div 
                      className="bg-green-600 h-2 rounded-full transition-all duration-500" 
                      style={{ width: `${learningMetrics.accuracy}%` }}
                    ></div>
                  </div>
                  <span className="text-sm font-medium text-gray-900">{learningMetrics.accuracy}%</span>
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Improvement Rate</span>
                <span className="text-sm font-medium text-gray-900">{learningMetrics.improvementRate}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Total Iterations</span>
                <span className="text-sm font-medium text-gray-900">{learningMetrics.totalIterations}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Agentic Workflow Status</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Pipeline Status</span>
                <div className="flex items-center">
                  <div className={`w-3 h-3 rounded-full mr-2 ${
                    workflowStatus.pipelineStatus === 'running' ? 'bg-yellow-400 animate-pulse' :
                    workflowStatus.pipelineStatus === 'completed' ? 'bg-green-400' :
                    workflowStatus.pipelineStatus === 'error' ? 'bg-red-400' : 'bg-gray-400'
                  }`}></div>
                  <span className="text-sm font-medium capitalize">{workflowStatus.pipelineStatus}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Feedback Loop</span>
                <div className="flex items-center">
                  <div className={`w-3 h-3 rounded-full mr-2 ${
                    workflowStatus.feedbackLoopStatus === 'running' ? 'bg-yellow-400 animate-pulse' :
                    workflowStatus.feedbackLoopStatus === 'completed' ? 'bg-green-400' :
                    workflowStatus.feedbackLoopStatus === 'error' ? 'bg-red-400' : 'bg-gray-400'
                  }`}></div>
                  <span className="text-sm font-medium capitalize">{workflowStatus.feedbackLoopStatus}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Workflow Controls</h3>
          <div className="flex space-x-4">
            <button
              onClick={triggerPipeline}
              disabled={workflowStatus.pipelineStatus === 'running'}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {workflowStatus.pipelineStatus === 'running' ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processing...
                </>
              ) : (
                'Run AI Pipeline'
              )}
            </button>
            <button
              onClick={triggerFeedbackLoop}
              disabled={workflowStatus.feedbackLoopStatus === 'running'}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {workflowStatus.feedbackLoopStatus === 'running' ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Learning...
                </>
              ) : (
                'Trigger Learning Loop'
              )}
            </button>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Recent Activity</h3>
          </div>
          <div className="divide-y divide-gray-200">
            {recentActivity.map((activity, index) => (
              <div key={index} className="px-6 py-4 flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                </div>
                <div className="ml-4 flex-1">
                  <p className="text-sm text-gray-900">{activity.message}</p>
                  <p className="text-xs text-gray-500">{activity.timestamp}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}







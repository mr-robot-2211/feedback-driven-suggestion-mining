'use client';

import { useState, useEffect } from 'react';
import { apiService } from '@/lib/api';
import type { Cluster } from '@/lib/types';

interface ClusterCardProps {
  cluster: Cluster;
}

function ClusterCard({ cluster }: ClusterCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="bg-white shadow rounded-lg border border-gray-200">
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-lg font-medium text-gray-900">
              Cluster {cluster.cluster_id}
            </h3>
            <p className="text-sm text-gray-600">
              {cluster.reviews.length} reviews • {cluster.suggestions.length} suggestions
            </p>
          </div>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="inline-flex items-center px-3 py-1 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            {isExpanded ? 'Collapse' : 'Expand'}
            <svg
              className={`ml-2 h-4 w-4 transform transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>

      <div className="px-6 py-4">
        {/* Suggestions Summary */}
        <div className="mb-4">
          <h4 className="text-sm font-medium text-gray-900 mb-2">Key Suggestions:</h4>
          <div className="space-y-2">
            {cluster.suggestions.slice(0, isExpanded ? cluster.suggestions.length : 3).map((suggestion, index) => (
              <div
                key={index}
                className="flex items-start space-x-2 p-2 bg-blue-50 rounded-md"
              >
                <div className="flex-shrink-0 w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center">
                  <span className="text-xs font-medium text-blue-600">{index + 1}</span>
                </div>
                <p className="text-sm text-blue-800">{suggestion}</p>
              </div>
            ))}
            {!isExpanded && cluster.suggestions.length > 3 && (
              <p className="text-sm text-gray-500 italic">
                +{cluster.suggestions.length - 3} more suggestions
              </p>
            )}
          </div>
        </div>

        {/* Expanded View */}
        {isExpanded && (
          <div className="space-y-4">
            {/* All Suggestions */}
            <div>
              <h4 className="text-sm font-medium text-gray-900 mb-2">All Suggestions:</h4>
              <div className="space-y-2">
                {cluster.suggestions.map((suggestion, index) => (
                  <div
                    key={index}
                    className="p-3 bg-gray-50 rounded-md border-l-4 border-blue-400"
                  >
                    <p className="text-sm text-gray-800">{suggestion}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Reviews */}
            <div>
              <h4 className="text-sm font-medium text-gray-900 mb-2">Related Reviews:</h4>
              <div className="space-y-3">
                {cluster.reviews.map((review) => (
                  <div
                    key={review.id}
                    className="p-3 bg-gray-50 rounded-md border border-gray-200"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-medium text-gray-500">
                        Review #{review.id}
                      </span>
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        review.verdict === 'Yes' 
                          ? 'bg-green-100 text-green-800' 
                          : review.verdict === 'No'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {review.verdict || 'Pending'}
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 mb-2">{review.text}</p>
                    {review.extracted_suggestion && (
                      <div className="p-2 bg-blue-50 rounded border-l-4 border-blue-400">
                        <p className="text-sm text-blue-800">
                          <span className="font-medium">Suggestion:</span> {review.extracted_suggestion}
                        </p>
                      </div>
                    )}
                    {review.feedback_comment && (
                      <div className="mt-2 p-2 bg-yellow-50 rounded border-l-4 border-yellow-400">
                        <p className="text-sm text-yellow-800">
                          <span className="font-medium">Feedback:</span> {review.feedback_comment}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ClustersPage() {
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchClusters = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiService.getClusters();
      setClusters(data);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to fetch clusters');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClusters();
  }, []);

  const handleRefresh = () => {
    fetchClusters();
  };

  const handleDownloadCSV = async () => {
    try {
      // Fetch reviews to include in CSV
      const reviews = await apiService.getReviews();
      
      // Prepare CSV data combining clusters and reviews
      const csvRows: string[] = [];
      
      // Add clusters section
      csvRows.push('=== CLUSTERS DATA ===');
      csvRows.push('Cluster ID,Number of Reviews,Number of Suggestions,Suggestions (pipe-separated),Review IDs (pipe-separated)');
      
      clusters.forEach(cluster => {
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
      
      // Add separator
      csvRows.push('');
      csvRows.push('=== REVIEWS DATA ===');
      
      // Add reviews section
      const reviewHeaders = ['ID', 'Review Text', 'Extracted Suggestion', 'Verdict', 'Cluster ID', 'Feedback Value', 'Feedback Comment', 'Needs Improvement', 'Improvement Comment', 'Created At', 'Updated At'];
      csvRows.push(reviewHeaders.join(','));
      
      reviews.forEach(review => {
        const row = [
          review.id.toString(),
          `"${(review.text || '').replace(/"/g, '""')}"`,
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
      
      // Create and download CSV
      const csvContent = csvRows.join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `clusters_and_reviews_${new Date().toISOString().split('T')[0]}.csv`);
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
          <svg className="animate-spin h-8 w-8 text-blue-600 mx-auto" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="mt-2 text-gray-600">Loading clusters...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Review Clusters</h1>
              <p className="mt-1 text-sm text-gray-600">
                Grouped suggestions and related reviews for better analysis
              </p>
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

        {/* Error Display */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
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

        {/* Clusters Grid */}
        {clusters.length === 0 ? (
          <div className="text-center py-12">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No clusters found</h3>
            <p className="mt-1 text-sm text-gray-500">
              Upload and process reviews to see clustered suggestions.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {clusters.map((cluster) => (
              <ClusterCard key={cluster.cluster_id} cluster={cluster} />
            ))}
          </div>
        )}

        {/* Summary Stats */}
        {clusters.length > 0 && (
          <div className="mt-8 bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Summary Statistics</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{clusters.length}</div>
                <div className="text-sm text-gray-600">Total Clusters</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {clusters.reduce((sum, cluster) => sum + cluster.reviews.length, 0)}
                </div>
                <div className="text-sm text-gray-600">Total Reviews</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {clusters.reduce((sum, cluster) => sum + cluster.suggestions.length, 0)}
                </div>
                <div className="text-sm text-gray-600">Total Suggestions</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}







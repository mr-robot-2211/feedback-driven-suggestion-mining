'use client';

import { useState, useEffect } from 'react';
import { apiService } from '@/lib/api';

interface MemoryEntry {
  id?: number;
  type: string;
  content: any;
  session_id?: string;
  timestamp?: string;
  embedding_id?: string;
}

interface ChromaDBEntry {
  embedding_id: string;
  document: string | null;
  metadata: any;
}

export default function MemoryPage() {
  const [sqliteEntries, setSqliteEntries] = useState<MemoryEntry[]>([]);
  const [chromadbEntries, setChromaDBEntries] = useState<ChromaDBEntry[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'sqlite' | 'chromadb' | 'stats'>('stats');
  const [expandedEntries, setExpandedEntries] = useState<Set<number | string>>(new Set());

  const fetchMemoryData = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiService.getMemoryData();
      setSqliteEntries(data.sqlite_entries || []);
      setChromaDBEntries(data.chromadb_entries || []);
      setStats(data.stats || {});
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to fetch memory data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMemoryData();
  }, []);

  const toggleExpand = (id: number | string) => {
    const newExpanded = new Set(expandedEntries);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedEntries(newExpanded);
  };

  const formatContent = (content: any): string => {
    if (typeof content === 'string') {
      return content;
    }
    return JSON.stringify(content, null, 2);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading memory data...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">AI Memory Storage</h1>
              <p className="mt-1 text-sm text-gray-600">
                View stored memory data from SQLite (metadata) and ChromaDB (vector embeddings)
              </p>
            </div>
            <button
              onClick={fetchMemoryData}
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

        {/* Tabs */}
        <div className="mb-6 border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('stats')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'stats'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Statistics
            </button>
            <button
              onClick={() => setActiveTab('sqlite')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'sqlite'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              SQLite Entries ({sqliteEntries.length})
            </button>
            <button
              onClick={() => setActiveTab('chromadb')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'chromadb'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              ChromaDB Vectors ({chromadbEntries.length})
            </button>
          </nav>
        </div>

        {/* Stats Tab */}
        {activeTab === 'stats' && (
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Memory Statistics</h2>
            {stats && !stats.error ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="text-sm text-blue-600 font-medium">Total Entries (SQLite)</div>
                  <div className="text-2xl font-bold text-blue-900 mt-1">{stats.total_entries || 0}</div>
                </div>
                <div className="bg-purple-50 p-4 rounded-lg">
                  <div className="text-sm text-purple-600 font-medium">Max Size</div>
                  <div className="text-2xl font-bold text-purple-900 mt-1">{stats.max_size || 1000}</div>
                </div>
                <div className="bg-green-50 p-4 rounded-lg">
                  <div className="text-sm text-green-600 font-medium">Current Size</div>
                  <div className="text-2xl font-bold text-green-900 mt-1">{stats.current_size || 0}</div>
                </div>
                {stats.vector_store && (
                  <div className="bg-indigo-50 p-4 rounded-lg">
                    <div className="text-sm text-indigo-600 font-medium">Vector Store Entries</div>
                    <div className="text-2xl font-bold text-indigo-900 mt-1">{stats.vector_store.total_vectors || 0}</div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-gray-500">No statistics available</p>
            )}

            {/* Type Distribution */}
            {stats && stats.type_distribution && Object.keys(stats.type_distribution).length > 0 && (
              <div className="mt-6">
                <h3 className="text-md font-medium text-gray-900 mb-3">Entry Type Distribution</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {Object.entries(stats.type_distribution).map(([type, count]: [string, any]) => (
                    <div key={type} className="bg-gray-50 p-3 rounded">
                      <div className="text-sm text-gray-600 capitalize">{type.replace('_', ' ')}</div>
                      <div className="text-xl font-bold text-gray-900">{count}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SQLite Tab */}
        {activeTab === 'sqlite' && (
          <div className="space-y-4">
            {sqliteEntries.length === 0 ? (
              <div className="bg-white shadow rounded-lg p-12 text-center">
                <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                </svg>
                <h3 className="mt-2 text-sm font-medium text-gray-900">No SQLite entries</h3>
                <p className="mt-1 text-sm text-gray-500">Memory entries will appear here when agentic features are used.</p>
              </div>
            ) : (
              sqliteEntries.map((entry) => (
                <div key={entry.id} className="bg-white shadow rounded-lg border border-gray-200">
                  <div className="px-6 py-4 border-b border-gray-200">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            entry.type === 'extraction' ? 'bg-blue-100 text-blue-800' :
                            entry.type === 'feedback' ? 'bg-green-100 text-green-800' :
                            entry.type === 'cluster' ? 'bg-purple-100 text-purple-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {entry.type}
                          </span>
                          {entry.session_id && (
                            <span className="text-xs text-gray-500">
                              Session: {entry.session_id.substring(0, 8)}...
                            </span>
                          )}
                          {entry.timestamp && (
                            <span className="text-xs text-gray-500">
                              {new Date(entry.timestamp).toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => toggleExpand(entry.id!)}
                        className="ml-4 text-sm text-blue-600 hover:text-blue-800"
                      >
                        {expandedEntries.has(entry.id!) ? 'Collapse' : 'Expand'}
                      </button>
                    </div>
                  </div>
                  {expandedEntries.has(entry.id!) && (
                    <div className="px-6 py-4 bg-gray-50">
                      <div className="space-y-2">
                        <div>
                          <label className="text-xs font-medium text-gray-700">Content:</label>
                          <pre className="mt-1 text-sm bg-white p-3 rounded border overflow-auto max-h-64">
                            {formatContent(entry.content)}
                          </pre>
                        </div>
                        {entry.embedding_id && (
                          <div>
                            <label className="text-xs font-medium text-gray-700">Embedding ID:</label>
                            <p className="mt-1 text-sm text-gray-600 font-mono">{entry.embedding_id}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* ChromaDB Tab */}
        {activeTab === 'chromadb' && (
          <div className="space-y-4">
            {chromadbEntries.length === 0 ? (
              <div className="bg-white shadow rounded-lg p-12 text-center">
                <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <h3 className="mt-2 text-sm font-medium text-gray-900">No ChromaDB entries</h3>
                <p className="mt-1 text-sm text-gray-500">Vector embeddings will appear here when similarity search is used.</p>
              </div>
            ) : (
              chromadbEntries.map((entry, index) => (
                <div key={entry.embedding_id || index} className="bg-white shadow rounded-lg border border-gray-200">
                  <div className="px-6 py-4 border-b border-gray-200">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                            Vector Embedding
                          </span>
                          <span className="text-xs font-mono text-gray-600">
                            ID: {entry.embedding_id.substring(0, 20)}...
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => toggleExpand(entry.embedding_id)}
                        className="ml-4 text-sm text-blue-600 hover:text-blue-800"
                      >
                        {expandedEntries.has(entry.embedding_id) ? 'Collapse' : 'Expand'}
                      </button>
                    </div>
                  </div>
                  {expandedEntries.has(entry.embedding_id) && (
                    <div className="px-6 py-4 bg-gray-50">
                      <div className="space-y-3">
                        {entry.document && (
                          <div>
                            <label className="text-xs font-medium text-gray-700">Document Text:</label>
                            <p className="mt-1 text-sm bg-white p-3 rounded border">{entry.document}</p>
                          </div>
                        )}
                        {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                          <div>
                            <label className="text-xs font-medium text-gray-700">Metadata:</label>
                            <pre className="mt-1 text-sm bg-white p-3 rounded border overflow-auto max-h-64">
                              {JSON.stringify(entry.metadata, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}


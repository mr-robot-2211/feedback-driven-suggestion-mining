'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiService } from '@/lib/api';
import type { UploadResponse, ProcessResponse } from '@/lib/types';
import ModelUpload from '@/components/ModelUpload';

const uploadSchema = z.object({
  csvFile: z.any().refine((file) => {
    if (!file) return false;
    // Handle both File object and FileList
    const selectedFile = file instanceof FileList ? file[0] : file;
    return selectedFile instanceof File && (selectedFile.type === 'text/csv' || selectedFile.name.toLowerCase().endsWith('.csv'));
  }, { message: 'Please select a CSV file' }),
  selectedModel: z.string().optional(),
});

type UploadFormData = z.infer<typeof uploadSchema>;

export default function UploadPage() {
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null);
  const [processResult, setProcessResult] = useState<ProcessResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [defaultModel, setDefaultModel] = useState<string>('');
  const [useMemory, setUseMemory] = useState<boolean>(false);
  const [memoryStats, setMemoryStats] = useState<any>(null);
  const [memoryInitialized, setMemoryInitialized] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    reset,
  } = useForm<UploadFormData>({
    resolver: zodResolver(uploadSchema),
    defaultValues: {
      selectedModel: '',
    },
  });

  const selectedModel = watch('selectedModel');

  // Load available models and memory stats on component mount
  useEffect(() => {
    const loadModels = async () => {
      try {
        const response = await apiService.getAvailableModels();
        setAvailableModels(response.models);
        setDefaultModel(response.default_model);
        // Set default model in form
        reset({ selectedModel: response.default_model });
      } catch (error) {
        console.error('Failed to load models:', error);
      }
    };
    
    const loadMemoryStats = async () => {
      try {
        const stats = await apiService.getMemoryStats();
        if (stats.memory_enabled) {
          setUseMemory(true);
          setMemoryStats(stats);
        }
        setMemoryInitialized(true);
      } catch (error: any) {
        // Memory not enabled or not available
        if (error.message?.includes('Backend server')) {
          console.warn('Backend server not running. Memory features unavailable.');
        } else {
          console.log('Memory not enabled:', error);
        }
        setMemoryInitialized(true);
      }
    };
    
    loadModels();
    loadMemoryStats();
  }, [reset]);
  
  // Set memory preference when toggle changes (but not on initial load)
  useEffect(() => {
    if (!memoryInitialized) return; // Skip on initial load
    
    const setMemoryPref = async () => {
      try {
        await apiService.setMemoryPreference(useMemory);
        if (useMemory) {
          const stats = await apiService.getMemoryStats();
          setMemoryStats(stats);
        } else {
          setMemoryStats(null);
        }
      } catch (error: any) {
        // If backend is not running, keep the UI state but don't crash
        if (error.message?.includes('Backend server')) {
          console.warn('Backend server not running. Memory preference saved locally only.');
        } else {
          console.error('Failed to set memory preference:', error);
        }
      }
    };
    setMemoryPref();
  }, [useMemory, memoryInitialized]);

  const selectedFile = watch('csvFile');

  // Helper function to get file info safely
  const getFileInfo = (file: any) => {
    if (!file) return null;
    const actualFile = file instanceof FileList ? file[0] : file;
    if (!actualFile || !actualFile.name) return null;
    return {
      name: actualFile.name,
      size: actualFile.size
    };
  };

  const fileInfo = getFileInfo(selectedFile);

  // Debug form state
  console.log('Form errors:', errors);
  console.log('Selected file:', selectedFile);
  console.log('File info:', fileInfo);

  const onSubmit = async (data: UploadFormData) => {
    setIsUploading(true);
    setError(null);
    setUploadResult(null);
    setProcessResult(null);

    try {
      // Handle both File object and FileList safely
      const file = data.csvFile instanceof FileList ? data.csvFile[0] : data.csvFile;
      if (!file || !file.name) {
        throw new Error('No valid file selected');
      }
      console.log('Uploading file:', file.name, 'Size:', file.size, 'Type:', file.type);
      const result = await apiService.uploadReviews(file, data.selectedModel);
      setUploadResult(result);
      setError(null); // Clear any previous errors
    } catch (err: any) {
      console.error('Upload error:', err);
      setError(err.response?.data?.error || err.message || 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleProcessReviews = async () => {
    if (!uploadResult?.reviews.length) {
      setError('No reviews to process. Please upload a CSV file first.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      // Pass memory preference to API
      const result = await apiService.processReviews(selectedModel, useMemory);
      setProcessResult(result);
      
      // Update memory stats if memory is enabled
      if (useMemory && result.memory_stats) {
        setMemoryStats(result.memory_stats);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Processing failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    reset();
    setUploadResult(null);
    setProcessResult(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h1 className="text-2xl font-bold text-gray-900">Upload Reviews</h1>
            <p className="mt-1 text-sm text-gray-600">
              Upload a CSV file containing reviews and process them with AI
            </p>
            
            {/* Step-by-step guide */}
            <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-md">
              <h3 className="text-sm font-medium text-blue-800 mb-2">How it works:</h3>
              <ol className="text-sm text-blue-700 space-y-1">
                <li>1. <strong>Select CSV file</strong> - Choose your reviews file</li>
                <li>2. <strong>Choose AI model</strong> - Select which AI to use for processing</li>
                <li>3. <strong>Upload</strong> - Upload the file to the system</li>
                <li>4. <strong>Extract suggestions</strong> - Click to process reviews with AI</li>
                <li>5. <strong>Review results</strong> - Go to Reviews page to see suggestions and provide feedback</li>
              </ol>
            </div>
          </div>

          <div className="px-6 py-6">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              {/* File Upload */}
              <div>
                <label htmlFor="csvFile" className="block text-sm font-medium text-gray-700">
                  CSV File
                </label>
                <div className="mt-2">
                  <input
                    {...register('csvFile')}
                    type="file"
                    accept=".csv"
                    className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                </div>
                {fileInfo && (
                  <p className="mt-2 text-sm text-gray-600">
                    Selected: {fileInfo.name} 
                    ({(fileInfo.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>

              {/* Model Selection */}
              <div>
                <label htmlFor="selectedModel" className="block text-sm font-medium text-gray-700">
                  AI Model
                </label>
                <div className="mt-2">
                  <select
                    {...register('selectedModel')}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  >
                    {availableModels.map((model) => (
                      <option key={model} value={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-sm text-gray-500">
                    Select the AI model to use for processing reviews
                  </p>
                </div>
              </div>

              {/* Memory Toggle */}
              <div className="bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-lg p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center">
                      <label className="flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useMemory}
                          onChange={(e) => setUseMemory(e.target.checked)}
                          className="h-5 w-5 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                        />
                        <span className="ml-3">
                          <span className="text-sm font-medium text-gray-900">
                            🧠 Enable AI Memory (Agentic Learning)
                          </span>
                        </span>
                      </label>
                    </div>
                    <p className="mt-2 text-sm text-gray-600">
                      When enabled, the AI learns from your feedback and uses past experiences to improve future extractions.
                      This creates a smarter, more personalized experience over time.
                    </p>
                    {useMemory && memoryStats && (
                      <div className="mt-3 p-3 bg-white rounded border border-purple-200">
                        <p className="text-xs font-medium text-purple-800 mb-1">Memory Status:</p>
                        <div className="grid grid-cols-2 gap-2 text-xs text-gray-700">
                          <div>
                            <span className="font-medium">Entries:</span> {memoryStats.stats?.total_entries || 0}
                          </div>
                          <div>
                            <span className="font-medium">Feedback:</span> {memoryStats.stats?.type_distribution?.feedback || 0}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  {useMemory && (
                    <div className="ml-4 flex-shrink-0">
                      <div className="flex items-center justify-center w-12 h-12 bg-purple-100 rounded-full">
                        <span className="text-2xl">🧠</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Upload Button */}
              <div className="flex justify-between">
                <button
                  type="submit"
                  disabled={isUploading}
                  className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUploading ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Uploading CSV...
                    </>
                  ) : (
                    'Upload CSV'
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  Reset
                </button>
              </div>
            </form>

            {/* Error Display */}
            {error && (
              <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-md">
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

            {/* Upload Results */}
            {uploadResult && (
              <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-md">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-green-800 font-medium">✅ {uploadResult.message}</p>
                    <p className="mt-1 text-sm text-green-700">
                      {uploadResult.reviews.length} reviews uploaded successfully
                    </p>
                    <p className="mt-2 text-sm text-green-600 font-medium">
                      Next step: Click "Extract Suggestions with AI" to process the reviews
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Process Button */}
            {uploadResult && uploadResult.reviews.length > 0 && (
              <div className="mt-6">
                <button
                  onClick={handleProcessReviews}
                  disabled={isProcessing}
                  className="w-full inline-flex justify-center items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessing ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Extracting Suggestions...
                    </>
                  ) : (
                    'Extract Suggestions with AI'
                  )}
                </button>
              </div>
            )}

            {/* Processing Results */}
            {processResult && (
              <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-md">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3 flex-1">
                    <p className="text-sm text-blue-800 font-medium">✅ {processResult.message}</p>
                    <p className="mt-1 text-sm text-blue-700">
                      {processResult.processed_count || 0} reviews processed
                    </p>
                    
                    {/* Agentic Memory Indicator */}
                    {processResult.memory_enabled && (
                      <div className="mt-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                        <div className="flex items-start">
                          <span className="text-xl mr-2">🧠</span>
                          <div className="flex-1">
                            <p className="text-sm font-medium text-purple-800">
                              Agentic Memory Active
                            </p>
                            <p className="text-xs text-purple-700 mt-1">
                              AI is using past feedback to enhance extractions. {processResult.memory_stats?.total_entries || 0} memories retrieved.
                            </p>
                            {processResult.memory_stats && (
                              <div className="mt-2 text-xs text-purple-600">
                                <span className="inline-block mr-3">
                                  📊 {processResult.memory_stats.total_entries} total entries
                                </span>
                                <span className="inline-block">
                                  💡 {processResult.memory_stats.type_distribution?.feedback || 0} feedback patterns
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                    
                    <p className="mt-2 text-sm text-blue-600 font-medium">
                      Next step: Go to "Reviews" page to see extracted suggestions and provide feedback
                    </p>
                    {processResult.errors && processResult.errors.length > 0 && (
                      <p className="mt-1 text-sm text-yellow-700">
                        {processResult.errors.length} errors occurred during processing
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Custom Model Upload Section */}
        <div className="mt-8">
          <ModelUpload 
            onUploadSuccess={(message) => {
              console.log('Model upload success:', message);
            }}
            onUploadError={(error) => {
              console.error('Model upload error:', error);
            }}
          />
        </div>
      </div>
    </div>
  );
}

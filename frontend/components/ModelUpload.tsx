'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiService } from '@/lib/api';

const modelUploadSchema = z.object({
  modelFile: z.any().refine((file) => {
    if (!file) return false;
    const selectedFile = file instanceof FileList ? file[0] : file;
    return selectedFile instanceof File && selectedFile.name.toLowerCase().endsWith('.pth');
  }, { message: 'Please select a .pth model file' }),
  inputDim: z.number().min(1).max(1000),
  hiddenDim: z.number().min(1).max(1000),
  outputDim: z.number().min(1).max(1000),
});

type ModelUploadFormData = z.infer<typeof modelUploadSchema>;

interface ModelUploadProps {
  onUploadSuccess?: (message: string) => void;
  onUploadError?: (error: string) => void;
  className?: string;
  showTitle?: boolean;
}

export default function ModelUpload({ 
  onUploadSuccess, 
  onUploadError, 
  className = '',
  showTitle = true 
}: ModelUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<{ success: boolean; message: string } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm<ModelUploadFormData>({
    resolver: zodResolver(modelUploadSchema),
    defaultValues: {
      inputDim: 128,
      hiddenDim: 64,
      outputDim: 10,
    },
  });

  const selectedFile = watch('modelFile');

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

  const onSubmit = async (data: ModelUploadFormData) => {
    setIsUploading(true);
    setUploadResult(null);

    try {
      const file = data.modelFile instanceof FileList ? data.modelFile[0] : data.modelFile;
      if (!file || !file.name) {
        throw new Error('No valid file selected');
      }

      const result = await apiService.uploadCustomModel(
        file,
        data.inputDim,
        data.hiddenDim,
        data.outputDim
      );

      setUploadResult(result);

      if (result.success) {
        onUploadSuccess?.(result.message);
        reset();
      } else {
        onUploadError?.(result.message);
      }
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || err.message || 'Upload failed';
      setUploadResult({ success: false, message: errorMessage });
      onUploadError?.(errorMessage);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className={`bg-white shadow rounded-lg ${className}`}>
      {showTitle && (
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Upload Custom Model</h3>
          <p className="mt-1 text-sm text-gray-600">
            Upload a custom PyTorch model (.pth file) for processing reviews
          </p>
        </div>
      )}

      <div className="px-6 py-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Model File Upload */}
          <div>
            <label htmlFor="modelFile" className="block text-sm font-medium text-gray-700">
              Model File (.pth)
            </label>
            <div className="mt-2">
              <input
                {...register('modelFile')}
                type="file"
                accept=".pth"
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              />
            </div>
            {fileInfo && (
              <p className="mt-2 text-sm text-gray-600">
                Selected: {fileInfo.name} ({(fileInfo.size / 1024).toFixed(1)} KB)
              </p>
            )}
            {errors.modelFile && (
              <p className="mt-1 text-sm text-red-600">{errors.modelFile.message}</p>
            )}
          </div>

          {/* Model Architecture Parameters */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="inputDim" className="block text-sm font-medium text-gray-700">
                Input Dimension
              </label>
              <input
                {...register('inputDim', { valueAsNumber: true })}
                type="number"
                min="1"
                max="1000"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
              />
              {errors.inputDim && (
                <p className="mt-1 text-sm text-red-600">{errors.inputDim.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="hiddenDim" className="block text-sm font-medium text-gray-700">
                Hidden Dimension
              </label>
              <input
                {...register('hiddenDim', { valueAsNumber: true })}
                type="number"
                min="1"
                max="1000"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
              />
              {errors.hiddenDim && (
                <p className="mt-1 text-sm text-red-600">{errors.hiddenDim.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="outputDim" className="block text-sm font-medium text-gray-700">
                Output Dimension
              </label>
              <input
                {...register('outputDim', { valueAsNumber: true })}
                type="number"
                min="1"
                max="1000"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
              />
              {errors.outputDim && (
                <p className="mt-1 text-sm text-red-600">{errors.outputDim.message}</p>
              )}
            </div>
          </div>

          {/* Upload Button */}
          <div className="flex justify-end">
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
                  Uploading Model...
                </>
              ) : (
                'Upload Custom Model'
              )}
            </button>
          </div>
        </form>

        {/* Upload Results */}
        {uploadResult && (
          <div className={`mt-6 p-4 border rounded-md ${
            uploadResult.success 
              ? 'bg-green-50 border-green-200' 
              : 'bg-red-50 border-red-200'
          }`}>
            <div className="flex">
              <div className="flex-shrink-0">
                {uploadResult.success ? (
                  <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                )}
              </div>
              <div className="ml-3">
                <p className={`text-sm font-medium ${
                  uploadResult.success ? 'text-green-800' : 'text-red-800'
                }`}>
                  {uploadResult.success ? '✅' : '❌'} {uploadResult.message}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


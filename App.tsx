import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Folder, Play, Save, Settings, Sparkles, UploadCloud, Info, Download, RefreshCw, AlertCircle, Mic, Cpu } from 'lucide-react';
import { clsx } from 'clsx';
import JSZip from 'jszip';
import { 
  CaptionStyle, 
  ImageFile, 
  ProcessingStatus, 
  FileSystemDirectoryHandle, 
  FileSystemFileHandle,
  AIProvider
} from './types';
import { 
  SUPPORTED_MIME_TYPES, 
  WRITABLE_MIME_TYPES, 
  PROVIDER_LABELS,
  PROVIDER_MODELS,
  DEFAULT_MODELS,
  STYLE_PROMPTS
} from './constants';
import { 
  fileToBase64, 
  getExifData, 
  embedCaptionInJpeg 
} from './services/imageService';
// Switch import to the new generic service
import { generateImageCaption } from './services/aiService';
import Button from './components/Button';
import ImageCard from './components/ImageCard';
import SettingsModal from './components/SettingsModal';

// Extend Window interface for showDirectoryPicker
// aistudio is already declared globally with type AIStudio
declare global {
  interface Window {
    showDirectoryPicker(): Promise<FileSystemDirectoryHandle>;
  }
}

const App: React.FC = () => {
  const [files, setFiles] = useState<ImageFile[]>([]);
  const [selectedStyle, setSelectedStyle] = useState<CaptionStyle>(CaptionStyle.SOCIAL_MEDIA);
  
  // New State for Provider and Model
  const [selectedProvider, setSelectedProvider] = useState<AIProvider>(AIProvider.GEMINI);
  const [selectedModel, setSelectedModel] = useState<string>(DEFAULT_MODELS[AIProvider.GEMINI]);
  
  // Settings State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [apiKeys, setApiKeys] = useState<Record<AIProvider, string>>({
    [AIProvider.GEMINI]: '',
    [AIProvider.OPENAI]: '',
    [AIProvider.ANTHROPIC]: ''
  });
  
  // Prompt State
  const [stylePrompts, setStylePrompts] = useState<Record<CaptionStyle, string>>(STYLE_PROMPTS);

  const [captionVoice, setCaptionVoice] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processingCount, setProcessingCount] = useState<number>(0);
  const [processedCount, setProcessedCount] = useState<number>(0);
  
  // API Key State (Gemini only)
  const [hasApiKey, setHasApiKey] = useState<boolean>(false);
  const [checkingKey, setCheckingKey] = useState<boolean>(true);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check for API key on mount (Gemini Check)
  useEffect(() => {
    const checkKey = async () => {
      try {
        if (window.aistudio) {
          const hasKey = await window.aistudio.hasSelectedApiKey();
          setHasApiKey(hasKey);
        } else {
          // If not in AI Studio environment, assume key is provided via env vars
          setHasApiKey(true);
        }
      } catch (e) {
        console.error("Error checking API key status", e);
        setHasApiKey(true);
      } finally {
        setCheckingKey(false);
      }
    };
    checkKey();
  }, []);

  // Load saved settings (keys and prompts)
  useEffect(() => {
    try {
      const savedKeys = localStorage.getItem('autoCaptionApiKeys');
      if (savedKeys) {
        setApiKeys(JSON.parse(savedKeys));
      }
      
      const savedPrompts = localStorage.getItem('autoCaptionPrompts');
      if (savedPrompts) {
        // Merge with default in case new styles were added
        setStylePrompts({ ...STYLE_PROMPTS, ...JSON.parse(savedPrompts) });
      }
    } catch (e) {
      console.error("Failed to load settings", e);
    }
  }, []);

  const handleSaveSettings = (newKeys: Record<AIProvider, string>, newPrompts: Record<CaptionStyle, string>) => {
    setApiKeys(newKeys);
    localStorage.setItem('autoCaptionApiKeys', JSON.stringify(newKeys));
    
    setStylePrompts(newPrompts);
    localStorage.setItem('autoCaptionPrompts', JSON.stringify(newPrompts));
  };

  const handleSelectKey = async () => {
    if (window.aistudio) {
      try {
        await window.aistudio.openSelectKey();
        const hasKey = await window.aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      } catch (e) {
        console.error("Failed to select key", e);
      }
    }
  };

  const handleProviderChange = (newProvider: AIProvider) => {
    setSelectedProvider(newProvider);
    // Reset model to default for that provider
    setSelectedModel(DEFAULT_MODELS[newProvider]);
  };

  // Helper to create a mock handle for fallback mode
  const createMockHandle = (file: File): FileSystemFileHandle => ({
    kind: 'file',
    name: file.name,
    isSameEntry: async () => false,
    getFile: async () => file,
    createWritable: async () => { throw new Error("Saving to disk is not supported in this browser."); }
  });

  // 1. Handle Folder Selection
  const handleOpenFolder = async () => {
    if (window.showDirectoryPicker) {
      try {
        const dirHandle = await window.showDirectoryPicker();
        const newFiles: ImageFile[] = [];

        for await (const entry of dirHandle.values()) {
          if (entry.kind === 'file') {
            const fileHandle = entry as FileSystemFileHandle;
            const file = (await fileHandle.getFile()) as unknown as File;
            
            if (SUPPORTED_MIME_TYPES.includes(file.type)) {
              await addFileToState(file, fileHandle, newFiles);
            }
          }
        }
        setFiles(newFiles);
        setProcessedCount(0);
        return;
      } catch (error: any) {
        if (error.name === 'AbortError') return;
        console.error("Error accessing folder with FS API:", error);
      }
    }

    fileInputRef.current?.click();
  };

  const handleFallbackFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      const newFiles: ImageFile[] = [];
      const fileList = Array.from(event.target.files);

      for (const file of fileList) {
        if (SUPPORTED_MIME_TYPES.includes(file.type)) {
          await addFileToState(file, createMockHandle(file), newFiles);
        }
      }
      setFiles(newFiles);
      setProcessedCount(0);
      event.target.value = '';
    }
  };

  const addFileToState = async (file: File, handle: FileSystemFileHandle, list: ImageFile[]) => {
    const previewUrl = URL.createObjectURL(file);
    const base64 = await fileToBase64(file);
    const { originalCaption, location, cameraModel, dateTaken } = file.type === 'image/jpeg' ? getExifData(base64) : { originalCaption: undefined, location: undefined, cameraModel: undefined, dateTaken: undefined };

    list.push({
      id: Math.random().toString(36).substring(7),
      file,
      handle,
      previewUrl,
      status: ProcessingStatus.IDLE,
      mimeType: file.type,
      originalCaption,
      locationData: location,
      cameraModel,
      dateTaken
    });
  };

  // 2. Process Single Image
  const processImage = async (imageFile: ImageFile, style: CaptionStyle, provider: AIProvider, model: string, voice: string): Promise<Blob | undefined> => {
    try {
      setFiles(prev => prev.map(f => f.id === imageFile.id ? { ...f, status: ProcessingStatus.PROCESSING, error: undefined } : f));

      const base64 = await fileToBase64(imageFile.file);

      // Generate Caption
      const caption = await generateImageCaption({
        base64Image: base64,
        mimeType: imageFile.mimeType,
        style: style,
        provider: provider,
        model: model,
        locationLabel: imageFile.locationData?.label,
        voice: voice,
        apiKeys: apiKeys, // Pass configured keys
        customPrompts: stylePrompts // Pass customized prompts
      });

      let saveError: string | undefined = undefined;
      let newBlob: Blob | undefined = undefined;

      if (WRITABLE_MIME_TYPES.includes(imageFile.mimeType)) {
        try {
          newBlob = await embedCaptionInJpeg(imageFile.file, caption);
          
          try {
            const writable = await imageFile.handle.createWritable();
            await writable.write(newBlob);
            await writable.truncate(newBlob.size);
            await writable.close();
          } catch (writeErr: any) {
              console.warn(`Failed to write metadata for ${imageFile.file.name}`, writeErr);
              saveError = "Auto-save unavailable. Please download manualy.";
          }
        } catch (embedErr: any) {
            console.error(`Failed to embed caption for ${imageFile.file.name}`, embedErr);
            if (embedErr instanceof Error && (embedErr.name === 'InvalidCharacterError' || embedErr.message.includes('Invalid character'))) {
                saveError = "Caption generated contains characters unsupported by EXIF.";
            } else {
                saveError = "Failed to embed metadata.";
            }
        }
      }

      setFiles(prev => prev.map(f => f.id === imageFile.id ? { 
        ...f, 
        status: ProcessingStatus.COMPLETED, 
        generatedCaption: caption,
        modifiedBlob: newBlob,
        error: saveError,
        provider,
        model
      } : f));
      
      return newBlob;

    } catch (error: any) {
      console.error(`Error processing ${imageFile.file.name}:`, error);
      setFiles(prev => prev.map(f => f.id === imageFile.id ? { 
        ...f, 
        status: ProcessingStatus.ERROR, 
        error: error.message || "Unknown error" 
      } : f));
      return undefined;
    } finally {
      setProcessedCount(prev => prev + 1);
    }
  };

  // 3. Process All Batch
  const handleStartProcessing = useCallback(async () => {
    if (files.length === 0) return;
    
    setIsProcessing(true);
    const pendingFiles = files.filter(f => f.status !== ProcessingStatus.COMPLETED);
    setProcessingCount(pendingFiles.length);
    setProcessedCount(0);

    const concurrency = 2;
    const queue = [...pendingFiles]; 
    
    const worker = async () => {
        while (queue.length > 0) {
            const file = queue.shift();
            if (file) {
                await processImage(file, selectedStyle, selectedProvider, selectedModel, captionVoice);
            }
        }
    };

    const workers = Array(Math.min(concurrency, queue.length)).fill(null).map(() => worker());
    await Promise.all(workers);

    setIsProcessing(false);
  }, [files, selectedStyle, selectedProvider, selectedModel, captionVoice, apiKeys, stylePrompts]);

  // 4. Download Zip
  const handleDownloadZip = async () => {
    const processedFiles = files.filter(f => f.modifiedBlob);
    
    if (processedFiles.length === 0) {
      alert("No captioned images to download.");
      return;
    }

    setIsProcessing(true);
    const zip = new JSZip();
    processedFiles.forEach(f => {
      if (f.modifiedBlob) {
        zip.file(f.file.name, f.modifiedBlob);
      }
    });

    try {
      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = "captioned_images.zip";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Failed to generate zip", e);
      alert("Failed to create zip file.");
    } finally {
        setIsProcessing(false);
    }
  };

  // 5. Retry Single Image
  const handleRetry = async (fileId: string) => {
    const file = files.find(f => f.id === fileId);
    if (!file) return;
    await processImage(file, selectedStyle, selectedProvider, selectedModel, captionVoice);
  };

  // 6. Retry All Errors
  const handleRetryAllErrors = useCallback(async () => {
    const errorFiles = files.filter(f => f.status === ProcessingStatus.ERROR);
    if (errorFiles.length === 0) return;
    
    setIsProcessing(true);
    setProcessingCount(errorFiles.length);
    setProcessedCount(0);

    const concurrency = 2;
    const queue = [...errorFiles]; 
    
    const worker = async () => {
        while (queue.length > 0) {
            const file = queue.shift();
            if (file) {
                await processImage(file, selectedStyle, selectedProvider, selectedModel, captionVoice);
            }
        }
    };

    const workers = Array(Math.min(concurrency, queue.length)).fill(null).map(() => worker());
    await Promise.all(workers);

    setIsProcessing(false);
  }, [files, selectedStyle, selectedProvider, selectedModel, captionVoice, apiKeys, stylePrompts]);

  // 7. Update Caption Manually
  const handleUpdateCaption = async (fileId: string, newCaption: string) => {
    const file = files.find(f => f.id === fileId);
    if (!file) return;

    let newBlob = file.modifiedBlob;
    let error: string | undefined = undefined;

    if (WRITABLE_MIME_TYPES.includes(file.mimeType)) {
      try {
        newBlob = await embedCaptionInJpeg(file.file, newCaption);
        
        try {
          const writable = await file.handle.createWritable();
          await writable.write(newBlob);
          await writable.truncate(newBlob.size);
          await writable.close();
        } catch (writeErr) {
           console.warn("Failed to write to disk", writeErr);
           error = "Saved to preview only. Could not update file on disk.";
        }
      } catch (embedErr) {
        console.error("Failed to embed", embedErr);
        error = "Failed to embed caption in image.";
      }
    }

    setFiles(prev => prev.map(f => f.id === fileId ? {
      ...f,
      generatedCaption: newCaption,
      modifiedBlob: newBlob,
      error
    } : f));
  };

  const progress = processingCount > 0 ? Math.round((processedCount / processingCount) * 100) : 0;
  const processedImagesCount = files.filter(f => f.modifiedBlob).length;
  const pendingImagesCount = files.filter(f => f.status !== ProcessingStatus.COMPLETED).length;
  const errorImagesCount = files.filter(f => f.status === ProcessingStatus.ERROR).length;

  if (checkingKey) {
    return (
      <div className="flex h-screen bg-slate-950 items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!hasApiKey) {
    return (
      <div className="flex h-screen bg-slate-950 flex-col items-center justify-center p-8 text-center">
        <div className="bg-slate-900 p-6 rounded-3xl shadow-2xl mb-8 border border-slate-800">
           <div className="bg-blue-500/10 p-4 rounded-2xl inline-block mb-4">
              <Sparkles className="w-12 h-12 text-blue-500" />
           </div>
           <h1 className="text-3xl font-bold text-white mb-2">Welcome to AutoCaption AI</h1>
           <p className="text-slate-400 max-w-md mx-auto mb-8">
             To start generating captions for your photos using Gemini, please select a valid Google Cloud Project with the API enabled.
           </p>
           
           <Button onClick={handleSelectKey} size="lg" className="px-10 py-4 text-lg">
             Select API Key
           </Button>
        </div>
        
        <p className="text-xs text-slate-600">
          Need help? <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="underline hover:text-slate-400">View billing documentation</a>
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden">
      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
        initialKeys={apiKeys}
        initialPrompts={stylePrompts}
      />
      
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFallbackFileSelect} 
        className="hidden" 
        {...{ webkitdirectory: "", directory: "", multiple: true } as any}
      />

      <aside className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col z-10 shadow-xl">
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center gap-3 text-blue-400 mb-2">
            <Sparkles className="w-6 h-6" />
            <h1 className="text-xl font-bold tracking-tight text-white">AutoCaption AI</h1>
          </div>
          <p className="text-xs text-slate-400">
            Select a local folder, choose a style, and let AI embed captions into your photos.
          </p>
        </div>

        <div className="p-6 flex-grow space-y-8 overflow-y-auto">
          {/* Step 1: Source */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">1. Source</label>
                {files.length > 0 && <span className="text-xs bg-slate-800 px-2 py-0.5 rounded text-slate-300">{files.length} images</span>}
            </div>
            <Button 
              onClick={handleOpenFolder} 
              className="w-full justify-start bg-slate-800 hover:bg-slate-700 border border-slate-700" 
              leftIcon={<Folder size={18} />}
              disabled={isProcessing}
            >
              Select Folder
            </Button>
            <p className="text-[10px] text-slate-500 flex items-start gap-1">
               <Info size={12} className="mt-0.5 flex-shrink-0"/>
               Changes are saved directly to original files (JPEG only) when supported.
            </p>
          </div>

          {/* Step 2: Settings */}
          <div className="space-y-4">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">2. Configuration</label>
            
            <div className="space-y-2">
              <label className="text-sm text-slate-300 font-medium">Caption Style</label>
              <div className="grid grid-cols-2 gap-2">
                {Object.values(CaptionStyle).map((style) => (
                  <button
                    key={style}
                    onClick={() => setSelectedStyle(style)}
                    disabled={isProcessing}
                    className={clsx(
                      "px-3 py-2 rounded-md text-xs font-medium text-left transition-all border",
                      selectedStyle === style 
                        ? "bg-blue-600/20 border-blue-500 text-blue-100" 
                        : "bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-750 hover:border-slate-600"
                    )}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="text-sm text-slate-300 font-medium flex items-center gap-1.5">
                   <Cpu size={14} className="text-blue-400"/> AI Model
                </label>
                
                <div className="space-y-2">
                  <select 
                     value={selectedProvider}
                     onChange={(e) => handleProviderChange(e.target.value as AIProvider)}
                     className="w-full bg-slate-800 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                     disabled={isProcessing}
                  >
                     {Object.values(AIProvider).map(p => (
                        <option key={p} value={p}>{PROVIDER_LABELS[p]}</option>
                     ))}
                  </select>
                  
                  <select 
                     value={selectedModel}
                     onChange={(e) => setSelectedModel(e.target.value)}
                     className="w-full bg-slate-800 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                     disabled={isProcessing}
                  >
                     {PROVIDER_MODELS[selectedProvider].map(model => (
                        <option key={model.id} value={model.id}>{model.name}</option>
                     ))}
                  </select>
                </div>
                {selectedProvider !== AIProvider.GEMINI && !apiKeys[selectedProvider] && (
                    <p className="text-[10px] text-amber-500/80 flex items-center gap-1">
                      <AlertCircle size={10} />
                      API Key required in settings.
                    </p>
                )}
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="text-sm text-slate-300 font-medium flex items-center justify-between">
                    <span className="flex items-center gap-1.5"><Mic size={14} className="text-blue-400"/> Voice / Tone</span>
                    <span className="text-[10px] bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded border border-slate-700">Optional</span>
                </label>
                <input
                    type="text"
                    value={captionVoice}
                    onChange={(e) => setCaptionVoice(e.target.value)}
                    placeholder="e.g. Witty, Formal, Pirate..."
                    className="w-full bg-slate-800 border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 placeholder-slate-600 focus:ring-1 focus:ring-blue-500 transition-all"
                    disabled={isProcessing}
                />
            </div>
            
            {/* Settings Button */}
             <div className="pt-4 border-t border-slate-800">
              <Button 
                onClick={() => setIsSettingsOpen(true)}
                variant="ghost"
                className="w-full justify-start text-xs text-slate-400 hover:text-white"
                leftIcon={<Settings size={14} />}
                disabled={isProcessing}
              >
                Settings & Prompts
              </Button>
            </div>

          </div>
        </div>

        {/* Action Area */}
        <div className="p-6 border-t border-slate-800 bg-slate-900">
           {isProcessing ? (
             <div className="space-y-2">
                <div className="flex justify-between text-sm text-slate-300">
                    <span>Processing...</span>
                    <span>{progress}%</span>
                </div>
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${progress}%` }}></div>
                </div>
                <p className="text-xs text-slate-500 text-center mt-2">{processedCount} / {processingCount} done</p>
             </div>
           ) : (
             <div className="space-y-3">
               {errorImagesCount > 0 && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-red-500/10 border border-red-500/20 mb-2">
                      <div className="flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 text-red-500" />
                          <span className="text-xs font-medium text-red-200">{errorImagesCount} Failed</span>
                      </div>
                      <Button 
                        onClick={handleRetryAllErrors} 
                        size="sm" 
                        variant="danger" 
                        className="py-1 px-3 text-xs h-8"
                        leftIcon={<RefreshCw size={12} />}
                      >
                        Retry All
                      </Button>
                  </div>
               )}

               <Button 
                  onClick={handleStartProcessing} 
                  className="w-full py-4 text-lg shadow-lg shadow-blue-900/20"
                  disabled={files.length === 0 || pendingImagesCount === 0}
                  leftIcon={<Play fill="currentColor" size={20}/>}
                >
                  {pendingImagesCount > 0 ? `Process (${pendingImagesCount})` : 'Processing Complete'}
                </Button>
                
                {processedImagesCount > 0 && (
                  <Button 
                    onClick={handleDownloadZip} 
                    className="w-full py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
                    variant="secondary"
                    leftIcon={<Download size={18}/>}
                  >
                    Download All ({processedImagesCount})
                  </Button>
                )}
             </div>
           )}
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden bg-slate-950 relative">
        <header className="h-16 border-b border-slate-800 flex items-center justify-between px-8 bg-slate-900/50 backdrop-blur-sm z-10">
           <h2 className="text-lg font-medium text-slate-200">Gallery Preview</h2>
           <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-slate-600"></span> Pending</span>
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-blue-500"></span> Processing</span>
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-500"></span> Completed</span>
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-500"></span> Error</span>
              </div>
           </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8">
            {files.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-600 space-y-4">
                    <div className="w-24 h-24 rounded-3xl bg-slate-900 border-2 border-dashed border-slate-800 flex items-center justify-center">
                        <UploadCloud size={48} className="text-slate-700"/>
                    </div>
                    <div className="text-center">
                        <h3 className="text-xl font-semibold text-slate-400">No images loaded</h3>
                        <p className="max-w-xs mx-auto mt-2 text-sm">Select a folder from the sidebar to load your images and begin processing.</p>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-20">
                    {files.map(file => (
                        <div key={file.id} className="h-[420px]">
                            <ImageCard 
                              imageFile={file} 
                              onRetry={() => handleRetry(file.id)}
                              onUpdateCaption={(caption) => handleUpdateCaption(file.id, caption)}
                            />
                        </div>
                    ))}
                </div>
            )}
        </div>
      </main>
    </div>
  );
};

export default App;
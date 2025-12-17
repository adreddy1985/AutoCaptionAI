import React, { useState } from 'react';
import { ImageFile, ProcessingStatus } from '../types';
import { clsx } from 'clsx';
import { CheckCircle, AlertCircle, Clock, MapPin, Image as ImageIcon, Download, RefreshCw, Edit2, Check, X, Camera, Calendar, Loader2 } from 'lucide-react';

interface ImageCardProps {
  imageFile: ImageFile;
  onRetry?: () => void;
  onUpdateCaption?: (newCaption: string) => void;
}

const ImageCard: React.FC<ImageCardProps> = ({ imageFile, onRetry, onUpdateCaption }) => {
  const [isImageLoaded, setIsImageLoaded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [tempCaption, setTempCaption] = useState('');
  
  const isCompleted = imageFile.status === ProcessingStatus.COMPLETED;
  const isError = imageFile.status === ProcessingStatus.ERROR;
  const isProcessing = imageFile.status === ProcessingStatus.PROCESSING;
  
  const handleDownload = () => {
    if (imageFile.modifiedBlob) {
      const url = URL.createObjectURL(imageFile.modifiedBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = imageFile.file.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  const handleStartEdit = () => {
    setTempCaption(imageFile.generatedCaption || '');
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (onUpdateCaption) {
        onUpdateCaption(tempCaption);
    }
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  return (
    <div className="bg-slate-800 rounded-xl overflow-hidden border border-slate-700 shadow-sm flex flex-col h-full group">
      <div className="relative aspect-square bg-slate-900 overflow-hidden">
        {/* Skeleton Loader */}
        {!isImageLoaded && (
          <div className="absolute inset-0 bg-slate-800 animate-pulse flex items-center justify-center z-0">
             <ImageIcon className="text-slate-700 w-12 h-12 opacity-50" />
          </div>
        )}

        <img 
          src={imageFile.previewUrl} 
          alt={imageFile.file.name} 
          onLoad={() => setIsImageLoaded(true)}
          className={clsx(
            "w-full h-full object-cover transition-all duration-500 group-hover:scale-105 relative z-10",
            isImageLoaded ? "opacity-100" : "opacity-0"
          )}
        />
        
        <div className="absolute top-2 right-2 z-20">
          {isCompleted && <div className="bg-green-500 text-white p-1 rounded-full shadow-lg"><CheckCircle size={16} /></div>}
          {isError && <div className="bg-red-500 text-white p-1 rounded-full shadow-lg"><AlertCircle size={16} /></div>}
          {isProcessing && <div className="bg-blue-500 text-white p-1 rounded-full animate-pulse shadow-lg"><Clock size={16} /></div>}
        </div>

        {imageFile.locationData && (
            <div className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-sm text-xs text-white px-2 py-1 rounded flex items-center gap-1 z-20">
                <MapPin size={12} className="text-blue-400"/>
                <span>GPS Found</span>
            </div>
        )}
      </div>

      <div className="p-4 flex flex-col flex-grow">
        <div className="flex items-start justify-between mb-2">
          <h3 className="text-sm font-medium text-slate-200 truncate pr-2" title={imageFile.file.name}>
            {imageFile.file.name}
          </h3>
          <div className="flex items-center gap-2 shrink-0">
             <span className="text-[10px] font-medium text-slate-500">
                {formatFileSize(imageFile.file.size)}
             </span>
             <span className="text-[10px] uppercase font-bold text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded">
                {imageFile.mimeType.split('/')[1]}
             </span>
          </div>
        </div>

        <div className="space-y-3 flex-grow flex flex-col">
          {imageFile.originalCaption && !isEditing && (
            <div className="text-xs text-slate-400">
              <span className="font-semibold block text-slate-500 mb-0.5 uppercase tracking-wider text-[10px]">Original</span>
              <p className="line-clamp-2 italic">"{imageFile.originalCaption}"</p>
            </div>
          )}

          <div className="flex-grow flex flex-col">
            <div className="flex items-center justify-between mb-1">
               <span className="font-semibold block text-blue-400 uppercase tracking-wider text-[10px]">
                 {isEditing ? 'Editing Caption' : 'AI Generated'}
               </span>
               {!isEditing && imageFile.generatedCaption && onUpdateCaption && !isProcessing && (
                  <button 
                    onClick={handleStartEdit} 
                    className="text-slate-500 hover:text-blue-400 transition-colors"
                    title="Edit Caption"
                  >
                    <Edit2 size={12} />
                  </button>
               )}
            </div>

            {isEditing ? (
              <div className="flex flex-col gap-2 flex-grow">
                 <textarea
                    value={tempCaption}
                    onChange={(e) => setTempCaption(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm text-slate-200 focus:outline-none focus:border-blue-500 resize-none flex-grow min-h-[80px]"
                 />
                 <div className="flex gap-2 justify-end">
                    <button onClick={handleCancelEdit} className="p-1.5 text-slate-400 hover:text-white bg-slate-700 hover:bg-slate-600 rounded">
                        <X size={14} />
                    </button>
                    <button onClick={handleSaveEdit} className="p-1.5 text-white bg-green-600 hover:bg-green-500 rounded">
                        <Check size={14} />
                    </button>
                 </div>
              </div>
            ) : (
                imageFile.generatedCaption ? (
                    <p className="leading-relaxed text-sm text-slate-200">{imageFile.generatedCaption}</p>
                ) : (
                    <div className="flex-grow flex items-center justify-center text-slate-600 text-xs italic min-h-[60px]">
                        {isProcessing ? (
                          <div className="flex flex-col items-center gap-3 w-full">
                            <div className="flex items-center gap-2 text-blue-400">
                              <Loader2 className="animate-spin w-4 h-4" />
                              <span className="font-medium">Generating caption...</span>
                            </div>
                            <div className="h-1 w-2/3 bg-slate-700 rounded-full overflow-hidden">
                                <div className="h-full bg-blue-500 animate-progress origin-left"></div>
                            </div>
                          </div>
                        ) : 'Waiting for caption...'}
                    </div>
                )
            )}
          </div>
          
          {imageFile.error && (
             <div className="flex flex-col gap-2 mt-2">
                 <div className="text-xs text-amber-400 bg-amber-400/10 p-2 rounded">
                    {imageFile.error}
                 </div>
                 {isError && onRetry && (
                     <button 
                        onClick={(e) => {
                            e.stopPropagation();
                            onRetry();
                        }}
                        className="w-full flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 text-slate-200 hover:text-white text-xs font-medium py-2 rounded transition-colors border border-slate-600"
                     >
                        <RefreshCw size={14} />
                        Retry
                     </button>
                 )}
             </div>
          )}

          {/* EXIF Data Section */}
          {(imageFile.cameraModel || imageFile.dateTaken) && !isEditing && (
            <div className="mt-auto pt-3 border-t border-slate-700/50 flex items-center justify-between text-[10px] text-slate-400 gap-2">
              {imageFile.cameraModel && (
                <div className="flex items-center gap-1.5 min-w-0 bg-slate-900/50 px-2 py-1 rounded-full" title={imageFile.cameraModel}>
                   <Camera size={12} className="text-slate-500 shrink-0" />
                   <span className="truncate">{imageFile.cameraModel}</span>
                </div>
              )}
              
              {imageFile.dateTaken && (
                <div className="flex items-center gap-1.5 shrink-0 ml-auto bg-slate-900/50 px-2 py-1 rounded-full" title={imageFile.dateTaken}>
                   <Calendar size={12} className="text-slate-500 shrink-0" />
                   <span className="whitespace-nowrap">{imageFile.dateTaken.split(' ')[0].replace(/:/g, '-')}</span>
                </div>
              )}
            </div>
          )}

          {imageFile.modifiedBlob && !isEditing && (
             <button 
                onClick={handleDownload}
                className="mt-2 w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium py-2 rounded transition-colors"
             >
                <Download size={14} />
                Download Image
             </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ImageCard;
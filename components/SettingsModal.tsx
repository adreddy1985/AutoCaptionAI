import React, { useState, useEffect } from 'react';
import { X, Save, Key, Shield, ExternalLink, MessageSquare, RotateCcw, Check, RefreshCw } from 'lucide-react';
import { clsx } from 'clsx';
import Button from './Button';
import { AIProvider, CaptionStyle } from '../types';
import { STYLE_PROMPTS } from '../constants';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (keys: Record<AIProvider, string>, prompts: Record<CaptionStyle, string>) => void;
  initialKeys: Record<AIProvider, string>;
  initialPrompts: Record<CaptionStyle, string>;
}

type Tab = 'api' | 'prompts';

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, onSave, initialKeys, initialPrompts }) => {
  const [activeTab, setActiveTab] = useState<Tab>('api');
  const [keys, setKeys] = useState<Record<AIProvider, string>>({
    [AIProvider.GEMINI]: '',
    [AIProvider.OPENAI]: '',
    [AIProvider.ANTHROPIC]: ''
  });
  const [prompts, setPrompts] = useState<Record<CaptionStyle, string>>(initialPrompts);

  useEffect(() => {
    if (isOpen) {
      setKeys(initialKeys);
      setPrompts(initialPrompts);
    }
  }, [isOpen, initialKeys, initialPrompts]);

  const handleKeyChange = (provider: AIProvider, value: string) => {
    setKeys(prev => ({ ...prev, [provider]: value }));
  };

  const handlePromptChange = (style: CaptionStyle, value: string) => {
    setPrompts(prev => ({ ...prev, [style]: value }));
  };

  const handleResetPrompt = (style: CaptionStyle) => {
    setPrompts(prev => ({ ...prev, [style]: STYLE_PROMPTS[style] }));
  };

  const handleResetAllPrompts = () => {
    if (window.confirm("Are you sure you want to reset all prompts to their default values?")) {
      setPrompts(STYLE_PROMPTS);
    }
  };

  const handleSave = () => {
    onSave(keys, prompts);
    onClose();
  };

  if (!isOpen) return null;

  const hasAnyPromptChanged = Object.values(CaptionStyle).some(style => prompts[style] !== STYLE_PROMPTS[style]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-800/50 flex-shrink-0">
          <div className="flex items-center gap-2 text-white font-medium">
            <Shield className="w-5 h-5 text-blue-500" />
            <h3>Settings</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="flex border-b border-slate-800 flex-shrink-0">
            <button 
                onClick={() => setActiveTab('api')}
                className={clsx(
                    "px-6 py-3 text-sm font-medium transition-colors border-b-2",
                    activeTab === 'api' 
                        ? "border-blue-500 text-white bg-slate-800/50" 
                        : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
                )}
            >
                API Keys
            </button>
            <button 
                onClick={() => setActiveTab('prompts')}
                className={clsx(
                    "px-6 py-3 text-sm font-medium transition-colors border-b-2",
                    activeTab === 'prompts' 
                        ? "border-blue-500 text-white bg-slate-800/50" 
                        : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
                )}
            >
                Prompts
            </button>
        </div>

        <div className="p-6 overflow-y-auto custom-scrollbar flex-grow">
          {activeTab === 'api' ? (
            <div className="space-y-6">
                <p className="text-sm text-slate-400">
                    Configure your API keys to use different AI models. Keys are stored locally in your browser.
                </p>

                <div className="space-y-4">
                    {/* OpenAI */}
                    <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        OpenAI API Key
                    </label>
                    <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Key size={14} className="text-slate-600" />
                        </div>
                        <input
                        type="password"
                        value={keys[AIProvider.OPENAI]}
                        onChange={(e) => handleKeyChange(AIProvider.OPENAI, e.target.value)}
                        placeholder="sk-..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg py-2.5 pl-9 pr-3 text-sm text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder:text-slate-700"
                        />
                    </div>
                    <div className="flex justify-end">
                        <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer" className="text-[10px] text-blue-400 hover:underline flex items-center gap-1">
                        Get Key <ExternalLink size={10} />
                        </a>
                    </div>
                    </div>

                    {/* Anthropic */}
                    <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        Anthropic API Key
                    </label>
                    <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Key size={14} className="text-slate-600" />
                        </div>
                        <input
                        type="password"
                        value={keys[AIProvider.ANTHROPIC]}
                        onChange={(e) => handleKeyChange(AIProvider.ANTHROPIC, e.target.value)}
                        placeholder="sk-ant-..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg py-2.5 pl-9 pr-3 text-sm text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder:text-slate-700"
                        />
                    </div>
                    <div className="flex justify-end">
                        <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer" className="text-[10px] text-blue-400 hover:underline flex items-center gap-1">
                        Get Key <ExternalLink size={10} />
                        </a>
                    </div>
                    </div>

                    {/* Gemini - Optional Override */}
                    <div className="space-y-2 opacity-50 hover:opacity-100 transition-opacity">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        Google Gemini API Key (Optional)
                    </label>
                    <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Key size={14} className="text-slate-600" />
                        </div>
                        <input
                        type="password"
                        value={keys[AIProvider.GEMINI]}
                        onChange={(e) => handleKeyChange(AIProvider.GEMINI, e.target.value)}
                        placeholder="Use default / system key"
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg py-2.5 pl-9 pr-3 text-sm text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder:text-slate-700"
                        />
                    </div>
                    <p className="text-[10px] text-slate-600">Leave blank to use the selected system key.</p>
                    </div>
                </div>
            </div>
          ) : (
            <div className="space-y-6">
                <div className="flex items-center justify-between sticky top-0 bg-slate-900/95 backdrop-blur py-2 z-10 border-b border-slate-800 mb-4">
                    <p className="text-sm text-slate-400">
                        Customize the base system prompts used for each caption style.
                    </p>
                    {hasAnyPromptChanged && (
                        <button 
                            onClick={handleResetAllPrompts}
                            className="text-xs flex items-center gap-1.5 text-red-400 hover:text-red-300 transition-colors px-2 py-1 rounded hover:bg-red-500/10"
                        >
                            <RefreshCw size={12} /> Reset All
                        </button>
                    )}
                </div>

                <div className="space-y-8">
                    {Object.values(CaptionStyle).map((style) => {
                        const isModified = prompts[style] !== STYLE_PROMPTS[style];
                        
                        return (
                            <div key={style} className="space-y-2 group">
                                <div className="flex items-center justify-between">
                                    <label className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                                        <MessageSquare size={14} className="text-blue-500" />
                                        {style}
                                        {isModified && <span className="text-[10px] bg-blue-500/10 text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/20">Customized</span>}
                                    </label>
                                    
                                    {isModified ? (
                                        <button 
                                            onClick={() => handleResetPrompt(style)}
                                            className="text-[10px] text-amber-500 hover:text-amber-400 flex items-center gap-1 transition-colors px-2 py-1 rounded hover:bg-amber-500/10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                                            title="Reset to default prompt"
                                        >
                                            <RotateCcw size={10} /> Reset
                                        </button>
                                    ) : (
                                        <span className="text-[10px] text-slate-600 flex items-center gap-1 px-2 py-1">
                                            <Check size={10} /> Default
                                        </span>
                                    )}
                                </div>
                                <textarea
                                    value={prompts[style]}
                                    onChange={(e) => handlePromptChange(style, e.target.value)}
                                    placeholder={STYLE_PROMPTS[style]}
                                    className={clsx(
                                        "w-full h-24 bg-slate-950 border rounded-lg p-3 text-xs text-slate-300 focus:outline-none focus:ring-1 transition-all resize-none leading-relaxed custom-scrollbar",
                                        isModified 
                                            ? "border-blue-500/30 focus:border-blue-500 focus:ring-blue-500" 
                                            : "border-slate-800 focus:border-blue-500 focus:ring-blue-500"
                                    )}
                                />
                            </div>
                        );
                    })}
                </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-900 border-t border-slate-800 flex justify-end gap-3 flex-shrink-0">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleSave} leftIcon={<Save size={16} />}>
            Save Settings
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
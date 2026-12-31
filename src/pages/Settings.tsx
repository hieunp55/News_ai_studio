import { useState } from 'react';
import { useStore, LLMProvider } from '../store/useStore';
import { Settings as SettingsIcon, Languages, Sparkles, FileText, ArrowLeft, Cpu, Plus, Trash2, Edit2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function Settings() {
  const navigate = useNavigate();
  const [isAddingProvider, setIsAddingProvider] = useState(false);
  const [newProvider, setNewProvider] = useState({ name: '', baseUrl: '', apiKey: '', model: '' });
  const [expandedProvider, setExpandedProvider] = useState<string | null>(null);
  const { 
    targetLanguage, 
    setTargetLanguage, 
    autoSummarize, 
    setAutoSummarize,
    showFeedText,
    setShowFeedText,
    llmProvider,
    llmConfigs,
    setLlmProvider,
    updateLlmConfig,
    customProviders,
    addCustomProvider,
    removeCustomProvider
  } = useStore();

  const currentConfig = llmConfigs[llmProvider] || { apiKey: '', model: '', baseUrl: '' };

  const languages = [
    { code: 'es', name: 'Spanish' },
    { code: 'fr', name: 'French' },
    { code: 'de', name: 'German' },
    { code: 'zh', name: 'Chinese' },
    { code: 'ja', name: 'Japanese' },
    { code: 'vi', name: 'Vietnamese' },
  ];

  const defaultProviders: { id: LLMProvider, name: string }[] = [
    { id: 'gemini', name: 'Google Gemini' },
    { id: 'openai', name: 'OpenAI (ChatGPT)' },
    { id: 'anthropic', name: 'Anthropic (Claude)' },
    { id: 'custom', name: 'Custom / LM Studio' },
  ];

  const allProviders = [...defaultProviders, ...customProviders];
  const isCustomSelected = customProviders.some(p => p.id === llmProvider);
  const isBaseCustomSelected = llmProvider === 'custom';
  const isAnyCustom = isCustomSelected || isBaseCustomSelected;

  return (
    <div className="max-w-3xl mx-auto pb-12">
      <div className="flex items-center gap-4 mb-8">
        <button 
          onClick={() => navigate(-1)}
          className="p-2 rounded-full hover:bg-gray-100 text-gray-500 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <SettingsIcon className="w-8 h-8 text-blue-600" />
            Settings
          </h1>
          <p className="text-gray-500 mt-1">Customize your reading experience.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm mb-8">
        <div className="p-6 border-b border-gray-200 bg-gray-50/50">
          <h2 className="text-lg font-bold text-gray-900">Reading Preferences</h2>
        </div>
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-blue-50 rounded-lg text-blue-600 shrink-0">
              <Languages className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-gray-900">Target Language</h3>
              <p className="text-sm text-gray-500 mb-4">Choose the language for AI translations and summaries.</p>
              
              <select 
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="w-full md:w-64 bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5"
              >
                {languages.map(lang => (
                  <option key={lang.code} value={lang.code}>{lang.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="p-6 border-b border-gray-200">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-indigo-50 rounded-lg text-indigo-600 shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="flex-1 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Auto AI Summary</h3>
                <p className="text-sm text-gray-500">Automatically generate AI summaries for articles in the feed.</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  className="sr-only peer" 
                  checked={autoSummarize}
                  onChange={(e) => setAutoSummarize(e.target.checked)}
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-gray-50 rounded-lg text-gray-600 shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div className="flex-1 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Show Feed Text</h3>
                <p className="text-sm text-gray-500">Display the original short description from the RSS feed.</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  className="sr-only peer" 
                  checked={showFeedText}
                  onChange={(e) => setShowFeedText(e.target.checked)}
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-gray-200 bg-gray-50/50 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Cpu className="w-6 h-6 text-purple-600" />
            <h2 className="text-lg font-bold text-gray-900">AI Providers</h2>
          </div>
          {!isAddingProvider && (
            <button 
              onClick={() => setIsAddingProvider(true)}
              className="flex items-center gap-2 text-sm font-medium text-purple-600 hover:text-purple-700 bg-purple-50 hover:bg-purple-100 px-3 py-1.5 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Provider
            </button>
          )}
        </div>
        
        <div className="p-6 space-y-4">
          {isAddingProvider && (
            <div className="p-5 bg-purple-50 rounded-xl border border-purple-100 space-y-4">
              <h3 className="font-semibold text-purple-900 mb-2">Add Custom Provider</h3>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Provider Name</label>
                <input 
                  type="text" 
                  value={newProvider.name}
                  onChange={(e) => setNewProvider({...newProvider, name: e.target.value})}
                  placeholder="e.g., Groq, Ollama"
                  className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-purple-500 focus:border-purple-500 block p-2.5"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Base URL</label>
                <input 
                  type="text" 
                  value={newProvider.baseUrl}
                  onChange={(e) => setNewProvider({...newProvider, baseUrl: e.target.value})}
                  placeholder="https://api.groq.com/openai/v1"
                  className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-purple-500 focus:border-purple-500 block p-2.5"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">API Key</label>
                <input 
                  type="password" 
                  value={newProvider.apiKey}
                  onChange={(e) => setNewProvider({...newProvider, apiKey: e.target.value})}
                  placeholder="Enter API Key (if required)"
                  className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-purple-500 focus:border-purple-500 block p-2.5"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Model Name</label>
                <input 
                  type="text" 
                  value={newProvider.model}
                  onChange={(e) => setNewProvider({...newProvider, model: e.target.value})}
                  placeholder="e.g., llama3-8b-8192"
                  className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-purple-500 focus:border-purple-500 block p-2.5"
                />
              </div>

              <div className="flex gap-3 pt-2 justify-end">
                <button 
                  onClick={() => {
                    setIsAddingProvider(false);
                    setNewProvider({ name: '', baseUrl: '', apiKey: '', model: '' });
                  }}
                  className="px-4 py-2 bg-white border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => {
                    if (newProvider.name.trim()) {
                      addCustomProvider(newProvider.name.trim(), { 
                        apiKey: newProvider.apiKey.trim(), 
                        model: newProvider.model.trim(), 
                        baseUrl: newProvider.baseUrl.trim() 
                      });
                      setNewProvider({ name: '', baseUrl: '', apiKey: '', model: '' });
                      setIsAddingProvider(false);
                    }
                  }}
                  className="px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors"
                >
                  Add Provider
                </button>
              </div>
            </div>
          )}

          <div className="grid gap-4">
            {allProviders.map(p => {
              const isActive = llmProvider === p.id;
              const isExpanded = expandedProvider === p.id;
              const isCustom = customProviders.some(cp => cp.id === p.id);
              const isBaseCustom = p.id === 'custom';
              const isAnyCustom = isCustom || isBaseCustom;
              const config = llmConfigs[p.id] || { apiKey: '', model: '', baseUrl: '' };

              return (
                <div key={p.id} className={`border rounded-xl transition-all ${isActive ? 'border-purple-500 ring-1 ring-purple-500 shadow-sm' : 'border-gray-200 hover:border-purple-300'}`}>
                  <div 
                    className="p-4 bg-white rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer"
                    onClick={() => setExpandedProvider(isExpanded ? null : p.id)}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-purple-500' : 'bg-gray-300'}`}></div>
                      <h3 className="font-semibold text-gray-900">{p.name}</h3>
                      {isActive && <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-xs rounded-full font-medium">Active</span>}
                    </div>
                    
                    <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                      {!isActive && (
                        <button 
                          onClick={() => setLlmProvider(p.id)} 
                          className="px-3 py-1.5 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-purple-50 hover:text-purple-600 rounded-lg transition-colors"
                        >
                          Set Active
                        </button>
                      )}
                      <button 
                        onClick={() => setExpandedProvider(isExpanded ? null : p.id)} 
                        className={`p-2 rounded-lg transition-colors ${isExpanded ? 'bg-purple-50 text-purple-600' : 'text-gray-400 hover:bg-gray-100 hover:text-gray-600'}`}
                        title="Edit Configuration"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      {isCustom && (
                        <button 
                          onClick={() => removeCustomProvider(p.id)} 
                          className="p-2 text-gray-400 hover:bg-red-50 hover:text-red-600 rounded-lg transition-colors"
                          title="Delete Provider"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="p-5 border-t border-gray-100 bg-gray-50/50 space-y-4 rounded-b-xl">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          API Key {p.id === 'gemini' && <span className="text-gray-400 font-normal">(Optional, uses default if empty)</span>}
                        </label>
                        <input 
                          type="password" 
                          value={config.apiKey}
                          onChange={(e) => updateLlmConfig(p.id, { apiKey: e.target.value })}
                          placeholder={isAnyCustom ? 'Not required for local models' : 'Enter your API key'}
                          className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-purple-500 focus:border-purple-500 block p-2.5"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          Model Name <span className="text-gray-400 font-normal">(Leave empty for default)</span>
                        </label>
                        <input 
                          type="text" 
                          value={config.model}
                          onChange={(e) => updateLlmConfig(p.id, { model: e.target.value })}
                          placeholder={
                            p.id === 'openai' ? 'e.g., gpt-4o-mini' : 
                            p.id === 'anthropic' ? 'e.g., claude-3-haiku-20240307' : 
                            p.id === 'gemini' ? 'e.g., gemini-2.5-flash' : 'e.g., local-model'
                          }
                          className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-purple-500 focus:border-purple-500 block p-2.5"
                        />
                      </div>

                      {isAnyCustom && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1.5">Base URL</label>
                          <input 
                            type="text" 
                            value={config.baseUrl}
                            onChange={(e) => updateLlmConfig(p.id, { baseUrl: e.target.value })}
                            placeholder="http://localhost:1234/v1"
                            className="w-full bg-white border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-purple-500 focus:border-purple-500 block p-2.5"
                          />
                          <p className="mt-1.5 text-xs text-gray-500">
                            The base URL for your OpenAI-compatible API (e.g., LM Studio, Ollama, Groq).
                          </p>
                        </div>
                      )}

                      <div className="pt-2 flex justify-end">
                        <button 
                          onClick={(e) => {
                            const btn = e.currentTarget;
                            const originalText = btn.innerText;
                            btn.innerText = 'Saved!';
                            btn.classList.add('bg-green-600', 'hover:bg-green-700');
                            btn.classList.remove('bg-purple-600', 'hover:bg-purple-700');
                            setTimeout(() => {
                              btn.innerText = originalText;
                              btn.classList.remove('bg-green-600', 'hover:bg-green-700');
                              btn.classList.add('bg-purple-600', 'hover:bg-purple-700');
                            }, 2000);
                          }}
                          className="px-5 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors shadow-sm"
                        >
                          Save Configuration
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

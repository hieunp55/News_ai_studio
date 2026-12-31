import { useState, FormEvent } from 'react';
import { useStore } from '../store/useStore';
import { Plus, Trash2, Rss, Edit2, Check, X } from 'lucide-react';

export function Sources() {
  const { sources, categories, addSource, updateSource, removeSource, addCategory, updateCategory, removeCategory } = useStore();
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newSourceName, setNewSourceName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(categories[0]?.id || '');
  
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);

  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);
  const [editingSourceName, setEditingSourceName] = useState('');
  const [editingSourceUrl, setEditingSourceUrl] = useState('');
  const [editingSourceCategoryId, setEditingSourceCategoryId] = useState('');

  const handleAddSource = async (e: FormEvent) => {
    e.preventDefault();
    if (!newSourceUrl || !newSourceName || !selectedCategory) return;
    
    await addSource({
      name: newSourceName,
      url: newSourceUrl,
      categoryId: selectedCategory
    });
    
    setNewSourceName('');
    setNewSourceUrl('');
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCategoryName) return;
    await addCategory(newCategoryName);
    setNewCategoryName('');
  };

  const startEditCategory = (id: string, name: string) => {
    setEditingCategoryId(id);
    setEditingCategoryName(name);
  };

  const handleUpdateCategory = async (id: string) => {
    if (editingCategoryName.trim()) {
      await updateCategory(id, editingCategoryName.trim());
    }
    setEditingCategoryId(null);
  };

  const handleRemoveCategory = async (id: string) => {
    await removeCategory(id);
    setCategoryToDelete(null);
  };

  const startEditSource = (source: any) => {
    setEditingSourceId(source.id);
    setEditingSourceName(source.name);
    setEditingSourceUrl(source.url);
    setEditingSourceCategoryId(source.categoryId);
  };

  const handleUpdateSource = async (id: string) => {
    if (editingSourceName.trim() && editingSourceUrl.trim() && editingSourceCategoryId) {
      await updateSource(id, {
        name: editingSourceName.trim(),
        url: editingSourceUrl.trim(),
        categoryId: editingSourceCategoryId
      });
    }
    setEditingSourceId(null);
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">Manage Sources & Categories</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Add Source Form */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Rss className="w-5 h-5 text-blue-600" />
            Add Source (Website or RSS)
          </h2>
          <form onSubmit={handleAddSource} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Source Name</label>
              <input
                type="text"
                required
                value={newSourceName}
                onChange={(e) => setNewSourceName(e.target.value)}
                className="w-full border border-gray-300 rounded-md p-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="e.g., TechCrunch"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Website or RSS URL</label>
              <input
                type="url"
                required
                value={newSourceUrl}
                onChange={(e) => setNewSourceUrl(e.target.value)}
                className="w-full border border-gray-300 rounded-md p-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="https://..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
              <select
                required
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full border border-gray-300 rounded-md p-2 focus:ring-blue-500 focus:border-blue-500"
              >
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 transition-colors flex justify-center items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Add Source
            </button>
          </form>
        </div>

        {/* Add Category Form */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm h-fit">
          <h2 className="text-xl font-semibold mb-4">Add Category</h2>
          <form onSubmit={handleAddCategory} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category Name</label>
              <input
                type="text"
                required
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className="w-full border border-gray-300 rounded-md p-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="e.g., Technology"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-gray-800 text-white py-2 rounded-md hover:bg-gray-900 transition-colors flex justify-center items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Add Category
            </button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-12">
        {/* List Sources */}
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Your Feeds</h2>
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            {sources.length === 0 ? (
              <div className="p-8 text-center text-gray-500">No sources added yet.</div>
            ) : (
              <ul className="divide-y divide-gray-200">
                {sources.map(source => {
                  const category = categories.find(c => c.id === source.categoryId);
                  return (
                    <li key={source.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between hover:bg-gray-50 transition-colors gap-4">
                      {editingSourceId === source.id ? (
                        <div className="flex-1 space-y-3 w-full">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-gray-500 mb-1">Name</label>
                              <input
                                type="text"
                                value={editingSourceName}
                                onChange={(e) => setEditingSourceName(e.target.value)}
                                className="w-full border border-gray-300 rounded-md p-1.5 focus:ring-blue-500 focus:border-blue-500 text-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-gray-500 mb-1">Category</label>
                              <select
                                value={editingSourceCategoryId}
                                onChange={(e) => setEditingSourceCategoryId(e.target.value)}
                                className="w-full border border-gray-300 rounded-md p-1.5 focus:ring-blue-500 focus:border-blue-500 text-sm"
                              >
                                {categories.map(c => (
                                  <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-500 mb-1">URL</label>
                            <input
                              type="url"
                              value={editingSourceUrl}
                              onChange={(e) => setEditingSourceUrl(e.target.value)}
                              className="w-full border border-gray-300 rounded-md p-1.5 focus:ring-blue-500 focus:border-blue-500 text-sm"
                            />
                          </div>
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              onClick={() => handleUpdateSource(source.id)}
                              className="px-3 py-1.5 bg-green-600 text-white text-xs font-medium rounded-md hover:bg-green-700 transition-colors flex items-center gap-1"
                            >
                              <Check className="w-3 h-3" /> Save
                            </button>
                            <button
                              onClick={() => setEditingSourceId(null)}
                              className="px-3 py-1.5 bg-gray-200 text-gray-700 text-xs font-medium rounded-md hover:bg-gray-300 transition-colors flex items-center gap-1"
                            >
                              <X className="w-3 h-3" /> Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium text-gray-900 truncate">{source.name}</h3>
                            <p className="text-sm text-gray-500 truncate" title={source.url}>{source.url}</p>
                            <span className="inline-block mt-1 text-xs font-medium bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                              {category?.name || 'Uncategorized'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              onClick={() => startEditSource(source)}
                              className="p-2 text-gray-500 hover:bg-gray-100 rounded-full transition-colors"
                              title="Edit Source"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => removeSource(source.id)}
                              className="p-2 text-red-500 hover:bg-red-50 rounded-full transition-colors"
                              title="Remove Source"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* List Categories */}
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Your Categories</h2>
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            {categories.length === 0 ? (
              <div className="p-8 text-center text-gray-500">No categories added yet.</div>
            ) : (
              <ul className="divide-y divide-gray-200">
                {categories.map(category => (
                  <li key={category.id} className="p-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                    {editingCategoryId === category.id ? (
                      <div className="flex items-center gap-2 flex-1 mr-4">
                        <input
                          type="text"
                          value={editingCategoryName}
                          onChange={(e) => setEditingCategoryName(e.target.value)}
                          className="w-full border border-gray-300 rounded-md p-1.5 focus:ring-blue-500 focus:border-blue-500 text-sm"
                          autoFocus
                        />
                        <button
                          onClick={() => handleUpdateCategory(category.id)}
                          className="p-1.5 text-green-600 hover:bg-green-50 rounded-md transition-colors"
                          title="Save"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditingCategoryId(null)}
                          className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-md transition-colors"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : categoryToDelete === category.id ? (
                      <div className="flex items-center justify-between w-full">
                        <span className="text-sm text-red-600 font-medium">Delete category & sources?</span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleRemoveCategory(category.id)}
                            className="px-3 py-1.5 bg-red-600 text-white text-xs font-medium rounded-md hover:bg-red-700 transition-colors"
                          >
                            Yes
                          </button>
                          <button
                            onClick={() => setCategoryToDelete(null)}
                            className="px-3 py-1.5 bg-gray-200 text-gray-700 text-xs font-medium rounded-md hover:bg-gray-300 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex-1">
                          <h3 className="font-medium text-gray-900">{category.name}</h3>
                          <p className="text-xs text-gray-500 mt-1">
                            {sources.filter(s => s.categoryId === category.id).length} sources
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => startEditCategory(category.id, category.name)}
                            className="p-2 text-gray-500 hover:bg-gray-100 rounded-full transition-colors"
                            title="Edit Category"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setCategoryToDelete(category.id)}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-full transition-colors"
                            title="Remove Category"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import { Heart, Search, Plus, Camera, Upload, X, Edit2, Trash2 } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { BottomNavigation } from './BottomNavigation';
import { useState, useRef } from 'react';

interface HomePageProps {
  onNavigate: (page: string) => void;
  clothingItems: ClothingItem[];
  updateClothingItem: (item: ClothingItem) => void;
  deleteClothingItem: (id: number) => void;
}

interface ClothingItem {
  id: number;
  name: string;
  category: string;
  subCategory?: string;
  image: string;
  colors?: string[];
  seasons?: string[];
  occasions?: string[];
  notes?: string;
}

export function HomePage({ onNavigate, clothingItems, updateClothingItem, deleteClothingItem }: HomePageProps) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState<number[]>([]);
  const [showScanOverlay, setShowScanOverlay] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ClothingItem | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [editedCategory, setEditedCategory] = useState('');
  const categoryRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});

  const categories = ['All', 'Tops', 'Bottoms', 'Dresses', 'Shoes', 'Accessories', 'Bags'];

  const handleCategoryClick = (category: string) => {
    setSelectedCategory(category);
    // Scroll the clicked category into view
    setTimeout(() => {
      categoryRefs.current[category]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center'
      });
    }, 100);
  };

  const filteredItems = clothingItems.filter((item) => {
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const toggleFavorite = (id: number) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((fav) => fav !== id) : [...prev, id]
    );
  };

  const handleItemClick = (item: ClothingItem) => {
    setSelectedItem(item);
    setEditedName(item.name);
    setEditedCategory(item.category);
    setIsEditing(false);
  };

  const handleClosePopup = () => {
    setSelectedItem(null);
    setIsEditing(false);
  };

  const handleSaveEdit = () => {
    if (selectedItem && editedName.trim()) {
      updateClothingItem({
        ...selectedItem,
        name: editedName.trim(),
        category: editedCategory
      });
      setSelectedItem({ ...selectedItem, name: editedName.trim(), category: editedCategory });
      setIsEditing(false);
    }
  };

  const handleDeleteItem = () => {
    if (selectedItem) {
      deleteClothingItem(selectedItem.id);
      setFavorites(prev => prev.filter(fav => fav !== selectedItem.id));
      handleClosePopup();
    }
  };

  return (
    <div className="h-screen bg-gradient-to-br from-[#fff5f8] to-white flex flex-col" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
      {/* Top Bar */}
      <div className="sticky top-0 z-40 bg-white border-gray-100 border-b shadow-sm flex-shrink-0">
        <div className="flex items-center justify-between px-4 py-4">
          <div className="w-10"></div>
          <h1 className="text-xl text-gray-900" style={{ fontWeight: 700 }}>
            My Closet
          </h1>
          <div className="w-10"></div>
        </div>

        {/* Search Bar */}
        <div className="px-4 pb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 flex-shrink-0 text-gray-400" />
            <input
              type="text"
              placeholder="Search for cute clothes…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-gray-50 border-gray-200 text-gray-900 border rounded-full focus:outline-none focus:ring-2 focus:ring-[#f8c0c8] focus:border-transparent transition-all"
              style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            />
          </div>
        </div>

        {/* Category Row */}
        <div className="pb-4 overflow-x-auto" style={{ 
          WebkitOverflowScrolling: 'touch',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none'
        }}>
          <div className="flex gap-2 px-4" style={{ width: 'max-content' }}>
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => handleCategoryClick(category)}
                className={`px-4 py-2 rounded-full transition-all whitespace-nowrap flex-shrink-0 ${
                  selectedCategory === category
                    ? 'bg-[#f8c0c8] text-white shadow-md'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
                style={{ fontWeight: selectedCategory === category ? 600 : 500 }}
                ref={el => categoryRefs.current[category] = el}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="px-4 pt-4 pb-24">
        {/* Results Count */}
        <div className="mb-4">
          <p className="text-sm text-gray-600">
            {filteredItems.length} item{filteredItems.length !== 1 ? 's' : ''} in your closet
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              onClick={() => handleItemClick(item)}
              className="group relative bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer"
            >
              {/* Image */}
              <div className="aspect-[3/4] relative overflow-hidden bg-gray-100">
                <ImageWithFallback
                  src={item.image}
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>

              {/* Info */}
              <div className="p-3">
                <h3 className="text-gray-900 text-sm mb-1" style={{ fontWeight: 600 }}>
                  {item.name}
                </h3>
                <p className="text-gray-500 text-xs">{item.category}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Empty State */}
        {filteredItems.length === 0 && (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">👗</div>
            <p className="text-gray-500 mb-2" style={{ fontWeight: 600 }}>
              No items found
            </p>
            <p className="text-gray-400 text-sm">Try adjusting your search or filters</p>
          </div>
        )}
      </div>

      {/* Floating Add Items Button */}
      <button
        onClick={() => setShowScanOverlay(true)}
        className="fixed bottom-24 right-6 flex items-center gap-2 bg-[#f8c0c8] text-white pl-5 pr-6 py-4 rounded-full shadow-xl hover:shadow-2xl hover:scale-105 transition-all z-30"
        style={{ fontWeight: 600 }}
      >
        <Plus className="w-5 h-5 flex-shrink-0" />
        <span>Add Items</span>
      </button>

      {/* Scan Overlay */}
      {showScanOverlay && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            {/* Overlay Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
              <h2 className="text-xl text-gray-900" style={{ fontWeight: 700 }}>
                Capture Item
              </h2>
              <button
                onClick={() => setShowScanOverlay(false)}
                className="p-2 rounded-full transition-colors hover:bg-gray-100"
              >
                <X className="w-6 h-6 flex-shrink-0 text-gray-700" />
              </button>
            </div>

            {/* Camera Preview Area */}
            <div className="p-6">
              <div className="aspect-square w-full bg-gradient-to-br from-pink-50 to-blue-50 rounded-2xl flex items-center justify-center overflow-hidden border-4 border-dashed border-[#f8c0c8]/30">
                <div className="text-center">
                  <Camera className="w-20 h-20 text-[#f8c0c8] mx-auto mb-4" />
                  <p className="text-gray-900 mb-2" style={{ fontWeight: 600 }}>
                    Add to Your Closet
                  </p>
                  <p className="text-gray-600 text-sm px-6">
                    Take a photo or upload from your gallery
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 mt-6">
                <button
                  onClick={() => {
                    setShowScanOverlay(false);
                    onNavigate('add-items');
                  }}
                  className="w-full flex items-center justify-center gap-3 bg-[#f8c0c8] hover:bg-[#f8c0c8]/90 text-white rounded-full py-4 shadow-lg transition-all"
                  style={{ fontWeight: 600 }}
                >
                  <Camera className="w-6 h-6" />
                  <span>Take Photo</span>
                </button>

                <button
                  onClick={() => {
                    setShowScanOverlay(false);
                    onNavigate('add-items');
                  }}
                  className="w-full flex items-center justify-center gap-3 bg-[#a8d8ea] hover:bg-[#a8d8ea]/90 text-white rounded-full py-4 shadow-lg transition-all"
                  style={{ fontWeight: 600 }}
                >
                  <Upload className="w-6 h-6" />
                  <span>Upload from Gallery</span>
                </button>
              </div>

              {/* Tips */}
              <div className="bg-gray-50 rounded-xl p-4 mt-6">
                <h3 className="text-gray-900 mb-2 text-sm" style={{ fontWeight: 600 }}>
                  💡 Tips for Best Results
                </h3>
                <ul className="space-y-1.5 text-xs text-gray-600">
                  <li className="flex items-start gap-2">
                    <span className="text-[#f8c0c8]">•</span>
                    <span>Use good lighting</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#f8c0c8]">•</span>
                    <span>Center the item in frame</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#f8c0c8]">•</span>
                    <span>Use a plain background</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Item Detail Popup */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            {/* Popup Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 sticky top-0 bg-white z-10">
              <h2 className="text-xl text-gray-900" style={{ fontWeight: 700 }}>
                Item Details
              </h2>
              <button
                onClick={handleClosePopup}
                className="p-2 rounded-full transition-colors hover:bg-gray-100"
              >
                <X className="w-6 h-6 flex-shrink-0 text-gray-700" />
              </button>
            </div>

            {/* Image */}
            <div className="p-6">
              <div className="aspect-[3/4] w-full bg-gray-100 rounded-2xl overflow-hidden">
                <ImageWithFallback
                  src={selectedItem.image}
                  alt={selectedItem.name}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Item Info / Edit Form */}
              <div className="mt-6 space-y-4">
                {isEditing ? (
                  <>
                    {/* Edit Mode */}
                    <div>
                      <label className="block text-gray-700 mb-2 text-sm" style={{ fontWeight: 600 }}>
                        Item Name
                      </label>
                      <input
                        type="text"
                        value={editedName}
                        onChange={(e) => setEditedName(e.target.value)}
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 text-gray-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#f8c0c8] focus:border-transparent transition-all"
                        style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                        placeholder="Enter item name"
                      />
                    </div>

                    <div>
                      <label className="block text-gray-700 mb-2 text-sm" style={{ fontWeight: 600 }}>
                        Category
                      </label>
                      <select
                        value={editedCategory}
                        onChange={(e) => setEditedCategory(e.target.value)}
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 text-gray-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#f8c0c8] focus:border-transparent transition-all"
                        style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                      >
                        <option value="Tops">Tops</option>
                        <option value="Bottoms">Bottoms</option>
                        <option value="Dresses">Dresses</option>
                        <option value="Shoes">Shoes</option>
                        <option value="Accessories">Accessories</option>
                        <option value="Bags">Bags</option>
                      </select>
                    </div>
                  </>
                ) : (
                  <>
                    {/* View Mode */}
                    <div>
                      <label className="block text-gray-500 mb-1 text-xs">Item Name</label>
                      <p className="text-gray-900 text-lg" style={{ fontWeight: 600 }}>
                        {selectedItem.name}
                      </p>
                    </div>

                    <div>
                      <label className="block text-gray-500 mb-1 text-xs">Category</label>
                      <p className="text-gray-900" style={{ fontWeight: 500 }}>
                        {selectedItem.category}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 mt-8">
                {isEditing ? (
                  <>
                    <button
                      onClick={handleSaveEdit}
                      className="w-full flex items-center justify-center gap-3 bg-[#f8c0c8] hover:bg-[#f8c0c8]/90 text-white rounded-full py-4 shadow-lg transition-all"
                      style={{ fontWeight: 600 }}
                    >
                      <span>Save Changes</span>
                    </button>
                    <button
                      onClick={() => {
                        setIsEditing(false);
                        setEditedName(selectedItem.name);
                        setEditedCategory(selectedItem.category);
                      }}
                      className="w-full flex items-center justify-center gap-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full py-4 transition-all"
                      style={{ fontWeight: 600 }}
                    >
                      <span>Cancel</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => setIsEditing(true)}
                      className="w-full flex items-center justify-center gap-3 bg-[#a8d8ea] hover:bg-[#a8d8ea]/90 text-white rounded-full py-4 shadow-lg transition-all"
                      style={{ fontWeight: 600 }}
                    >
                      <Edit2 className="w-5 h-5" />
                      <span>Edit Item</span>
                    </button>
                    <button
                      onClick={handleDeleteItem}
                      className="w-full flex items-center justify-center gap-3 bg-red-50 hover:bg-red-100 text-red-600 rounded-full py-4 transition-all"
                      style={{ fontWeight: 600 }}
                    >
                      <Trash2 className="w-5 h-5" />
                      <span>Delete Item</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation */}
      <BottomNavigation currentPage="home" onNavigate={onNavigate} />

      {/* Hide scrollbar for category row */}
      <style>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}
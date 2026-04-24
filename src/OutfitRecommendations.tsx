import { useState } from 'react';
import { Heart, RefreshCw, SlidersHorizontal, Sun, CloudRain, Calendar as CalendarIcon, X, Sparkles, Check, Shirt, Palette, ChevronDown } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { BottomNavigation } from './BottomNavigation';

interface Outfit {
  id: number;
  name: string;
  description: string;
  image: string;
  category: string;
  items: {
    type: string;
    name: string;
    image: string;
  }[];
}

const outfits: Outfit[] = [
  {
    id: 1,
    name: 'Cool & Casual',
    description: 'Graphic Tee, Ripped Jeans',
    image: '',
    category: 'Casual',
    items: [
      { type: 'Top', name: 'White T-Shirt', image: '' },
      { type: 'Bottom', name: 'Classic Denim', image: '' },
      { type: 'Shoes', name: 'White Sneakers', image: '' },
    ],
  },
  {
    id: 2,
    name: 'Party Ready',
    description: 'Sequin Top, Mini Skirt',
    image: '',
    category: 'Party',
    items: [
      { type: 'Dress', name: 'Floral Dress', image: '' },
      { type: 'Bag', name: 'Pink Handbag', image: '' },
    ],
  },
  {
    id: 3,
    name: 'Office Chic',
    description: 'Blazer, White Shirt, Trousers',
    image: '',
    category: 'Formal',
    items: [
      { type: 'Outerwear', name: 'Blazer', image: '' },
      { type: 'Top', name: 'White T-Shirt', image: '' },
      { type: 'Bottom', name: 'Classic Denim', image: '' },
    ],
  },
  {
    id: 4,
    name: 'Street Style',
    description: 'Hoodie, Cargo Pants, Sneakers',
    image: '',
    category: 'Casual',
    items: [
      { type: 'Top', name: 'Cozy Sweater', image: '' },
      { type: 'Bottom', name: 'Classic Denim', image: '' },
      { type: 'Shoes', name: 'White Sneakers', image: '' },
    ],
  },
  {
    id: 5,
    name: 'Summer Vibes',
    description: 'Sundress, Sandals, Sunhat',
    image: '',
    category: 'Sunny',
    items: [
      { type: 'Dress', name: 'Floral Dress', image: '' },
      { type: 'Shoes', name: 'White Sneakers', image: '' },
    ],
  },
  {
    id: 6,
    name: 'Cozy Layers',
    description: 'Sweater, Jeans, Ankle Boots',
    image: '',
    category: 'Rainy',
    items: [
      { type: 'Top', name: 'Cozy Sweater', image: '' },
      { type: 'Bottom', name: 'Classic Denim', image: '' },
      { type: 'Outerwear', name: 'Leather Jacket', image: '' },
    ],
  },
  {
    id: 7,
    name: 'Date Night',
    description: 'Little Black Dress, Heels',
    image: '',
    category: 'Party',
    items: [
      { type: 'Bottom', name: 'Mini Skirt', image: '' },
      { type: 'Bag', name: 'Pink Handbag', image: '' },
    ],
  },
  {
    id: 8,
    name: 'Smart Casual',
    description: 'Button-up, Chinos, Loafers',
    image: '',
    category: 'Formal',
    items: [
      { type: 'Top', name: 'Casual Shirt', image: '' },
      { type: 'Bottom', name: 'Classic Denim', image: '' },
    ],
  },
];

interface ClothingItem {
  id: number;
  name: string;
  category: string;
  image: string;
}

const clothingItems: ClothingItem[] = [
  {
    id: 1,
    name: 'Floral Dress',
    category: 'Dresses',
    image: '',
  },
  {
    id: 2,
    name: 'Cozy Sweater',
    category: 'Tops',
    image: '',
  },
  {
    id: 3,
    name: 'Classic Denim',
    category: 'Bottoms',
    image: '',
  },
  {
    id: 4,
    name: 'White Sneakers',
    category: 'Shoes',
    image: '',
  },
  {
    id: 5,
    name: 'Leather Jacket',
    category: 'Tops',
    image: '',
  },
  {
    id: 6,
    name: 'Mini Skirt',
    category: 'Bottoms',
    image: '',
  },
  {
    id: 7,
    name: 'Pink Handbag',
    category: 'Bags',
    image: '',
  },
  {
    id: 8,
    name: 'White T-Shirt',
    category: 'Tops',
    image: '',
  },
  {
    id: 9,
    name: 'Blazer',
    category: 'Tops',
    image: '',
  },
  {
    id: 10,
    name: 'Casual Shirt',
    category: 'Tops',
    image: '',
  },
];

interface OutfitRecommendationsProps {
  onNavigate: (page: string, data?: any) => void;
}

interface DraggedItem extends ClothingItem {
  position: { x: number; y: number };
}

export function OutfitRecommendations({ onNavigate }: OutfitRecommendationsProps) {
  const [selectedFilters, setSelectedFilters] = useState<string[]>([]);
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [showFavoritesModal, setShowFavoritesModal] = useState(false);
  const [showFiltersModal, setShowFiltersModal] = useState(false);
  const [showRecommendationModal, setShowRecommendationModal] = useState(false);
  const [recommendationPreferences, setRecommendationPreferences] = useState({
    occasion: '',
    colors: [] as string[],
    preferences: '',
  });
  const [generatedOutfit, setGeneratedOutfit] = useState<Outfit | null>(null);
  const [showGeneratedOutfit, setShowGeneratedOutfit] = useState(false);
  const [showRegenerateConfirm, setShowRegenerateConfirm] = useState(false);

  const styleFilters = ['Casual', 'Party', 'Formal'];
  const weatherFilters = ['Sunny', 'Rainy'];
  const occasions = ['Brunch', 'Work', 'Date Night', 'Party', 'Casual Outing', 'Wedding'];

  const colorOptions = [
    { name: 'Pink', color: '#f8c0c8' },
    { name: 'Blue', color: '#a8d8ea' },
    { name: 'Black', color: '#1a1a1a' },
    { name: 'White', color: '#ffffff' },
    { name: 'Red', color: '#ef4444' },
    { name: 'Beige', color: '#d4c5b9' },
    { name: 'Green', color: '#86efac' },
    { name: 'Purple', color: '#c084fc' },
  ];

  const toggleFilter = (filter: string) => {
    setSelectedFilters((prev) =>
      prev.includes(filter) ? prev.filter((f) => f !== filter) : [...prev, filter]
    );
  };

  const toggleOccasion = (occasion: string) => {
    setSelectedOccasions((prev) =>
      prev.includes(occasion) ? prev.filter((o) => o !== occasion) : [...prev, occasion]
    );
  };

  const toggleColor = (colorName: string) => {
    setSelectedColors((prev) =>
      prev.includes(colorName) ? prev.filter((c) => c !== colorName) : [...prev, colorName]
    );
  };

  const clearAllFilters = () => {
    setSelectedFilters([]);
    setSelectedOccasions([]);
    setSelectedColors([]);
  };

  const removeFilter = (type: 'style' | 'occasion' | 'color', value: string) => {
    if (type === 'style') {
      setSelectedFilters((prev) => prev.filter((f) => f !== value));
    } else if (type === 'occasion') {
      setSelectedOccasions((prev) => prev.filter((o) => o !== value));
    } else if (type === 'color') {
      setSelectedColors((prev) => prev.filter((c) => c !== value));
    }
  };

  const toggleFavorite = (id: number) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((fav) => fav !== id) : [...prev, id]
    );
  };

  const generateOutfit = () => {
    // Filter outfits based on preferences
    let filteredOptions = [...outfits];
    
    if (recommendationPreferences.occasion) {
      filteredOptions = filteredOptions.filter(
        (outfit) => outfit.category.toLowerCase() === recommendationPreferences.occasion.toLowerCase()
      );
    }
    
    // If no matches or no preferences, use all outfits
    if (filteredOptions.length === 0) {
      filteredOptions = [...outfits];
    }
    
    // Pick a random outfit
    const randomOutfit = filteredOptions[Math.floor(Math.random() * filteredOptions.length)];
    setGeneratedOutfit(randomOutfit);
    setShowRecommendationModal(false);
    setShowGeneratedOutfit(true);
  };

  const regenerateOutfit = () => {
    // Scroll to top to show the refreshed outfit grid
    window.scrollTo({ top: 0, behavior: 'smooth' });
    
    // The filtered outfits will automatically update based on current filters
    // No need to show a popup - the grid itself refreshes with filtered results
  };

  // Filter outfits based on all selected filters
  const filteredOutfits = (() => {
    let filtered = [...outfits];
    
    // Apply preference filters
    if (selectedFilters.length > 0) {
      filtered = filtered.filter((outfit) => selectedFilters.includes(outfit.category));
    }
    
    // Apply occasion filters
    if (selectedOccasions.length > 0) {
      filtered = filtered.filter((outfit) => {
        const occasionMap: { [key: string]: string[] } = {
          'Brunch': ['Casual', 'Sunny'],
          'Work': ['Formal'],
          'Date Night': ['Party', 'Formal'],
          'Party': ['Party'],
          'Casual Outing': ['Casual', 'Sunny'],
          'Wedding': ['Formal', 'Party'],
        };
        
        return selectedOccasions.some((occasion) => 
          occasionMap[occasion]?.includes(outfit.category)
        );
      });
    }
    
    return filtered;
  })();

  const favoriteOutfits = outfits.filter((outfit) => favorites.includes(outfit.id));
  const favoriteCount = favorites.length;

  return (
    <div className="h-screen bg-gradient-to-br from-[#fff5f8] to-white flex flex-col" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
      {/* Top Bar */}
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100 shadow-sm flex-shrink-0">
        <div className="flex items-center justify-between px-4 py-4">
          <div className="w-10"></div>
          <h1 className="text-xl text-gray-900" style={{ fontWeight: 700 }}>
            Your Style Mix
          </h1>
          <button 
            onClick={() => setShowFavoritesModal(true)}
            className="p-2 rounded-lg transition-colors relative hover:bg-gray-50"
          >
            <Heart className={`w-6 h-6 flex-shrink-0 ${favoriteCount > 0 ? 'fill-[#f8c0c8] text-[#f8c0c8]' : 'text-gray-700'}`} />
            {favoriteCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#f8c0c8] text-white rounded-full flex items-center justify-center text-xs" style={{ fontWeight: 600 }}>
                {favoriteCount}
              </span>
            )}
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-4 pb-4">
          {/* Filters Button */}
          <button 
            onClick={() => setShowFiltersModal(true)}
            className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-gray-100 text-gray-700 hover:bg-gray-200 transition-all mb-3"
          >
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 flex-shrink-0" />
              <span style={{ fontWeight: 600 }}>Filters</span>
              {(selectedFilters.length + selectedOccasions.length + selectedColors.length) > 0 && (
                <span className="px-2 py-0.5 bg-[#f8c0c8] text-white rounded-full text-xs" style={{ fontWeight: 600 }}>
                  {selectedFilters.length + selectedOccasions.length + selectedColors.length}
                </span>
              )}
            </div>
            <ChevronDown className="w-5 h-5 flex-shrink-0" />
          </button>

          {/* Selected Filters Display */}
          {(selectedFilters.length > 0 || selectedOccasions.length > 0 || selectedColors.length > 0) && (
            <div className="space-y-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-gray-600" style={{ fontWeight: 600 }}>Active Filters:</span>
                <button
                  onClick={clearAllFilters}
                  className="text-xs text-[#f8c0c8] hover:text-[#f8c0c8]/80"
                  style={{ fontWeight: 600 }}
                >
                  Clear All
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {/* Occasion Filters */}
                {selectedOccasions.map((occasion) => (
                  <div
                    key={occasion}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#a8d8ea]/10 border border-[#a8d8ea]/30 text-[#a8d8ea] rounded-full text-xs"
                  >
                    <CalendarIcon className="w-3 h-3" />
                    <span style={{ fontWeight: 600 }}>{occasion}</span>
                    <button
                      onClick={() => removeFilter('occasion', occasion)}
                      className="hover:bg-[#a8d8ea]/20 rounded-full p-0.5 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}

                {/* Color Filters */}
                {selectedColors.map((colorName) => {
                  const colorOption = colorOptions.find((c) => c.name === colorName);
                  return (
                    <div
                      key={colorName}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 border border-gray-300 text-gray-700 rounded-full text-xs"
                    >
                      <div
                        className={`w-3 h-3 rounded-full ${colorName === 'White' ? 'border border-gray-300' : ''}`}
                        style={{ backgroundColor: colorOption?.color }}
                      />
                      <span style={{ fontWeight: 600 }}>{colorName}</span>
                      <button
                        onClick={() => removeFilter('color', colorName)}
                        className="hover:bg-gray-200 rounded-full p-0.5 transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
                
                {/* Preference Filters */}
                {selectedFilters.map((filter) => (
                  <div
                    key={filter}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#f8c0c8]/10 border border-[#f8c0c8]/30 text-[#f8c0c8] rounded-full text-xs"
                  >
                    <span style={{ fontWeight: 600 }}>{filter}</span>
                    <button
                      onClick={() => removeFilter('style', filter)}
                      className="hover:bg-[#f8c0c8]/20 rounded-full p-0.5 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Content - Outfit Grid */}
      <div className="px-4 pt-4 pb-24">
        {/* Results Count */}
        <div className="mb-4">
          <p className="text-sm text-gray-600">
            {filteredOutfits.length} outfit{filteredOutfits.length !== 1 ? 's' : ''} available
          </p>
        </div>

        {/* Info Banner for Mix & Match */}
        <div className="mb-6 bg-gradient-to-r from-[#f8c0c8]/10 via-[#a8d8ea]/10 to-[#f8c0c8]/10 border border-[#f8c0c8]/20 rounded-2xl p-4">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-10 h-10 bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea] rounded-full flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm text-gray-900 mb-1" style={{ fontWeight: 700 }}>
                Create Your Own Outfit
              </h3>
              <p className="text-xs text-gray-600 mb-3">
                Drag and drop items from your wardrobe to create custom outfits
              </p>
              <button
                onClick={() => onNavigate('wardrobe')}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#f8c0c8] text-[#f8c0c8] rounded-full hover:bg-[#f8c0c8] hover:text-white transition-all text-xs"
                style={{ fontWeight: 600 }}
              >
                <Sparkles className="w-4 h-4 flex-shrink-0" />
                <span>Start Mix & Match</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2-Column Grid */}
        <div className="grid grid-cols-2 gap-4">
          {filteredOutfits.map((outfit) => (
            <div
              key={outfit.id}
              onClick={() => onNavigate('outfit-details', outfit)}
              className="group relative bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer"
            >
              {/* Image */}
              <div className="aspect-[3/4] relative overflow-hidden bg-gray-100">
                <ImageWithFallback
                  src={outfit.image}
                  alt={outfit.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />

                {/* Action Buttons */}
                <div className="absolute top-2 right-2 flex flex-col gap-2 z-10">
                  {/* Favorite Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(outfit.id);
                    }}
                    className="p-2 bg-white/90 backdrop-blur-sm rounded-full shadow-md hover:scale-110 transition-transform"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        favorites.includes(outfit.id)
                          ? 'fill-[#f8c0c8] text-[#f8c0c8]'
                          : 'text-gray-600'
                      }`}
                    />
                  </button>

                  {/* Calendar Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate('calendar');
                    }}
                    className="p-2 bg-white/90 backdrop-blur-sm rounded-full shadow-md hover:scale-110 transition-transform"
                  >
                    <CalendarIcon className="w-4 h-4 text-gray-600" />
                  </button>
                </div>

                {/* Gradient Overlay at Bottom */}
                <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-black/60 to-transparent"></div>

                {/* Outfit Info on Image */}
                <div className="absolute bottom-0 left-0 right-0 p-3 text-white z-10">
                  <h3 className="text-sm mb-1" style={{ fontWeight: 700 }}>
                    {outfit.name}
                  </h3>
                  <p className="text-xs text-white/90">{outfit.description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Empty State */}
        {filteredOutfits.length === 0 && (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">✨</div>
            <p className="text-gray-500 mb-2" style={{ fontWeight: 600 }}>
              No outfits found
            </p>
            <p className="text-sm text-gray-400">Try a different filter</p>
          </div>
        )}
      </div>

      {/* Floating Action Buttons */}
      <div className="fixed bottom-24 right-6 flex flex-col gap-3 z-30">
        <button 
          onClick={() => setShowRegenerateConfirm(true)}
          className="flex items-center gap-2 bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] text-white pl-5 pr-6 py-4 rounded-full shadow-xl hover:shadow-2xl hover:scale-105 transition-all"
        >
          <RefreshCw className="w-5 h-5 flex-shrink-0" />
          <span style={{ fontWeight: 600 }}>New Looks</span>
        </button>
      </div>

      {/* Recommendation Preferences Modal */}
      {showRecommendationModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] px-6 py-5 flex items-center justify-between">
              <div>
                <h2 className="text-2xl text-white" style={{ fontWeight: 700 }}>
                  Get a Recommendation
                </h2>
                <p className="text-sm text-white/90 mt-1">
                  Tell us your preferences
                </p>
              </div>
              <button
                onClick={() => {
                  setShowRecommendationModal(false);
                  setRecommendationPreferences({
                    occasion: '',
                    colors: [],
                    preferences: '',
                  });
                }}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="w-6 h-6 flex-shrink-0 text-white" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6">
              {/* Occasion */}
              <div>
                <label className="block text-sm text-gray-700 mb-3" style={{ fontWeight: 600 }}>
                  Occasion
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {['Casual', 'Formal', 'Party', 'Date'].map((occasion) => (
                    <button
                      key={occasion}
                      onClick={() => toggleOccasion(occasion)}
                      className={`px-4 py-3 rounded-xl border-2 transition-all ${
                        recommendationPreferences.occasion === occasion
                          ? 'bg-[#f8c0c8] border-[#f8c0c8] text-white'
                          : 'bg-white border-gray-200 text-gray-700 hover:border-[#f8c0c8]'
                      }`}
                      style={{ fontWeight: recommendationPreferences.occasion === occasion ? 600 : 500 }}
                    >
                      {occasion}
                    </button>
                  ))}
                </div>
              </div>

              {/* Colors */}
              <div>
                <label className="block text-sm text-gray-700 mb-3" style={{ fontWeight: 600 }}>
                  <Palette className="w-4 h-4 inline mr-1" />
                  Colors (Select multiple)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {colorOptions.map((color) => (
                    <button
                      key={color.name}
                      onClick={() => toggleColor(color.name)}
                      className={`px-3 py-3 rounded-xl border-2 transition-all flex items-center justify-center gap-2 ${
                        recommendationPreferences.colors.includes(color.name)
                          ? 'border-[#f8c0c8] bg-[#f8c0c8]/10'
                          : 'bg-white border-gray-200 hover:border-[#f8c0c8]/50'
                      }`}
                      style={{ fontWeight: recommendationPreferences.colors.includes(color.name) ? 600 : 500 }}
                    >
                      <div 
                        className={`w-5 h-5 rounded-full ${color.name === 'White' ? 'border-2 border-gray-300' : ''}`}
                        style={{ backgroundColor: color.color }}
                      />
                      <span className="text-xs text-gray-700">{color.name}</span>
                      {recommendationPreferences.colors.includes(color.name) && (
                        <Check className="w-4 h-4 text-[#f8c0c8]" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* User Preferences */}
              <div>
                <label className="block text-sm text-gray-700 mb-3" style={{ fontWeight: 600 }}>
                  Your Preferences (Optional)
                </label>
                <textarea
                  value={recommendationPreferences.preferences}
                  onChange={(e) =>
                    setRecommendationPreferences((prev) => ({
                      ...prev,
                      preferences: e.target.value,
                    }))
                  }
                  placeholder="e.g., comfortable, elegant, want to stand out..."
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-[#f8c0c8] focus:outline-none transition-colors resize-none"
                />
              </div>

              {/* Generate Button */}
              <button
                onClick={generateOutfit}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] text-white py-4 rounded-full shadow-lg hover:shadow-xl hover:scale-105 transition-all"
                style={{ fontWeight: 600 }}
              >
                <Sparkles className="w-5 h-5" />
                <span>Generate Outfit</span>
              </button>
              <p className="text-xs text-gray-400 text-center">
                Leave fields empty for a surprise outfit ✨
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Generated Outfit Modal */}
      {showGeneratedOutfit && generatedOutfit && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] px-6 py-5 flex items-center justify-between">
              <div>
                <h2 className="text-2xl text-white" style={{ fontWeight: 700 }}>
                  Your Perfect Outfit
                </h2>
                <p className="text-sm text-white/90 mt-1">
                  Curated just for you ✨
                </p>
              </div>
              <button
                onClick={() => {
                  setShowGeneratedOutfit(false);
                  setGeneratedOutfit(null);
                }}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="w-6 h-6 flex-shrink-0 text-white" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {/* Outfit Image and Info */}
              <div className="mb-6">
                <div className="relative rounded-2xl overflow-hidden shadow-lg mb-4">
                  <div className="aspect-[4/5] relative bg-gray-100">
                    <ImageWithFallback
                      src={generatedOutfit.image}
                      alt={generatedOutfit.name}
                      className="w-full h-full object-cover"
                    />
                    {/* Gradient Overlay */}
                    <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-black/60 to-transparent"></div>
                    
                    {/* Outfit Name on Image */}
                    <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                      <h3 className="text-2xl mb-2" style={{ fontWeight: 700 }}>
                        {generatedOutfit.name}
                      </h3>
                      <p className="text-sm text-white/90">{generatedOutfit.description}</p>
                    </div>
                  </div>
                </div>

                {/* Category Badge */}
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#f8c0c8]/10 rounded-full">
                  <span className="text-sm text-[#f8c0c8]" style={{ fontWeight: 600 }}>
                    {generatedOutfit.category}
                  </span>
                </div>
              </div>

              {/* Outfit Items */}
              <div className="mb-6">
                <h4 className="text-lg text-gray-900 mb-4" style={{ fontWeight: 700 }}>
                  Items in this outfit
                </h4>
                <div className="grid grid-cols-3 gap-3">
                  {generatedOutfit.items.map((item, index) => (
                    <div key={index} className="bg-gray-50 rounded-xl overflow-hidden">
                      <div className="aspect-square relative bg-gray-100">
                        <ImageWithFallback
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-3">
                        <p className="text-xs text-gray-500 mb-1">{item.type}</p>
                        <p className="text-sm text-gray-900 truncate" style={{ fontWeight: 600 }}>
                          {item.name}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-3">
                {/* Regenerate Button */}
                <button
                  onClick={() => setShowRegenerateConfirm(true)}
                  className="flex items-center justify-center gap-2 px-6 py-4 rounded-full border-2 border-[#f8c0c8] text-[#f8c0c8] hover:bg-[#f8c0c8] hover:text-white transition-all"
                  style={{ fontWeight: 600 }}
                >
                  <RefreshCw className="w-5 h-5" />
                  <span>Regenerate</span>
                </button>

                {/* Save to Favorites */}
                <button
                  onClick={() => {
                    toggleFavorite(generatedOutfit.id);
                    setShowGeneratedOutfit(false);
                  }}
                  className="flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] text-white hover:shadow-xl hover:scale-105 transition-all"
                  style={{ fontWeight: 600 }}
                >
                  <Heart className={`w-5 h-5 ${favorites.includes(generatedOutfit.id) ? 'fill-white' : ''}`} />
                  <span>{favorites.includes(generatedOutfit.id) ? 'Saved' : 'Save'}</span>
                </button>
              </div>

              {/* View Details Link */}
              <button
                onClick={() => {
                  setShowGeneratedOutfit(false);
                  onNavigate('outfit-details', generatedOutfit);
                }}
                className="w-full mt-3 py-3 text-sm text-gray-600 hover:text-[#f8c0c8] transition-colors"
                style={{ fontWeight: 500 }}
              >
                View Full Details →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filters Modal */}
      {showFiltersModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full sm:max-w-lg max-h-[90vh] overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="sticky top-0 bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] px-6 py-5 flex items-center justify-between">
              <div>
                <h2 className="text-2xl text-white" style={{ fontWeight: 700 }}>
                  Filters
                </h2>
                <p className="text-sm text-white/90 mt-1">
                  Select all that apply
                </p>
              </div>
              <button
                onClick={() => setShowFiltersModal(false)}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="w-6 h-6 flex-shrink-0 text-white" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="overflow-y-auto p-6 space-y-6" style={{ maxHeight: 'calc(90vh - 160px)' }}>
              {/* Occasion Filters */}
              <div>
                <label className="block text-sm text-gray-900 mb-3" style={{ fontWeight: 700 }}>
                  <CalendarIcon className="w-4 h-4 inline mr-1" />
                  Occasion
                </label>
                <div className="space-y-2">
                  {occasions.map((occasion) => (
                    <button
                      key={occasion}
                      onClick={() => toggleOccasion(occasion)}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all ${
                        selectedOccasions.includes(occasion)
                          ? 'bg-[#a8d8ea]/10 border-[#a8d8ea]'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                        selectedOccasions.includes(occasion)
                          ? 'bg-[#a8d8ea] border-[#a8d8ea]'
                          : 'border-gray-300'
                      }`}>
                        {selectedOccasions.includes(occasion) && (
                          <Check className="w-3.5 h-3.5 text-white" />
                        )}
                      </div>
                      <span className="text-sm text-gray-900" style={{ fontWeight: 600 }}>
                        {occasion}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Color Filters */}
              <div>
                <label className="block text-sm text-gray-900 mb-3" style={{ fontWeight: 700 }}>
                  <Palette className="w-4 h-4 inline mr-1" />
                  Colors
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {colorOptions.map((color) => (
                    <button
                      key={color.name}
                      onClick={() => toggleColor(color.name)}
                      className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all ${
                        selectedColors.includes(color.name)
                          ? 'bg-gray-100 border-gray-400'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                        selectedColors.includes(color.name)
                          ? 'bg-gray-700 border-gray-700'
                          : 'border-gray-300'
                      }`}>
                        {selectedColors.includes(color.name) && (
                          <Check className="w-3.5 h-3.5 text-white" />
                        )}
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full ${color.name === 'White' ? 'border-2 border-gray-300' : ''}`}
                        style={{ backgroundColor: color.color }}
                      />
                      <span className="text-sm text-gray-900" style={{ fontWeight: 600 }}>
                        {color.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Preferences Filters */}
              <div>
                <label className="block text-sm text-gray-900 mb-3" style={{ fontWeight: 700 }}>
                  <SlidersHorizontal className="w-4 h-4 inline mr-1" />
                  Preferences
                </label>
                <div className="space-y-2">
                  {styleFilters.map((filter) => (
                    <button
                      key={filter}
                      onClick={() => toggleFilter(filter)}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all ${
                        selectedFilters.includes(filter)
                          ? 'bg-[#f8c0c8]/10 border-[#f8c0c8]'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                        selectedFilters.includes(filter)
                          ? 'bg-[#f8c0c8] border-[#f8c0c8]'
                          : 'border-gray-300'
                      }`}>
                        {selectedFilters.includes(filter) && (
                          <Check className="w-3.5 h-3.5 text-white" />
                        )}
                      </div>
                      <span className="text-sm text-gray-900" style={{ fontWeight: 600 }}>
                        {filter}
                      </span>
                    </button>
                  ))}
                  {weatherFilters.map((filter) => (
                    <button
                      key={filter}
                      onClick={() => toggleFilter(filter)}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all ${
                        selectedFilters.includes(filter)
                          ? 'bg-[#f8c0c8]/10 border-[#f8c0c8]'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                        selectedFilters.includes(filter)
                          ? 'bg-[#f8c0c8] border-[#f8c0c8]'
                          : 'border-gray-300'
                      }`}>
                        {selectedFilters.includes(filter) && (
                          <Check className="w-3.5 h-3.5 text-white" />
                        )}
                      </div>
                      <span className="text-sm text-gray-900 flex items-center gap-2" style={{ fontWeight: 600 }}>
                        {filter === 'Sunny' && <Sun className="w-4 h-4" />}
                        {filter === 'Rainy' && <CloudRain className="w-4 h-4" />}
                        {filter}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="sticky bottom-0 bg-white border-t border-gray-100 p-4 flex gap-3">
              <button
                onClick={clearAllFilters}
                className="flex-1 px-6 py-3 rounded-full border-2 border-gray-300 text-gray-700 hover:bg-gray-50 transition-all"
                style={{ fontWeight: 600 }}
              >
                Clear All
              </button>
              <button
                onClick={() => setShowFiltersModal(false)}
                className="flex-1 px-6 py-3 rounded-full bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] text-white hover:shadow-lg transition-all"
                style={{ fontWeight: 600 }}
              >
                Apply Filters
                {(selectedFilters.length + selectedOccasions.length + selectedColors.length) > 0 && (
                  <span className="ml-2">
                    ({selectedFilters.length + selectedOccasions.length + selectedColors.length})
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Favorites Modal */}
      {showFavoritesModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full sm:max-w-2xl max-h-[85vh] overflow-hidden shadow-2xl animate-in slide-in-from-bottom sm:slide-in-from-bottom-0">
            {/* Modal Header */}
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-5 flex items-center justify-between">
              <div>
                <h2 className="text-2xl text-gray-900" style={{ fontWeight: 700 }}>
                  Favorite Outfits
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  {favoriteCount} {favoriteCount === 1 ? 'outfit' : 'outfits'} saved
                </p>
              </div>
              <button
                onClick={() => setShowFavoritesModal(false)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="w-6 h-6 flex-shrink-0 text-gray-700" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="overflow-y-auto p-6" style={{ maxHeight: 'calc(85vh - 100px)' }}>
              {favoriteOutfits.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-6xl mb-4">💗</div>
                  <p className="text-gray-500 mb-2" style={{ fontWeight: 600 }}>
                    No favorites yet
                  </p>
                  <p className="text-sm text-gray-400">
                    Tap the heart on any outfit to save it here
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  {favoriteOutfits.map((outfit) => (
                    <div
                      key={outfit.id}
                      onClick={() => {
                        setShowFavoritesModal(false);
                        onNavigate('outfit-details', outfit);
                      }}
                      className="group relative bg-gray-50 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer"
                    >
                      {/* Image */}
                      <div className="aspect-[3/4] relative overflow-hidden bg-gray-100">
                        <ImageWithFallback
                          src={outfit.image}
                          alt={outfit.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />

                        {/* Remove from favorites button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(outfit.id);
                          }}
                          className="absolute top-2 right-2 p-2 bg-white/90 backdrop-blur-sm rounded-full shadow-md hover:scale-110 transition-transform z-10"
                        >
                          <Heart className="w-4 h-4 fill-[#f8c0c8] text-[#f8c0c8]" />
                        </button>

                        {/* Gradient Overlay at Bottom */}
                        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-black/60 to-transparent"></div>

                        {/* Outfit Info on Image */}
                        <div className="absolute bottom-0 left-0 right-0 p-3 text-white z-10">
                          <h3 className="text-sm mb-1" style={{ fontWeight: 700 }}>
                            {outfit.name}
                          </h3>
                          <p className="text-xs text-white/90">{outfit.description}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Regenerate Confirmation Modal */}
      {showRegenerateConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
            {/* Header */}
            <div className="bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] px-6 py-5">
              <h2 className="text-xl text-white text-center" style={{ fontWeight: 700 }}>
                Refresh Outfit Looks?
              </h2>
            </div>

            {/* Content */}
            <div className="p-6">
              {(selectedFilters.length > 0 || selectedOccasions.length > 0 || selectedColors.length > 0) ? (
                <>
                  <p className="text-sm text-gray-600 text-center mb-4" style={{ fontWeight: 500 }}>
                    Show outfits based on these filters:
                  </p>
                  <div className="bg-gray-50 rounded-2xl p-4 space-y-3 max-h-48 overflow-y-auto">
                    {/* Occasions */}
                    {selectedOccasions.length > 0 && (
                      <div>
                        <p className="text-xs text-gray-500 mb-2" style={{ fontWeight: 600 }}>
                          <CalendarIcon className="w-3 h-3 inline mr-1" />
                          Occasions
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {selectedOccasions.map((occasion) => (
                            <div
                              key={occasion}
                              className="px-3 py-1.5 bg-[#a8d8ea]/10 border border-[#a8d8ea]/30 text-[#a8d8ea] rounded-full text-xs"
                              style={{ fontWeight: 600 }}
                            >
                              {occasion}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Colors */}
                    {selectedColors.length > 0 && (
                      <div>
                        <p className="text-xs text-gray-500 mb-2" style={{ fontWeight: 600 }}>
                          <Palette className="w-3 h-3 inline mr-1" />
                          Colors
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {selectedColors.map((colorName) => {
                            const colorOption = colorOptions.find((c) => c.name === colorName);
                            return (
                              <div
                                key={colorName}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 border border-gray-300 text-gray-700 rounded-full text-xs"
                                style={{ fontWeight: 600 }}
                              >
                                <div
                                  className={`w-3 h-3 rounded-full ${colorName === 'White' ? 'border border-gray-300' : ''}`}
                                  style={{ backgroundColor: colorOption?.color }}
                                />
                                {colorName}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Preferences */}
                    {selectedFilters.length > 0 && (
                      <div>
                        <p className="text-xs text-gray-500 mb-2" style={{ fontWeight: 600 }}>
                          <SlidersHorizontal className="w-3 h-3 inline mr-1" />
                          Preferences
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {selectedFilters.map((filter) => (
                            <div
                              key={filter}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#f8c0c8]/10 border border-[#f8c0c8]/30 text-[#f8c0c8] rounded-full text-xs"
                              style={{ fontWeight: 600 }}
                            >
                              {filter === 'Sunny' && <Sun className="w-3 h-3" />}
                              {filter === 'Rainy' && <CloudRain className="w-3 h-3" />}
                              {filter}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-gray-600 text-center" style={{ fontWeight: 500 }}>
                  Generate a random outfit from your entire collection?
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="px-6 pb-6 flex gap-3">
              <button
                onClick={() => setShowRegenerateConfirm(false)}
                className="flex-1 px-6 py-3 rounded-full border-2 border-gray-300 text-gray-700 hover:bg-gray-50 transition-all"
                style={{ fontWeight: 600 }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  regenerateOutfit();
                  setShowRegenerateConfirm(false);
                }}
                className="flex-1 px-6 py-3 rounded-full bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] text-white hover:shadow-lg transition-all"
                style={{ fontWeight: 600 }}
              >
                Generate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation */}
      <BottomNavigation currentPage="outfits" onNavigate={onNavigate} />
    </div>
  );
}
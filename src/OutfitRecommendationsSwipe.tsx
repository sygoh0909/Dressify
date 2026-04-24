import { useState } from 'react';
import { Heart, X as XIcon, ChevronLeft, Sparkles, Sliders, Check, Calendar, Plus } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { BottomNavigation } from './BottomNavigation';

interface OutfitRecommendationsSwipeProps {
  onNavigate: (page: string, data?: any) => void;
}

interface Outfit {
  id: number;
  name: string;
  description: string;
  image: string;
  category: string;
}

const mockOutfits: Outfit[] = [
  {
    id: 1,
    name: 'Cool & Casual',
    description: 'Graphic Tee, Ripped Jeans',
    image: '',
    category: 'Casual',
  },
  {
    id: 2,
    name: 'Party Ready',
    description: 'Sequin Top, Mini Skirt',
    image: '',
    category: 'Party',
  },
  {
    id: 3,
    name: 'Office Chic',
    description: 'Blazer, White Shirt, Trousers',
    image: '',
    category: 'Formal',
  },
  {
    id: 4,
    name: 'Street Style',
    description: 'Hoodie, Cargo Pants, Sneakers',
    image: '',
    category: 'Casual',
  },
  {
    id: 5,
    name: 'Summer Vibes',
    description: 'Sundress, Sandals, Sunhat',
    image: '',
    category: 'Sunny',
  },
  {
    id: 6,
    name: 'Cozy Layers',
    description: 'Sweater, Jeans, Ankle Boots',
    image: '',
    category: 'Rainy',
  },
  {
    id: 7,
    name: 'Date Night',
    description: 'Little Black Dress, Heels',
    image: '',
    category: 'Party',
  },
  {
    id: 8,
    name: 'Smart Casual',
    description: 'Button-up, Chinos, Loafers',
    image: '',
    category: 'Formal',
  },
  {
    id: 9,
    name: 'Bohemian Dream',
    description: 'Flowy Dress, Sandals',
    image: '',
    category: 'Casual',
  },
  {
    id: 10,
    name: 'Athletic Chic',
    description: 'Sports Bra, Leggings, Sneakers',
    image: '',
    category: 'Workout',
  },
];

const occasions = ['Casual', 'Formal', 'Party', 'Date Night', 'Workout'];
const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'];
const colors = [
  { name: 'Pink', color: '#f8c0c8' },
  { name: 'Blue', color: '#a8d8ea' },
  { name: 'Black', color: '#1a1a1a' },
  { name: 'White', color: '#ffffff' },
  { name: 'Beige', color: '#d4c5b9' },
];

const stylePreferences = ['Minimalist', 'Boho', 'Classic', 'Edgy', 'Romantic', 'Sporty'];

type SwipeState = 'filter' | 'swiping' | 'finished';

export function OutfitRecommendationsSwipe({ onNavigate }: OutfitRecommendationsSwipeProps) {
  const [state, setState] = useState<'filter' | 'swiping' | 'finished'>('filter');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [likedOutfits, setLikedOutfits] = useState<Outfit[]>([]);
  const [swipeDirection, setSwipeDirection] = useState<'left' | 'right' | null>(null);
  const [showCalendarPicker, setShowCalendarPicker] = useState(false);
  const [selectedOutfitForCalendar, setSelectedOutfitForCalendar] = useState<Outfit | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>([]);
  const [selectedSeasons, setSelectedSeasons] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  const [generatedOutfits, setGeneratedOutfits] = useState<Outfit[]>([]);

  const toggleOccasion = (occasion: string) => {
    setSelectedOccasions(prev =>
      prev.includes(occasion) ? prev.filter(o => o !== occasion) : [...prev, occasion]
    );
  };

  const toggleSeason = (season: string) => {
    setSelectedSeasons(prev =>
      prev.includes(season) ? prev.filter(s => s !== season) : [...prev, season]
    );
  };

  const toggleColor = (colorName: string) => {
    setSelectedColors(prev =>
      prev.includes(colorName) ? prev.filter(c => c !== colorName) : [...prev, colorName]
    );
  };

  const toggleStyle = (style: string) => {
    setSelectedStyles(prev =>
      prev.includes(style) ? prev.filter(s => s !== style) : [...prev, style]
    );
  };

  const handleGenerate = () => {
    // Filter outfits based on selected filters or get random 3
    let filtered = [...mockOutfits];
    
    if (selectedOccasions.length > 0) {
      filtered = filtered.filter(outfit => 
        selectedOccasions.some(occ => outfit.category.toLowerCase().includes(occ.toLowerCase()))
      );
    }

    // Shuffle and always take exactly 3
    const shuffled = filtered.sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, 3);
    
    // If we don't have 3, fill with random ones from the full list
    if (selected.length < 3) {
      const remaining = mockOutfits.filter(o => !selected.includes(o));
      const shuffledRemaining = remaining.sort(() => Math.random() - 0.5);
      selected.push(...shuffledRemaining.slice(0, 3 - selected.length));
    }
    
    setGeneratedOutfits(selected);
    setCurrentIndex(0);
    setState('swiping');
  };

  const handleSwipe = (direction: 'left' | 'right') => {
    setSwipeDirection(direction);

    // If swiped right, add to liked outfits
    if (direction === 'right') {
      setLikedOutfits(prev => [...prev, generatedOutfits[currentIndex]]);
    }

    // Wait for animation, then move to next
    setTimeout(() => {
      if (currentIndex < generatedOutfits.length - 1) {
        setCurrentIndex(prev => prev + 1);
        setSwipeDirection(null);
      } else {
        setState('finished');
        setSwipeDirection(null);
      }
    }, 300);
  };

  const handleGenerateAgain = () => {
    setSelectedOccasions([]);
    setSelectedSeasons([]);
    setSelectedColors([]);
    setSelectedStyles([]);
    setGeneratedOutfits([]);
    setCurrentIndex(0);
    setSwipeDirection(null);
    setState('filter');
  };

  const handleSaveToCalendar = (outfit: Outfit) => {
    setSelectedOutfitForCalendar(outfit);
    setShowCalendarPicker(true);
  };

  const currentOutfit = generatedOutfits[currentIndex];

  return (
    <div className="h-screen bg-gradient-to-br from-[#fff5f8] to-white flex flex-col" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
      {/* Top Bar */}
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100 shadow-sm flex-shrink-0">
        <div className="flex items-center justify-between px-4 py-4">
          {state !== 'initial' ? (
            <button
              onClick={() => {
                if (state === 'filter') setState('initial');
                else if (state === 'swiping') setState('filter');
                else if (state === 'finished') setState('initial');
              }}
              className="p-2 hover:bg-gray-50 rounded-lg transition-colors"
            >
              <ChevronLeft className="w-6 h-6 text-gray-700" />
            </button>
          ) : (
            <div className="w-10"></div>
          )}
          <h1 className="text-xl text-gray-900" style={{ fontWeight: 700 }}>
            {state === 'initial' && 'Outfit Inspiration'}
            {state === 'filter' && 'Choose Filters'}
            {state === 'swiping' && 'Swipe to Choose'}
            {state === 'finished' && 'Great Picks!'}
          </h1>
          <div className="w-10"></div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 pb-24">
        {/* Initial State */}
        {state === 'initial' && (
          <div className="max-w-md w-full text-center space-y-8">
            <div className="w-32 h-32 mx-auto bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea] rounded-full flex items-center justify-center">
              <Sparkles className="w-16 h-16 text-white" />
            </div>
            <div className="space-y-4">
              <h2 className="text-2xl text-gray-900" style={{ fontWeight: 700 }}>
                Discover Your Next Look
              </h2>
              <p className="text-gray-600">
                Swipe through personalized outfit suggestions and find your perfect style!
              </p>
            </div>
            <button
              onClick={() => setState('filter')}
              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] text-white py-5 rounded-full shadow-lg hover:shadow-xl hover:scale-105 transition-all"
              style={{ fontWeight: 700 }}
            >
              <Sparkles className="w-6 h-6" />
              <span>Generate Now</span>
            </button>
          </div>
        )}

        {/* Filter State */}
        {state === 'filter' && (
          <div className="max-w-md w-full space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-xl text-gray-900" style={{ fontWeight: 700 }}>
                Personalize Your Suggestions
              </h2>
              <p className="text-sm text-gray-600">
                Select filters or skip to surprise yourself!
              </p>
            </div>

            {/* Occasion Filter */}
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-gray-700" style={{ fontWeight: 600 }}>
                <Sliders className="w-5 h-5" />
                Occasion
              </label>
              <div className="flex flex-wrap gap-2">
                {occasions.map(occasion => (
                  <button
                    key={occasion}
                    onClick={() => toggleOccasion(occasion)}
                    className={`px-4 py-2 rounded-full transition-all ${
                      selectedOccasions.includes(occasion)
                        ? 'bg-[#f8c0c8] text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                    style={{ fontWeight: selectedOccasions.includes(occasion) ? 600 : 500 }}
                  >
                    {occasion}
                  </button>
                ))}
              </div>
            </div>

            {/* Season Filter */}
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-gray-700" style={{ fontWeight: 600 }}>
                Season
              </label>
              <div className="flex flex-wrap gap-2">
                {seasons.map(season => (
                  <button
                    key={season}
                    onClick={() => toggleSeason(season)}
                    className={`px-4 py-2 rounded-full transition-all ${
                      selectedSeasons.includes(season)
                        ? 'bg-[#a8d8ea] text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                    style={{ fontWeight: selectedSeasons.includes(season) ? 600 : 500 }}
                  >
                    {season}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Filter */}
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-gray-700" style={{ fontWeight: 600 }}>
                Colors
              </label>
              <div className="flex flex-wrap gap-3">
                {colors.map(color => (
                  <button
                    key={color.name}
                    onClick={() => toggleColor(color.name)}
                    className="relative w-12 h-12 rounded-full border-2 transition-all hover:scale-110"
                    style={{
                      backgroundColor: color.color,
                      borderColor: selectedColors.includes(color.name) ? '#f8c0c8' : '#E5E7EB',
                      boxShadow: selectedColors.includes(color.name)
                        ? '0 0 0 3px rgba(248, 192, 200, 0.3)'
                        : 'none',
                    }}
                  >
                    {selectedColors.includes(color.name) && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Check className="w-6 h-6 text-white drop-shadow-md" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Style Filter */}
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-gray-700" style={{ fontWeight: 600 }}>
                Style
              </label>
              <div className="flex flex-wrap gap-2">
                {stylePreferences.map(style => (
                  <button
                    key={style}
                    onClick={() => toggleStyle(style)}
                    className={`px-4 py-2 rounded-full transition-all ${
                      selectedStyles.includes(style)
                        ? 'bg-[#f8c0c8] text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                    style={{ fontWeight: selectedStyles.includes(style) ? 600 : 500 }}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 space-y-3">
              <button
                onClick={handleGenerate}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] text-white py-5 rounded-full shadow-lg hover:shadow-xl hover:scale-105 transition-all"
                style={{ fontWeight: 700 }}
              >
                <Sparkles className="w-6 h-6" />
                <span>Generate {generatedOutfits.length > 0 ? 'Again' : '3 Suggestions'}</span>
              </button>
              {(selectedOccasions.length > 0 || selectedSeasons.length > 0 || selectedColors.length > 0 || selectedStyles.length > 0) && (
                <button
                  onClick={() => {
                    setSelectedOccasions([]);
                    setSelectedSeasons([]);
                    setSelectedColors([]);
                    setSelectedStyles([]);
                  }}
                  className="w-full py-4 text-gray-600 hover:text-gray-800 transition-colors"
                  style={{ fontWeight: 600 }}
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>
        )}

        {/* Swiping State */}
        {state === 'swiping' && currentOutfit && (
          <div className="max-w-md w-full space-y-6">
            {/* Progress indicator */}
            <div className="flex gap-2 justify-center">
              {generatedOutfits.map((_, index) => (
                <div
                  key={index}
                  className={`h-1.5 rounded-full transition-all ${
                    index === currentIndex
                      ? 'w-8 bg-[#f8c0c8]'
                      : index < currentIndex
                      ? 'w-1.5 bg-gray-300'
                      : 'w-1.5 bg-gray-200'
                  }`}
                />
              ))}
            </div>

            {/* Outfit Card */}
            <div
              className={`relative bg-white rounded-3xl overflow-hidden shadow-2xl transition-all duration-300 ${
                swipeDirection === 'left'
                  ? 'translate-x-[-100vw] rotate-[-20deg] opacity-0'
                  : swipeDirection === 'right'
                  ? 'translate-x-[100vw] rotate-[20deg] opacity-0'
                  : 'translate-x-0 rotate-0 opacity-100'
              }`}
            >
              <div className="aspect-[3/4] relative bg-gray-100">
                <ImageWithFallback
                  src={currentOutfit.image}
                  alt={currentOutfit.name}
                  className="w-full h-full object-cover"
                />
                {/* Gradient Overlay */}
                <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
                
                {/* Outfit Info */}
                <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                  <h3 className="text-2xl mb-2" style={{ fontWeight: 700 }}>
                    {currentOutfit.name}
                  </h3>
                  <p className="text-white/90">{currentOutfit.description}</p>
                </div>
              </div>
            </div>

            {/* Swipe Buttons */}
            <div className="flex items-center justify-center gap-8">
              <button
                onClick={() => handleSwipe('left')}
                className="w-20 h-20 bg-white rounded-full shadow-xl hover:shadow-2xl hover:scale-110 transition-all flex items-center justify-center"
              >
                <XIcon className="w-10 h-10 text-gray-400" />
              </button>
              <button
                onClick={() => handleSwipe('right')}
                className="w-20 h-20 bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] rounded-full shadow-xl hover:shadow-2xl hover:scale-110 transition-all flex items-center justify-center"
              >
                <Heart className="w-10 h-10 text-white fill-white" />
              </button>
            </div>

            {/* Save to Calendar Button */}
            <button
              onClick={() => handleSaveToCalendar(currentOutfit)}
              className="w-full flex items-center justify-center gap-2 bg-white text-[#f8c0c8] py-4 rounded-full shadow-md hover:shadow-lg transition-all border-2 border-[#f8c0c8]"
              style={{ fontWeight: 600 }}
            >
              <Calendar className="w-5 h-5" />
              <span>Save to Calendar</span>
            </button>

            <p className="text-center text-sm text-gray-500">
              {currentIndex + 1} of {generatedOutfits.length} • {generatedOutfits.length - currentIndex - 1} remaining
            </p>
          </div>
        )}

        {/* Finished State */}
        {state === 'finished' && (
          <div className="max-w-md w-full space-y-6">
            <div className="w-32 h-32 mx-auto bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea] rounded-full flex items-center justify-center">
              <Heart className="w-16 h-16 text-white fill-white" />
            </div>
            <div className="space-y-4 text-center">
              <h2 className="text-2xl text-gray-900" style={{ fontWeight: 700 }}>
                All Done!
              </h2>
              <p className="text-gray-600">
                You liked {likedOutfits.length} outfit{likedOutfits.length !== 1 ? 's' : ''}!
              </p>
            </div>
            
            {/* Display liked outfits as cards */}
            {likedOutfits.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-center text-gray-700" style={{ fontWeight: 600 }}>
                  Your Favorites
                </h3>
                <div className="space-y-3 max-h-[300px] overflow-y-auto">
                  {likedOutfits.map((outfit) => (
                    <div
                      key={outfit.id}
                      className="bg-white rounded-2xl shadow-md p-4 flex items-center gap-4 transition-all hover:shadow-lg"
                    >
                      <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea] flex-shrink-0 flex items-center justify-center">
                        <Heart className="w-8 h-8 text-white fill-white" />
                      </div>
                      <div className="flex-1">
                        <h4 className="text-gray-900" style={{ fontWeight: 600 }}>
                          {outfit.name}
                        </h4>
                        <p className="text-sm text-gray-500">{outfit.description}</p>
                      </div>
                      <button
                        onClick={() => handleSaveToCalendar(outfit)}
                        className="p-3 bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] rounded-full hover:scale-110 transition-all shadow-md"
                      >
                        <Calendar className="w-5 h-5 text-white" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <div className="space-y-3 pt-4">
              <button
                onClick={handleGenerateAgain}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] text-white py-5 rounded-full shadow-lg hover:shadow-xl hover:scale-105 transition-all"
                style={{ fontWeight: 700 }}
              >
                <Sparkles className="w-6 h-6" />
                <span>Generate Again</span>
              </button>
              <button
                onClick={() => onNavigate('home')}
                className="w-full py-4 text-gray-600 hover:text-gray-800 transition-colors"
                style={{ fontWeight: 600 }}
              >
                Back to Home
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Navigation */}
      <BottomNavigation currentPage="outfits" onNavigate={onNavigate} />

      {/* Calendar Picker Modal */}
      {showCalendarPicker && selectedOutfitForCalendar && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowCalendarPicker(false)}>
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] px-6 py-5 flex items-center justify-between">
              <h2 className="text-2xl text-white" style={{ fontWeight: 700, fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                Save to Calendar
              </h2>
              <button
                onClick={() => setShowCalendarPicker(false)}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <XIcon className="w-6 h-6 text-white" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6">
              {/* Outfit Preview */}
              <div className="bg-gradient-to-br from-[#f8c0c8]/10 to-[#a8d8ea]/10 rounded-2xl p-4 border-2 border-[#f8c0c8]/20">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea] flex items-center justify-center flex-shrink-0">
                    <Heart className="w-6 h-6 text-white fill-white" />
                  </div>
                  <div>
                    <h3 className="text-gray-900" style={{ fontWeight: 600 }}>
                      {selectedOutfitForCalendar.name}
                    </h3>
                    <p className="text-sm text-gray-500">{selectedOutfitForCalendar.description}</p>
                  </div>
                </div>
              </div>

              {/* Calendar */}
              <div className="space-y-3">
                <label className="text-gray-700" style={{ fontWeight: 600 }}>
                  Select Date
                </label>
                <input
                  type="date"
                  value={selectedDate.toISOString().split('T')[0]}
                  onChange={(e) => setSelectedDate(new Date(e.target.value))}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-[#f8c0c8] focus:outline-none transition-colors"
                  style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                  min={new Date().toISOString().split('T')[0]}
                />
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={() => setShowCalendarPicker(false)}
                  className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-full hover:bg-gray-200 transition-all"
                  style={{ fontWeight: 600 }}
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    alert(`Outfit "${selectedOutfitForCalendar.name}" saved to ${selectedDate.toLocaleDateString()}! 📅`);
                    setShowCalendarPicker(false);
                    setSelectedOutfitForCalendar(null);
                  }}
                  className="flex-1 py-3 bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] text-white rounded-full shadow-md hover:shadow-lg hover:scale-105 transition-all"
                  style={{ fontWeight: 700 }}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
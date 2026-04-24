import { ArrowLeft, Trash2, Heart, Camera, Plus, Check, Upload, Sparkles } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { useState, useRef, useEffect } from 'react';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Textarea } from './ui/textarea';

interface AddItemsPageProps {
  onNavigate: (page: string) => void;
  addClothingItem: (item: {
    name: string;
    category: string;
    subCategory?: string;
    image: string;
    colors?: string[];
    seasons?: string[];
    occasions?: string[];
    notes?: string;
  }) => void;
}

const categories = ['Tops', 'Bottoms', 'Dresses', 'Outerwear', 'Shoes', 'Accessories', 'Bags'];

const subCategories: Record<string, string[]> = {
  Tops: ['T-Shirt', 'Blouse', 'Sweater', 'Tank Top', 'Shirt', 'Hoodie', 'Cardigan'],
  Bottoms: ['Jeans', 'Trousers', 'Skirt', 'Shorts', 'Leggings', 'Joggers'],
  Dresses: ['Maxi', 'Mini', 'Midi', 'Cocktail', 'Evening', 'Casual'],
  Outerwear: ['Jacket', 'Coat', 'Blazer', 'Vest', 'Parka', 'Trench'],
  Shoes: ['Sneakers', 'Heels', 'Flats', 'Boots', 'Sandals', 'Loafers'],
  Accessories: ['Jewelry', 'Scarf', 'Hat', 'Belt', 'Sunglasses', 'Watch'],
  Bags: ['Handbag', 'Backpack', 'Tote', 'Clutch', 'Crossbody', 'Shoulder Bag'],
};

const colors = [
  { name: 'Black', value: '#000000' },
  { name: 'White', value: '#FFFFFF' },
  { name: 'Gray', value: '#9CA3AF' },
  { name: 'Beige', value: '#D4C5B9' },
  { name: 'Brown', value: '#92705A' },
  { name: 'Pink', value: '#f8c0c8' },
  { name: 'Red', value: '#EF4444' },
  { name: 'Orange', value: '#F97316' },
  { name: 'Yellow', value: '#FBBF24' },
  { name: 'Green', value: '#10B981' },
  { name: 'Blue', value: '#3B82F6' },
  { name: 'Navy', value: '#1E3A8A' },
  { name: 'Purple', value: '#A855F7' },
  { name: 'Lavender', value: '#C4B5FD' },
];

const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'];

const occasions = [
  'Work/Office',
  'Casual',
  'Date Night',
  'Party',
  'Formal',
  'Workout',
  'Beach/Pool',
  'Travel',
  'Weekend',
  'Brunch',
  'Evening Out',
  'Outdoor',
];

export function AddItemsPage({ onNavigate, addClothingItem }: AddItemsPageProps) {
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedSeasons, setSelectedSeasons] = useState<string[]>([]);
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [isDetecting, setIsDetecting] = useState(false);
  const [showDetectionBadge, setShowDetectionBadge] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-detect on component mount
  useEffect(() => {
    detectItemDetails();
  }, []);

  // Mock AI detection function - simulates detecting color and category from image
  const detectItemDetails = () => {
    setIsDetecting(true);
    setShowDetectionBadge(false);
    
    // Simulate AI processing time
    setTimeout(() => {
      // For demo purposes, let's use more realistic detections with occasions
      const detections = [
        { 
          category: 'Dresses', 
          color: '#f8c0c8', 
          subCat: 'Maxi',
          occasions: ['Date Night', 'Brunch', 'Weekend'],
          seasons: ['Spring', 'Summer']
        },
        { 
          category: 'Tops', 
          color: '#FFFFFF', 
          subCat: 'T-Shirt',
          occasions: ['Casual', 'Weekend', 'Travel'],
          seasons: ['Spring', 'Summer', 'Autumn']
        },
        { 
          category: 'Bottoms', 
          color: '#3B82F6', 
          subCat: 'Jeans',
          occasions: ['Casual', 'Weekend', 'Work/Office'],
          seasons: ['Spring', 'Autumn', 'Winter']
        },
        { 
          category: 'Shoes', 
          color: '#000000', 
          subCat: 'Sneakers',
          occasions: ['Casual', 'Workout', 'Travel'],
          seasons: ['Spring', 'Summer', 'Autumn']
        },
        { 
          category: 'Bags', 
          color: '#92705A', 
          subCat: 'Handbag',
          occasions: ['Work/Office', 'Casual', 'Weekend'],
          seasons: ['Spring', 'Autumn', 'Winter']
        },
        { 
          category: 'Dresses', 
          color: '#000000', 
          subCat: 'Cocktail',
          occasions: ['Party', 'Evening Out', 'Formal'],
          seasons: ['Autumn', 'Winter']
        },
        { 
          category: 'Tops', 
          color: '#A855F7', 
          subCat: 'Blouse',
          occasions: ['Work/Office', 'Date Night', 'Evening Out'],
          seasons: ['Spring', 'Summer', 'Autumn']
        },
      ];
      
      const detection = detections[Math.floor(Math.random() * detections.length)];
      
      // Don't auto-fill item name - let user name it themselves
      setCategory(detection.category);
      setSubCategory(detection.subCat);
      setSelectedColors([detection.color]);
      setSelectedOccasions(detection.occasions);
      setSelectedSeasons(detection.seasons);
      setIsDetecting(false);
      setShowDetectionBadge(true);
      
      // Hide badge after 3 seconds
      setTimeout(() => setShowDetectionBadge(false), 3000);
    }, 1500);
  };

  const toggleColor = (colorValue: string) => {
    setSelectedColors((prev) =>
      prev.includes(colorValue) ? prev.filter((c) => c !== colorValue) : [...prev, colorValue]
    );
  };

  const toggleSeason = (season: string) => {
    setSelectedSeasons((prev) =>
      prev.includes(season) ? prev.filter((s) => s !== season) : [...prev, season]
    );
  };

  const toggleOccasion = (occasion: string) => {
    setSelectedOccasions((prev) =>
      prev.includes(occasion) ? prev.filter((o) => o !== occasion) : [...prev, occasion]
    );
  };

  const handleSave = () => {
    // TODO: Save to backend/state
    console.log({
      itemName,
      category,
      subCategory,
      colors: selectedColors,
      seasons: selectedSeasons,
      occasions: selectedOccasions,
      notes,
    });
    addClothingItem({
      name: itemName,
      category,
      subCategory,
      image: imagePreview,
      colors: selectedColors,
      seasons: selectedSeasons,
      occasions: selectedOccasions,
      notes,
    });
    onNavigate('home');
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
        // Automatically trigger AI detection after image is loaded
        detectItemDetails();
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#fff5f8] to-white pb-28" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
      {/* Top Bar */}
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100 shadow-sm">
        <div className="flex items-center justify-between px-4 py-4">
          <button
            onClick={() => onNavigate('home')}
            className="p-2 hover:bg-gray-50 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-6 h-6 text-gray-700" />
          </button>
          <h1 className="text-xl text-gray-900" style={{ fontWeight: 700 }}>
            Add Items
          </h1>
          <div className="w-10"></div>
        </div>
      </div>

      {/* Image Preview Area */}
      <div className="relative">
        <div className="w-full aspect-[4/3] bg-gradient-to-br from-gray-100 to-gray-50 relative overflow-hidden">
          {imagePreview ? (
            <ImageWithFallback
              src={imagePreview}
              alt="Clothing preview"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center">
              <div className="bg-white/60 backdrop-blur-sm rounded-3xl p-8 flex flex-col items-center">
                <div className="w-32 h-32 bg-gradient-to-br from-[#f8c0c8]/20 to-[#a8d8ea]/20 rounded-2xl flex items-center justify-center mb-4">
                  <svg className="w-16 h-16 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <p className="text-gray-400 text-center" style={{ fontWeight: 500 }}>
                  Product Photo Placeholder
                </p>
                <p className="text-gray-300 text-sm text-center mt-1">
                  Click "Change Picture" to upload
                </p>
              </div>
            </div>
          )}
        </div>
        <input
          type="file"
          accept="image/*"
          ref={fileInputRef}
          className="hidden"
          onChange={handleImageUpload}
        />
        {/* Change Picture Button */}
        <button
          className="absolute bottom-4 right-4 bg-white/95 backdrop-blur-sm px-5 py-3 rounded-full shadow-xl hover:scale-105 transition-transform flex items-center gap-2"
          onClick={() => fileInputRef.current?.click()}
        >
          <Camera className="w-5 h-5 text-gray-700" />
          <span className="text-gray-700" style={{ fontWeight: 600 }}>Change Picture</span>
        </button>
        {/* Detection Status Indicators */}
        {isDetecting && (
          <div className="absolute top-4 left-4 bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] backdrop-blur-sm px-4 py-2 rounded-full shadow-xl flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-white animate-pulse" />
            <span className="text-white text-sm" style={{ fontWeight: 600 }}>Detecting...</span>
          </div>
        )}
        {!isDetecting && showDetectionBadge && (
          <div className="absolute top-4 left-4 bg-green-500/90 backdrop-blur-sm px-4 py-2 rounded-full shadow-xl flex items-center gap-2">
            <Check className="w-5 h-5 text-white" />
            <span className="text-white text-sm" style={{ fontWeight: 600 }}>Detected!</span>
          </div>
        )}
        {/* Re-detect Button - Only show after detection is complete */}
        {!isDetecting && (
          <button
            className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm p-3 rounded-full shadow-xl hover:scale-105 transition-transform"
            onClick={detectItemDetails}
            title="Re-detect item details"
          >
            <Sparkles className="w-5 h-5 text-[#f8c0c8]" />
          </button>
        )}
      </div>

      {/* Form Section */}
      <div className="px-6 py-6 space-y-6">
        {/* AI Detection Banner */}
        {showDetectionBadge && (
          <div className="bg-gradient-to-r from-[#f8c0c8]/10 to-[#a8d8ea]/10 border border-[#f8c0c8]/30 rounded-2xl p-4 flex items-start gap-3 animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea] rounded-full p-2 flex-shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1">
              <h3 className="text-gray-900 mb-1" style={{ fontWeight: 600 }}>
                AI Detection Complete!
              </h3>
              <p className="text-gray-600 text-sm">
                We've detected the item details. Feel free to edit any information below.
              </p>
            </div>
          </div>
        )}

        {/* Item Name */}
        <div className="space-y-2">
          <Label htmlFor="itemName" className="text-gray-700" style={{ fontWeight: 600 }}>
            Item Name
          </Label>
          <Input
            id="itemName"
            type="text"
            placeholder="e.g., Floral Summer Dress"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            className="border-gray-200 focus:ring-[#f8c0c8] focus:border-[#f8c0c8]"
          />
        </div>

        {/* Category */}
        <div className="space-y-2">
          <Label htmlFor="category" className="text-gray-700" style={{ fontWeight: 600 }}>
            Category
          </Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="border-gray-200 focus:ring-[#f8c0c8]">
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Sub-category */}
        {category && (
          <div className="space-y-2">
            <Label htmlFor="subCategory" className="text-gray-700" style={{ fontWeight: 600 }}>
              Sub-category
            </Label>
            <Select value={subCategory} onValueChange={setSubCategory}>
              <SelectTrigger className="border-gray-200 focus:ring-[#f8c0c8]">
                <SelectValue placeholder="Select sub-category" />
              </SelectTrigger>
              <SelectContent>
                {subCategories[category]?.map((sub) => (
                  <SelectItem key={sub} value={sub}>
                    {sub}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Color */}
        <div className="space-y-3">
          <Label className="text-gray-700" style={{ fontWeight: 600 }}>
            Color
          </Label>
          <div className="flex flex-wrap gap-3">
            {colors.map((color) => (
              <button
                key={color.value}
                onClick={() => toggleColor(color.value)}
                className="relative w-12 h-12 rounded-full border-2 transition-all hover:scale-110"
                style={{
                  backgroundColor: color.value,
                  borderColor: selectedColors.includes(color.value) ? '#f8c0c8' : '#E5E7EB',
                  boxShadow: selectedColors.includes(color.value)
                    ? '0 0 0 3px rgba(248, 192, 200, 0.3)'
                    : 'none',
                }}
              >
                {selectedColors.includes(color.value) && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Check className="w-6 h-6 text-white drop-shadow-md" />
                  </div>
                )}
              </button>
            ))}
            <button className="w-12 h-12 rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center hover:border-[#f8c0c8] hover:bg-pink-50 transition-all">
              <Plus className="w-5 h-5 text-gray-400" />
            </button>
          </div>
        </div>

        {/* Season */}
        <div className="space-y-3">
          <Label className="text-gray-700" style={{ fontWeight: 600 }}>
            Season
          </Label>
          <div className="flex flex-wrap gap-2">
            {seasons.map((season) => (
              <button
                key={season}
                onClick={() => toggleSeason(season)}
                className={`px-5 py-2.5 rounded-full transition-all ${
                  selectedSeasons.includes(season)
                    ? 'bg-[#f8c0c8] text-white shadow-md'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
                style={{ fontWeight: selectedSeasons.includes(season) ? 600 : 500 }}
              >
                {season}
              </button>
            ))}
          </div>
        </div>

        {/* Occasion */}
        <div className="space-y-3">
          <Label className="text-gray-700" style={{ fontWeight: 600 }}>
            Occasion
          </Label>
          <div className="flex flex-wrap gap-2">
            {occasions.map((occasion) => (
              <button
                key={occasion}
                onClick={() => toggleOccasion(occasion)}
                className={`px-4 py-2 rounded-full transition-all ${
                  selectedOccasions.includes(occasion)
                    ? 'bg-[#a8d8ea] text-white shadow-md'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
                style={{ fontWeight: selectedOccasions.includes(occasion) ? 600 : 500 }}
              >
                {occasion}
              </button>
            ))}
          </div>
        </div>

        {/* Notes & Tags */}
        <div className="space-y-2">
          <Label htmlFor="notes" className="text-gray-700" style={{ fontWeight: 600 }}>
            Notes & Tags
          </Label>
          <Textarea
            id="notes"
            placeholder="Add notes, tags, or styling tips... (e.g., #vintage #boho)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="border-gray-200 focus:ring-[#f8c0c8] focus:border-[#f8c0c8] min-h-24 resize-none"
          />
        </div>
      </div>

      {/* Fixed Bottom Button */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 shadow-lg z-40 px-6 py-4">
        <button
          onClick={handleSave}
          className="w-full flex items-center justify-center gap-2 bg-[#f8c0c8] text-white py-4 rounded-full shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all"
          style={{ fontWeight: 700 }}
        >
          <Heart className="w-5 h-5 fill-white" />
          <span>Save to Closet</span>
        </button>
      </div>
    </div>
  );
}
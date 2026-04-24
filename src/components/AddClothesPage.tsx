import { ArrowLeft, Trash2, Heart, Camera, Plus, Check } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { useState } from 'react';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Textarea } from './ui/textarea';

interface AddItemsPageProps {
  onNavigate: (page: string) => void;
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

export function AddItemsPage({ onNavigate }: AddItemsPageProps) {
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedSeasons, setSelectedSeasons] = useState<string[]>([]);
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [imagePreview, setImagePreview] = useState('https://images.unsplash.com/photo-1631541909061-71e349d1f203?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=800');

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
    onNavigate('wardrobe');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#fff5f8] to-white pb-28" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
      {/* Top Bar */}
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100 shadow-sm">
        <div className="flex items-center justify-between px-4 py-4">
          <button
            onClick={() => onNavigate('wardrobe')}
            className="p-2 hover:bg-gray-50 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-6 h-6 text-gray-700" />
          </button>
          <h1 className="text-xl text-gray-900" style={{ fontWeight: 700 }}>
            Add Items
          </h1>
          <button className="p-2 hover:bg-gray-50 rounded-lg transition-colors">
            <Trash2 className="w-6 h-6 text-gray-400 hover:text-red-500 transition-colors" />
          </button>
        </div>
      </div>

      {/* Image Preview Area */}
      <div className="relative">
        <div className="w-full aspect-[4/3] bg-gray-100 relative overflow-hidden">
          <ImageWithFallback
            src={imagePreview}
            alt="Clothing preview"
            className="w-full h-full object-cover"
          />
          {/* Camera Overlay Button */}
          <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
            <button className="bg-white/90 backdrop-blur-sm p-6 rounded-full shadow-xl hover:scale-105 transition-transform">
              <Camera className="w-8 h-8 text-gray-700" />
            </button>
          </div>
        </div>
      </div>

      {/* Form Section */}
      <div className="px-6 py-6 space-y-6">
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

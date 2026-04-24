import { ArrowLeft, Heart, Calendar as CalendarIcon, Moon, Sun } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { useState } from 'react';

interface OutfitDetailsPageProps {
  onNavigate: (page: string, data?: any) => void;
  outfit: {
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
  };
}

export function OutfitDetailsPage({ onNavigate, outfit }: OutfitDetailsPageProps) {
  const [isFavorite, setIsFavorite] = useState(false);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#fff5f8] to-white" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
      {/* Top Bar */}
      <div className="sticky top-0 z-40 bg-white border-gray-100 border-b shadow-sm">
        <div className="flex items-center justify-between px-4 py-4">
          <button 
            onClick={() => onNavigate('outfits')}
            className="p-2 hover:bg-gray-50 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-6 h-6 text-gray-700" />
          </button>
          <h1 className="text-xl text-gray-900" style={{ fontWeight: 700 }}>
            Outfit Details
          </h1>
          <div className="w-10"></div>
        </div>
      </div>

      {/* Main Content */}
      <div className="px-6 pt-6 pb-24">
        {/* Outfit Image */}
        <div className="relative mb-6">
          <div className="aspect-[3/4] relative overflow-hidden bg-gray-100 rounded-3xl shadow-lg">
            <ImageWithFallback
              src={outfit.image}
              alt={outfit.name}
              className="w-full h-full object-cover"
            />
          </div>
          
          {/* Action Buttons */}
          <div className="absolute top-4 right-4 flex flex-col gap-3 z-10">
            <button
              onClick={() => setIsFavorite(!isFavorite)}
              className="p-3 bg-white/90 backdrop-blur-sm rounded-full shadow-lg hover:scale-110 transition-transform"
            >
              <Heart
                className={`w-6 h-6 ${
                  isFavorite ? 'fill-[#f8c0c8] text-[#f8c0c8]' : 'text-gray-600'
                }`}
              />
            </button>

            <button
              onClick={() => onNavigate('calendar', { outfit })}
              className="p-3 bg-white/90 backdrop-blur-sm rounded-full shadow-lg hover:scale-110 transition-transform"
            >
              <CalendarIcon className="w-6 h-6 text-gray-600" />
            </button>
          </div>
        </div>

        {/* Outfit Info */}
        <div className="mb-6">
          <h2 className="text-gray-900 text-2xl mb-2" style={{ fontWeight: 700 }}>
            {outfit.name}
          </h2>
          <p className="text-gray-600 mb-1">{outfit.description}</p>
          <span className="inline-block px-3 py-1 bg-[#f8c0c8]/20 text-[#f8c0c8] rounded-full text-sm" style={{ fontWeight: 600 }}>
            {outfit.category}
          </span>
        </div>

        {/* Outfit Items */}
        <div>
          <h3 className="text-gray-900 mb-4" style={{ fontWeight: 700 }}>
            Items in This Outfit
          </h3>
          <div className="space-y-3">
            {outfit.items.map((item, index) => (
              <div
                key={index}
                className="flex items-center gap-4 bg-white rounded-2xl p-4 shadow-sm hover:shadow-md transition-all"
              >
                <div className="w-20 h-20 rounded-xl overflow-hidden flex-shrink-0 bg-gray-100">
                  <ImageWithFallback
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1">
                  <p className="text-gray-500 text-xs mb-1">{item.type}</p>
                  <h4 className="text-gray-900 text-sm" style={{ fontWeight: 600 }}>
                    {item.name}
                  </h4>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Styling Tips */}
        <div className="mt-6 bg-gradient-to-br from-[#f8c0c8]/10 to-[#a8d8ea]/10 rounded-2xl p-5">
          <h3 className="text-gray-900 mb-3 text-sm" style={{ fontWeight: 600 }}>
            💡 Styling Tips
          </h3>
          <ul className="space-y-2 text-sm text-gray-600">
            <li className="flex items-start gap-2">
              <span className="text-[#f8c0c8]">•</span>
              <span>Perfect for {outfit.category.toLowerCase()} occasions</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#f8c0c8]">•</span>
              <span>Mix and match items for versatility</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#f8c0c8]">•</span>
              <span>Accessorize to make it your own</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

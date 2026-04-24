import { Sparkles, Shirt, Plus, Save, X, Calendar } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { BottomNavigation } from './BottomNavigation';
import { useState } from 'react';

interface WardrobePageProps {
  onNavigate: (page: string) => void;
}

interface ClothingItem {
  id: number;
  name: string;
  category: string;
  image: string;
}

interface CanvasItem extends ClothingItem {
  canvasId: string;
  position: { x: number; y: number };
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

export function WardrobePage({ onNavigate }: WardrobePageProps) {
  const [selectedCategory, setSelectedCategory] = useState('Tops');
  const [canvasItems, setCanvasItems] = useState<CanvasItem[]>([]);
  const [draggedItem, setDraggedItem] = useState<ClothingItem | null>(null);
  const [draggingCanvasId, setDraggingCanvasId] = useState<string | null>(null);
  const [touchDragging, setTouchDragging] = useState<{ item: ClothingItem | null; canvasId: string | null }>({ item: null, canvasId: null });
  const [currentTouchPos, setCurrentTouchPos] = useState({ x: 0, y: 0 });
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showCalendarPicker, setShowCalendarPicker] = useState(false);
  const [outfitName, setOutfitName] = useState('');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  const handleAddItem = (item: ClothingItem) => {
    const randomX = Math.random() * 100 + 100;
    const randomY = Math.random() * 100 + 50;
    
    setCanvasItems((prev) => [
      ...prev,
      {
        ...item,
        canvasId: `${item.id}-${Date.now()}`,
        position: { x: randomX, y: randomY },
      },
    ]);
  };

  // Desktop drag handlers for adding items from wardrobe
  const handleDragStart = (item: ClothingItem) => {
    setDraggedItem(item);
  };

  const handleCanvasItemDragStart = (canvasId: string) => {
    setDraggingCanvasId(canvasId);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - 48;
    const y = e.clientY - rect.top - 60;

    if (draggedItem) {
      // Adding new item from wardrobe
      setCanvasItems((prev) => [
        ...prev,
        {
          ...draggedItem,
          canvasId: `${draggedItem.id}-${Date.now()}`,
          position: { x: Math.max(0, x), y: Math.max(0, y) },
        },
      ]);
      setDraggedItem(null);
    }
  };

  const handleCanvasItemDragEnd = (e: React.DragEvent<HTMLDivElement>, canvasId: string) => {
    const canvas = document.querySelector('[data-canvas="true"]') as HTMLDivElement;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left - 48;
      const y = e.clientY - rect.top - 60;

      setCanvasItems((prev) =>
        prev.map((item) =>
          item.canvasId === canvasId
            ? { ...item, position: { x: Math.max(0, x), y: Math.max(0, y) } }
            : item
        )
      );
    }
    setDraggingCanvasId(null);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  // Touch handlers for mobile
  const handleTouchStart = (e: React.TouchEvent, item: ClothingItem, canvasId?: string) => {
    const touch = e.touches[0];
    setTouchDragging({ item, canvasId: canvasId || null });
    setCurrentTouchPos({ x: touch.clientX, y: touch.clientY });
    e.preventDefault();
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchDragging.item) {
      const touch = e.touches[0];
      setCurrentTouchPos({ x: touch.clientX, y: touch.clientY });
      e.preventDefault();
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchDragging.item) {
      const touch = e.changedTouches[0];
      const canvas = document.querySelector('[data-canvas="true"]') as HTMLDivElement;
      
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const x = touch.clientX - rect.left - 48;
        const y = touch.clientY - rect.top - 60;

        if (
          touch.clientX >= rect.left &&
          touch.clientX <= rect.right &&
          touch.clientY >= rect.top &&
          touch.clientY <= rect.bottom
        ) {
          if (touchDragging.canvasId) {
            // Moving existing canvas item
            setCanvasItems((prev) =>
              prev.map((item) =>
                item.canvasId === touchDragging.canvasId
                  ? { ...item, position: { x: Math.max(0, x), y: Math.max(0, y) } }
                  : item
              )
            );
          } else {
            // Adding new item
            setCanvasItems((prev) => [
              ...prev,
              {
                ...touchDragging.item!,
                canvasId: `${touchDragging.item!.id}-${Date.now()}`,
                position: { x: Math.max(0, x), y: Math.max(0, y) },
              },
            ]);
          }
        }
      }

      setTouchDragging({ item: null, canvasId: null });
    }
  };

  const handleSaveOutfit = () => {
    if (canvasItems.length === 0) {
      alert('Please add items to your outfit first!');
      return;
    }
    setShowSaveModal(true);
  };

  const confirmSaveOutfit = () => {
    if (!outfitName.trim()) {
      alert('Please enter an outfit name!');
      return;
    }
    
    // Here you would typically save to a database or state management
    console.log('Saving outfit:', { name: outfitName, items: canvasItems });
    alert(`Outfit "${outfitName}" saved successfully! ✨`);
    
    setShowSaveModal(false);
    setOutfitName('');
    setCanvasItems([]);
  };

  const filteredItems = clothingItems.filter((item) => item.category === selectedCategory);

  return (
    <div 
      className="h-screen bg-gradient-to-br from-[#fff5f8] to-white flex flex-col touch-manipulation"
      style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Header */}
      <div className="bg-white border-b border-gray-100 shadow-sm px-4 py-3 flex-shrink-0">
        <div className="flex items-center justify-center gap-2">
          <div className="bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] rounded-full p-2">
            <Sparkles className="w-4 h-4 flex-shrink-0 text-white" />
          </div>
          <h1 className="text-xl text-gray-900" style={{ fontWeight: 700 }}>
            Mix & Match
          </h1>
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col min-h-0">
        {/* Mobile: Category Tabs at Top */}
        <div className="sm:hidden px-3 py-2 border-b border-gray-200 bg-white overflow-x-auto flex-shrink-0">
          <div className="flex gap-2 min-w-max">
            {['Tops', 'Bottoms', 'Dresses', 'Shoes', 'Accessories', 'Bags'].map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-3 py-1.5 rounded-full whitespace-nowrap transition-all text-xs ${
                  selectedCategory === category
                    ? 'bg-[#f8c0c8] text-white'
                    : 'bg-gray-100 text-gray-700'
                }`}
                style={{ fontWeight: selectedCategory === category ? 600 : 500 }}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile: Items Grid - Horizontal Scroll */}
        <div className="sm:hidden px-3 py-2 border-b border-gray-100 bg-gray-50 overflow-x-auto flex-shrink-0">
          <p className="text-xs text-[#f8c0c8] text-center mb-2 py-1.5 bg-[#f8c0c8]/5 rounded-lg" style={{ fontWeight: 600 }}>
            👆 Tap or hold & drag items
          </p>
          <div className="flex gap-2 pb-1">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                onClick={() => handleAddItem(item)}
                onTouchStart={(e) => {
                  const touch = e.touches[0];
                  const startTime = Date.now();
                  const startPos = { x: touch.clientX, y: touch.clientY };
                  
                  const longPressTimer = setTimeout(() => {
                    handleTouchStart(e, item);
                  }, 200);
                  
                  const clearTimer = () => {
                    clearTimeout(longPressTimer);
                    const endTime = Date.now();
                    const moved = Math.abs(touch.clientX - startPos.x) > 10 || Math.abs(touch.clientY - startPos.y) > 10;
                    
                    if (endTime - startTime < 200 && !moved) {
                      handleAddItem(item);
                    }
                  };
                  
                  e.currentTarget.addEventListener('touchend', clearTimer, { once: true });
                  e.currentTarget.addEventListener('touchmove', () => clearTimeout(longPressTimer), { once: true });
                }}
                className="flex-shrink-0 bg-white rounded-lg overflow-hidden shadow-sm border border-gray-100 active:scale-95 transition-all w-20"
              >
                <div className="aspect-[3/4] relative bg-gray-100">
                  <ImageWithFallback
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-1.5">
                  <p className="text-xs text-gray-900 truncate" style={{ fontWeight: 600 }}>
                    {item.name}
                  </p>
                </div>
              </div>
            ))}
            {filteredItems.length === 0 && (
              <div className="flex-1 text-center py-6">
                <Shirt className="w-10 h-10 flex-shrink-0 text-gray-300 mx-auto mb-2" />
                <p className="text-gray-400 text-xs">No items</p>
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden min-h-0">
          {/* Desktop: Left Side - Item Selection */}
          <div className="hidden sm:flex w-full md:w-80 flex-col border-r border-gray-100 bg-gray-50 overflow-hidden">
            {/* Category Tabs */}
            <div className="px-4 py-3 border-b border-gray-200 overflow-y-auto bg-white flex-shrink-0">
              <div className="flex flex-col gap-2">
                {['Tops', 'Bottoms', 'Dresses', 'Shoes', 'Accessories', 'Bags'].map((category) => (
                  <button
                    key={category}
                    onClick={() => setSelectedCategory(category)}
                    className={`px-4 py-2 rounded-xl whitespace-nowrap transition-all text-left ${
                      selectedCategory === category
                        ? 'bg-[#f8c0c8] text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                    style={{ fontWeight: selectedCategory === category ? 600 : 500 }}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            {/* Items List */}
            <div className="flex-1 overflow-y-auto p-4">
              <div className="space-y-3">
                {filteredItems.map((item) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => handleDragStart(item)}
                    onClick={() => handleAddItem(item)}
                    className="w-full bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all border-2 border-transparent hover:border-[#f8c0c8] active:scale-[0.98] cursor-pointer"
                  >
                    <div className="flex items-center gap-3 p-3">
                      <div className="w-16 h-20 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0 relative">
                        <ImageWithFallback
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/0 hover:bg-black/5 transition-colors flex items-center justify-center">
                          <div className="w-6 h-6 bg-[#f8c0c8] text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                            <Plus className="w-4 h-4 flex-shrink-0" />
                          </div>
                        </div>
                      </div>
                      <div className="flex-1 min-w-0 text-left">
                        <p className="text-sm text-gray-900 truncate" style={{ fontWeight: 600 }}>
                          {item.name}
                        </p>
                        <p className="text-xs text-gray-500">{item.category}</p>
                        <p className="text-xs text-[#f8c0c8] mt-1" style={{ fontWeight: 500 }}>
                          Drag or click to add →
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {filteredItems.length === 0 && (
                <div className="text-center py-12">
                  <Shirt className="w-16 h-16 flex-shrink-0 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-400 text-sm">No items in this category</p>
                </div>
              )}
            </div>
          </div>

          {/* Canvas */}
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="p-2 sm:p-4 border-b border-gray-100 bg-white flex-shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs sm:text-sm text-gray-900" style={{ fontWeight: 700 }}>
                    Outfit Canvas
                  </h3>
                  <p className="text-[10px] sm:text-xs text-gray-500 mt-0.5">
                    {canvasItems.length} item{canvasItems.length !== 1 ? 's' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {canvasItems.length > 0 && (
                    <>
                      <button
                        onClick={handleSaveOutfit}
                        className="px-2 sm:px-3 py-1.5 text-[10px] sm:text-xs bg-[#f8c0c8] text-white rounded-lg hover:bg-[#f8c0c8]/90 transition-colors flex items-center gap-1"
                        style={{ fontWeight: 600 }}
                      >
                        <Save className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                        <span className="hidden sm:inline">Save</span>
                      </button>
                      <button
                        onClick={() => setCanvasItems([])}
                        className="px-2 sm:px-3 py-1.5 text-[10px] sm:text-xs bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                        style={{ fontWeight: 500 }}
                      >
                        Clear
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div
              data-canvas="true"
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              className="flex-1 relative bg-gradient-to-br from-gray-50 to-white overflow-auto"
              style={{
                backgroundImage: 'radial-gradient(circle, #f8c0c8 1px, transparent 1px)',
                backgroundSize: '30px 30px',
                backgroundPosition: '0 0, 15px 15px',
              }}
            >
              {canvasItems.length === 0 ? (
                <div className="absolute inset-0 flex items-center justify-center p-4">
                  <div className="text-center">
                    <Sparkles className="w-10 h-10 sm:w-16 sm:h-16 flex-shrink-0 text-gray-300 mx-auto mb-2 sm:mb-4" />
                    <p className="text-xs sm:text-base text-gray-400" style={{ fontWeight: 600 }}>
                      <span className="hidden sm:inline">Drag or click items to add</span>
                      <span className="sm:hidden">Tap items to add</span>
                    </p>
                    <p className="text-[10px] sm:text-xs text-gray-400 mt-1 sm:mt-2">
                      Create your perfect outfit
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {canvasItems.map((item) => (
                    <div
                      key={item.canvasId}
                      className="absolute w-20 sm:w-32 cursor-move group touch-none"
                      style={{
                        left: `${item.position.x}px`,
                        top: `${item.position.y}px`,
                        zIndex: draggingCanvasId === item.canvasId ? 50 : 1,
                      }}
                      draggable
                      onDragStart={() => handleCanvasItemDragStart(item.canvasId)}
                      onDragEnd={(e) => handleCanvasItemDragEnd(e, item.canvasId)}
                      onTouchStart={(e) => handleTouchStart(e, item, item.canvasId)}
                    >
                      <div className="relative bg-white rounded-lg sm:rounded-xl shadow-lg overflow-hidden border-2 border-transparent hover:border-[#f8c0c8] transition-all">
                        <div className="aspect-[3/4] bg-gray-100">
                          <ImageWithFallback
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover pointer-events-none"
                          />
                        </div>
                        <div className="p-1.5 sm:p-2">
                          <p className="text-[10px] sm:text-xs text-gray-900 truncate" style={{ fontWeight: 600 }}>
                            {item.name}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setCanvasItems((prev) => prev.filter((i) => i.canvasId !== item.canvasId));
                          }}
                          className="absolute top-0.5 right-0.5 sm:top-1 sm:right-1 w-5 h-5 sm:w-6 sm:h-6 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg hover:bg-red-600 text-[10px] sm:text-xs"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Navigation */}
      <div className="flex-shrink-0">
        <BottomNavigation currentPage="wardrobe" onNavigate={onNavigate} />
      </div>

      {/* Touch Drag Preview - Mobile Only */}
      {touchDragging.item && (
        <div
          className="fixed pointer-events-none z-50 sm:hidden"
          style={{
            left: `${currentTouchPos.x - 40}px`,
            top: `${currentTouchPos.y - 50}px`,
            transform: 'scale(1.1)',
            opacity: 0.9,
          }}
        >
          <div className="w-20 bg-white rounded-lg shadow-2xl overflow-hidden border-2 border-[#f8c0c8]">
            <div className="aspect-[3/4] bg-gray-100">
              <ImageWithFallback
                src={touchDragging.item.image}
                alt={touchDragging.item.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-1.5">
              <p className="text-[10px] text-gray-900 truncate" style={{ fontWeight: 600 }}>
                {touchDragging.item.name}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Save Outfit Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg sm:text-xl text-gray-900" style={{ fontWeight: 700 }}>
                Save Outfit
              </h3>
              <button
                onClick={() => {
                  setShowSaveModal(false);
                  setOutfitName('');
                }}
                className="p-2 rounded-full hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0 text-gray-700" />
              </button>
            </div>

            <div className="mb-4">
              <label className="block text-sm text-gray-700 mb-2" style={{ fontWeight: 600 }}>
                Outfit Name
              </label>
              <input
                type="text"
                value={outfitName}
                onChange={(e) => setOutfitName(e.target.value)}
                placeholder="e.g., Summer Casual"
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#f8c0c8] text-sm"
                style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
              />
            </div>

            <div className="mb-6">
              <p className="text-xs text-gray-500 mb-3">
                {canvasItems.length} item{canvasItems.length !== 1 ? 's' : ''} in this outfit
              </p>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {canvasItems.map((item) => (
                  <div key={item.canvasId} className="flex-shrink-0 w-16 bg-gray-50 rounded-lg overflow-hidden">
                    <div className="aspect-[3/4]">
                      <ImageWithFallback
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowSaveModal(false);
                  setOutfitName('');
                }}
                className="flex-1 px-4 py-3 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-colors text-sm"
                style={{ fontWeight: 600 }}
              >
                Cancel
              </button>
              <button
                onClick={confirmSaveOutfit}
                className="flex-1 px-4 py-3 bg-[#f8c0c8] text-white rounded-xl hover:bg-[#f8c0c8]/90 transition-colors text-sm"
                style={{ fontWeight: 600 }}
              >
                Save Outfit
              </button>
            </div>

            <div className="mt-3">
              <button
                onClick={() => {
                  if (!outfitName.trim()) {
                    alert('Please enter an outfit name first!');
                    return;
                  }
                  setShowSaveModal(false);
                  setShowCalendarPicker(true);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-white text-[#a8d8ea] border-2 border-[#a8d8ea] rounded-xl hover:bg-[#a8d8ea]/10 transition-colors text-sm"
                style={{ fontWeight: 600 }}
              >
                <Calendar className="w-4 h-4" />
                <span>Save to Calendar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Calendar Picker Modal */}
      {showCalendarPicker && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowCalendarPicker(false)}>
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#a8d8ea] to-[#f8c0c8] px-6 py-5 flex items-center justify-between">
              <h2 className="text-2xl text-white" style={{ fontWeight: 700, fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                Save to Calendar
              </h2>
              <button
                onClick={() => setShowCalendarPicker(false)}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="w-6 h-6 text-white" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6">
              {/* Outfit Preview */}
              <div className="bg-gradient-to-br from-[#a8d8ea]/10 to-[#f8c0c8]/10 rounded-2xl p-4 border-2 border-[#a8d8ea]/20">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#a8d8ea] to-[#f8c0c8] flex items-center justify-center flex-shrink-0">
                    <Sparkles className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-gray-900" style={{ fontWeight: 600 }}>
                      {outfitName || 'My Outfit'}
                    </h3>
                    <p className="text-sm text-gray-500">{canvasItems.length} items</p>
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
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-[#a8d8ea] focus:outline-none transition-colors"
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
                    alert(`Outfit \"${outfitName}\" saved to ${selectedDate.toLocaleDateString()}! 📅`);
                    setShowCalendarPicker(false);
                    setShowSaveModal(false);
                    setOutfitName('');
                    setCanvasItems([]);
                  }}
                  className="flex-1 py-3 bg-gradient-to-r from-[#a8d8ea] to-[#f8c0c8] text-white rounded-full shadow-md hover:shadow-lg hover:scale-105 transition-all"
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
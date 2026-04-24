import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Plus, Heart, Sparkles, Shirt, X } from 'lucide-react';
import { BottomNavigation } from './BottomNavigation';
import { ImageWithFallback } from './figma/ImageWithFallback';

interface CalendarPageProps {
  onNavigate: (page: string) => void;
  outfitToSchedule?: any;
}

interface OutfitPlan {
  date: string;
  outfitName: string;
  outfitType: 'saved' | 'favorite'; // Track if it's from Mix & Match or Recommendations
}

// Mock saved outfits (from Mix & Match Studio)
const savedOutfits = [
  { id: 1, name: 'Summer Casual', type: 'saved' as const },
  { id: 2, name: 'Date Night Look', type: 'saved' as const },
  { id: 3, name: 'Office Ready', type: 'saved' as const },
  { id: 4, name: 'Beach Vibes', type: 'saved' as const },
  { id: 5, name: 'Winter Cozy', type: 'saved' as const },
];

// Mock favorite outfits (from Recommendations)
const favoriteOutfits = [
  { id: 6, name: 'Cool & Casual', type: 'favorite' as const },
  { id: 7, name: 'Party Ready', type: 'favorite' as const },
  { id: 8, name: 'Office Chic', type: 'favorite' as const },
  { id: 9, name: 'Street Style', type: 'favorite' as const },
  { id: 10, name: 'Date Night', type: 'favorite' as const },
  { id: 11, name: 'Bohemian Dream', type: 'favorite' as const },
];

const mockOutfitPlans: OutfitPlan[] = [
  {
    date: '2025-12-05',
    outfitName: 'Summer Casual',
    outfitType: 'saved',
  },
  {
    date: '2025-12-10',
    outfitName: 'Cool & Casual',
    outfitType: 'favorite',
  },
];

export function CalendarPage({ onNavigate, outfitToSchedule }: CalendarPageProps) {
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  
  const [currentDate, setCurrentDate] = useState(new Date());
  const [outfitPlans, setOutfitPlans] = useState<OutfitPlan[]>(mockOutfitPlans);
  const [selectedDate, setSelectedDate] = useState<string | null>(todayKey);
  const [showAddOutfit, setShowAddOutfit] = useState(false);
  const [selectedTab, setSelectedTab] = useState<'saved' | 'favorite'>('saved');

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    return { daysInMonth, firstDayOfMonth };
  };

  const { daysInMonth, firstDayOfMonth } = getDaysInMonth(currentDate);

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1));
    setSelectedDate(null);
    setShowAddOutfit(false);
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1));
    setSelectedDate(null);
    setShowAddOutfit(false);
  };

  const formatDateKey = (year: number, month: number, day: number) => {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  const getOutfitForDate = (day: number) => {
    const dateKey = formatDateKey(currentDate.getFullYear(), currentDate.getMonth(), day);
    return outfitPlans.find(plan => plan.date === dateKey);
  };

  const isToday = (day: number) => {
    return (
      day === today.getDate() &&
      currentDate.getMonth() === today.getMonth() &&
      currentDate.getFullYear() === today.getFullYear()
    );
  };

  const handleDateClick = (day: number) => {
    const dateKey = formatDateKey(currentDate.getFullYear(), currentDate.getMonth(), day);
    setSelectedDate(dateKey);
    setShowAddOutfit(false);
  };

  const handleAddOutfit = (outfitId: number) => {
    if (!selectedDate) return;
    
    const selectedOutfit = [...savedOutfits, ...favoriteOutfits].find(o => o.id === outfitId);
    if (!selectedOutfit) return;

    const newPlan: OutfitPlan = {
      date: selectedDate,
      outfitName: selectedOutfit.name,
      outfitType: selectedOutfit.type,
    };

    const updatedPlans = outfitPlans.filter(plan => plan.date !== selectedDate);
    setOutfitPlans([...updatedPlans, newPlan]);
    setShowAddOutfit(false);
  };

  const handleAddScheduledOutfit = () => {
    if (!selectedDate || !outfitToSchedule) return;

    const newPlan: OutfitPlan = {
      date: selectedDate,
      outfitName: outfitToSchedule.name,
      outfitType: 'saved', // Assuming scheduled outfits are from Mix & Match Studio
    };

    const updatedPlans = outfitPlans.filter(plan => plan.date !== selectedDate);
    setOutfitPlans([...updatedPlans, newPlan]);
    setShowAddOutfit(false);
  };

  const selectedOutfit = selectedDate ? getOutfitForDate(parseInt(selectedDate.split('-')[2])) : null;

  return (
    <div className="h-screen bg-gradient-to-br from-[#fff5f8] to-white flex flex-col" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
      {/* Top Bar */}
      <div className="sticky top-0 z-40 bg-white border-gray-100 border-b shadow-sm flex-shrink-0">
        <div className="flex items-center justify-between px-4 py-4">
          <div className="w-10"></div>
          <h1 className="text-xl text-gray-900" style={{ fontWeight: 700 }}>
            Outfit Calendar
          </h1>
          <div className="w-10"></div>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Calendar Header - Month and Year */}
        <div className="px-6 pt-6 pb-4">
          <div className="flex items-center justify-between mb-6">
            <button
              onClick={prevMonth}
              className="p-2 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <ChevronLeft className="w-6 h-6 flex-shrink-0 text-gray-700" />
            </button>
            <h2 className="text-gray-900 text-xl" style={{ fontWeight: 700 }}>
              {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
            </h2>
            <button
              onClick={nextMonth}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            >
              <ChevronRight className="w-6 h-6 flex-shrink-0 text-gray-700" />
            </button>
          </div>

          {/* Day Labels */}
          <div className="grid grid-cols-7 gap-2 mb-3">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="text-center text-xs text-gray-500 py-2" style={{ fontWeight: 600 }}>
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-2 mb-6">
            {/* Empty cells for days before the month starts */}
            {Array.from({ length: firstDayOfMonth }).map((_, index) => (
              <div key={`empty-${index}`} className="w-full" style={{ paddingBottom: '100%' }}></div>
            ))}

            {/* Days of the month */}
            {Array.from({ length: daysInMonth }).map((_, index) => {
              const day = index + 1;
              const outfit = getOutfitForDate(day);
              const isTodayDate = isToday(day);
              const dateKey = formatDateKey(currentDate.getFullYear(), currentDate.getMonth(), day);
              const isSelected = selectedDate === dateKey;

              return (
                <div
                  key={day}
                  onClick={() => handleDateClick(day)}
                  className={`relative rounded-xl cursor-pointer transition-all ${
                    isSelected
                      ? 'ring-2 ring-[#f8c0c8] shadow-md'
                      : isTodayDate
                      ? 'ring-2 ring-[#a8d8ea]'
                      : outfit
                      ? 'bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea] shadow-sm hover:shadow-md'
                      : 'hover:bg-gray-50'
                  }`}
                  style={{ paddingBottom: '100%' }}
                >
                  {outfit ? (
                    <div className="absolute inset-0 rounded-xl overflow-hidden flex flex-col items-center justify-center p-1">
                      <div className="absolute top-1 left-1 w-5 h-5 bg-white rounded-full flex items-center justify-center text-xs text-gray-900 z-10" style={{ fontWeight: 600 }}>
                        {day}
                      </div>
                      {outfit.outfitType === 'saved' ? (
                        <Sparkles className="w-4 h-4 text-white" />
                      ) : (
                        <Heart className="w-4 h-4 text-white fill-white" />
                      )}
                    </div>
                  ) : (
                    <div className={`absolute inset-0 flex items-center justify-center rounded-xl ${
                      isTodayDate ? 'bg-[#a8d8ea]/10' : ''
                    }`}>
                      <span className={`text-sm ${
                        isTodayDate ? 'text-[#a8d8ea]' : 'text-gray-700'
                      }`} style={{ fontWeight: isTodayDate ? 700 : 500 }}>
                        {day}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Date Details Section Below Calendar */}
        {selectedDate && (
          <div className="px-6 pb-24">
            <div className="bg-white rounded-3xl shadow-lg p-6 min-h-[280px]">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-gray-900" style={{ fontWeight: 700 }}>
                  {monthNames[currentDate.getMonth()]} {selectedDate.split('-')[2]}, {currentDate.getFullYear()}
                </h3>
              </div>

              {selectedOutfit ? (
                <div>
                  <p className="text-gray-500 text-sm mb-4">Outfit for this day:</p>
                  <div className="flex items-center gap-4 bg-gradient-to-br from-[#f8c0c8]/10 to-[#a8d8ea]/10 rounded-2xl p-4 mb-4 border-2 border-[#f8c0c8]/20">
                    <div className="w-20 h-20 rounded-xl flex-shrink-0 bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea] flex items-center justify-center">
                      {selectedOutfit.outfitType === 'saved' ? (
                        <Sparkles className="w-10 h-10 text-white" />
                      ) : (
                        <Heart className="w-10 h-10 text-white fill-white" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="text-gray-900" style={{ fontWeight: 600 }}>
                          {selectedOutfit.outfitName}
                        </h4>
                      </div>
                      <p className="text-xs text-gray-500">
                        {selectedOutfit.outfitType === 'saved' ? (
                          <span className="flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            Mix & Match Creation
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <Heart className="w-3 h-3" />
                            Favorited Outfit
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowAddOutfit(true)}
                    className="w-full py-3 bg-[#f8c0c8] text-white rounded-full shadow-md hover:shadow-lg transition-all"
                    style={{ fontWeight: 600 }}
                  >
                    Change Outfit
                  </button>
                </div>
              ) : (
                <div>
                  {!showAddOutfit ? (
                    <div className="text-center py-6">
                      <div className="text-4xl mb-3">📅</div>
                      <p className="text-gray-500 mb-4">No outfit planned yet</p>
                      <button
                        onClick={() => setShowAddOutfit(true)}
                        className="w-full py-3 bg-[#f8c0c8] text-white rounded-full shadow-md hover:shadow-lg transition-all"
                        style={{ fontWeight: 600 }}
                      >
                        <Plus className="w-5 h-5 flex-shrink-0 inline-block mr-2" />
                        Plan an Outfit
                      </button>
                    </div>
                  ) : null}
                </div>
              )}

              {showAddOutfit && (
                <div className="mt-4">
                  {outfitToSchedule ? (
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <h4 className="text-gray-900" style={{ fontWeight: 600 }}>
                          Schedule This Outfit?
                        </h4>
                        <button
                          onClick={() => setShowAddOutfit(false)}
                          className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                        >
                          <X className="w-5 h-5 text-gray-400" />
                        </button>
                      </div>
                      <div className="flex items-center gap-4 bg-gradient-to-br from-[#f8c0c8]/10 to-[#a8d8ea]/10 rounded-2xl p-4 mb-4 border-2 border-[#f8c0c8]/20">
                        <div className="w-20 h-20 rounded-xl overflow-hidden flex-shrink-0 bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea]">
                          <Heart className="w-full h-full p-5 text-white" />
                        </div>
                        <div className="flex-1">
                          <h4 className="text-gray-900 mb-1" style={{ fontWeight: 600 }}>
                            {outfitToSchedule.name}
                          </h4>
                          <p className="text-sm text-gray-500">{outfitToSchedule.description || 'From Recommendations'}</p>
                        </div>
                      </div>
                      <div className="flex gap-3">
                        <button
                          onClick={() => setShowAddOutfit(false)}
                          className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-full hover:bg-gray-200 transition-all"
                          style={{ fontWeight: 600 }}
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleAddScheduledOutfit}
                          className="flex-1 py-3 bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] text-white rounded-full shadow-md hover:shadow-lg transition-all"
                          style={{ fontWeight: 600 }}
                        >
                          Confirm
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <h4 className="text-gray-900" style={{ fontWeight: 600 }}>
                          Choose an Outfit
                        </h4>
                        <button
                          onClick={() => setShowAddOutfit(false)}
                          className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                        >
                          <X className="w-5 h-5 text-gray-400" />
                        </button>
                      </div>
                      
                      {/* Tab Navigation */}
                      <div className="flex gap-2 mb-4 bg-gray-50 p-1 rounded-full">
                        <button
                          onClick={() => setSelectedTab('saved')}
                          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-full transition-all ${
                            selectedTab === 'saved'
                              ? 'bg-white text-[#f8c0c8] shadow-sm'
                              : 'text-gray-600 hover:text-gray-900'
                          }`}
                          style={{ fontWeight: selectedTab === 'saved' ? 600 : 500 }}
                        >
                          <Sparkles className="w-4 h-4" />
                          <span className="text-sm">Mix & Match</span>
                        </button>
                        <button
                          onClick={() => setSelectedTab('favorite')}
                          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-full transition-all ${
                            selectedTab === 'favorite'
                              ? 'bg-white text-[#f8c0c8] shadow-sm'
                              : 'text-gray-600 hover:text-gray-900'
                          }`}
                          style={{ fontWeight: selectedTab === 'favorite' ? 600 : 500 }}
                        >
                          <Heart className="w-4 h-4" />
                          <span className="text-sm">Favorites</span>
                        </button>
                      </div>

                      {/* Outfit Grid */}
                      <div className="max-h-[400px] overflow-y-auto">
                        {selectedTab === 'saved' ? (
                          <div>
                            {savedOutfits.length > 0 ? (
                              <div className="grid grid-cols-3 gap-3">
                                {savedOutfits.map((outfit) => (
                                  <button
                                    key={outfit.id}
                                    onClick={() => handleAddOutfit(outfit.id)}
                                    className="group"
                                  >
                                    <div className="aspect-[3/4] relative overflow-hidden bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea] rounded-2xl shadow-sm hover:shadow-lg transition-all">
                                      <div className="absolute inset-0 flex flex-col items-center justify-center p-3">
                                        <Sparkles className="w-8 h-8 text-white mb-1 group-hover:scale-110 transition-transform" />
                                        <p className="text-[10px] text-white text-center leading-tight" style={{ fontWeight: 600 }}>
                                          {outfit.name}
                                        </p>
                                      </div>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <div className="text-center py-8">
                                <Sparkles className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                <p className="text-sm text-gray-400">
                                  No saved outfits yet
                                </p>
                                <p className="text-xs text-gray-400 mt-1">
                                  Create one in Mix & Match Studio!
                                </p>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div>
                            {favoriteOutfits.length > 0 ? (
                              <div className="grid grid-cols-3 gap-3">
                                {favoriteOutfits.map((outfit) => (
                                  <button
                                    key={outfit.id}
                                    onClick={() => handleAddOutfit(outfit.id)}
                                    className="group"
                                  >
                                    <div className="aspect-[3/4] relative overflow-hidden bg-gradient-to-br from-[#a8d8ea] to-[#f8c0c8] rounded-2xl shadow-sm hover:shadow-lg transition-all">
                                      <div className="absolute inset-0 flex flex-col items-center justify-center p-3">
                                        <Heart className="w-8 h-8 text-white fill-white mb-1 group-hover:scale-110 transition-transform" />
                                        <p className="text-[10px] text-white text-center leading-tight" style={{ fontWeight: 600 }}>
                                          {outfit.name}
                                        </p>
                                      </div>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <div className="text-center py-8">
                                <Heart className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                <p className="text-sm text-gray-400">
                                  No favorited outfits yet
                                </p>
                                <p className="text-xs text-gray-400 mt-1">
                                  Like some from Recommendations!
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Navigation */}
      <BottomNavigation currentPage="calendar" onNavigate={onNavigate} />
    </div>
  );
}
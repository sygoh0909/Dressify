import { Settings, User, Heart, Bell, Lock, HelpCircle, LogOut, ShoppingBag, Sparkles, X, Trash2 } from 'lucide-react';
import { BottomNavigation } from './BottomNavigation';
import { useState } from 'react';

interface ProfilePageProps {
  onNavigate: (page: string) => void;
}

// Mock data for saved outfits (from Mix & Match)
const initialSavedOutfits = [
  { id: 1, name: 'Summer Casual', type: 'saved' as const },
  { id: 2, name: 'Date Night Look', type: 'saved' as const },
  { id: 3, name: 'Office Ready', type: 'saved' as const },
  { id: 4, name: 'Beach Vibes', type: 'saved' as const },
  { id: 5, name: 'Winter Cozy', type: 'saved' as const },
];

// Mock data for favorite outfits (from Recommendations)
const initialFavoriteOutfits = [
  { id: 6, name: 'Cool & Casual', type: 'favorite' as const },
  { id: 7, name: 'Party Ready', type: 'favorite' as const },
  { id: 8, name: 'Office Chic', type: 'favorite' as const },
  { id: 9, name: 'Street Style', type: 'favorite' as const },
  { id: 10, name: 'Date Night', type: 'favorite' as const },
];

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const [savedOutfits, setSavedOutfits] = useState(initialSavedOutfits);
  const [favoriteOutfits, setFavoriteOutfits] = useState(initialFavoriteOutfits);
  const [showModal, setShowModal] = useState<'outfits' | 'favorites' | null>(null);

  const stats = [
    { icon: ShoppingBag, label: 'Items', value: '127', color: '#f8c0c8', clickable: false },
    { icon: Sparkles, label: 'Outfits', value: savedOutfits.length.toString(), color: '#a8d8ea', clickable: true, type: 'outfits' },
    { icon: Heart, label: 'Favorites', value: favoriteOutfits.length.toString(), color: '#f8c0c8', clickable: true, type: 'favorites' },
  ];

  const handleRemoveSavedOutfit = (id: number) => {
    setSavedOutfits(prev => prev.filter(outfit => outfit.id !== id));
  };

  const handleRemoveFavoriteOutfit = (id: number) => {
    setFavoriteOutfits(prev => prev.filter(outfit => outfit.id !== id));
  };

  const handleStatClick = (type: string) => {
    if (type === 'outfits') {
      setShowModal('outfits');
    } else if (type === 'favorites') {
      setShowModal('favorites');
    }
  };

  const settingsGroups = [
    {
      title: 'Preferences',
      items: [
        { icon: Bell, label: 'Notifications', hasToggle: true, value: true },
      ],
    },
    {
      title: 'Account',
      items: [
        { icon: User, label: 'Edit Profile', hasToggle: false },
        { icon: Lock, label: 'Privacy', hasToggle: false },
      ],
    },
    {
      title: 'Support',
      items: [
        { icon: HelpCircle, label: 'Help Center', hasToggle: false },
      ],
    },
  ];

  return (
    <div className="h-screen bg-gradient-to-br from-[#fff5f8] to-white flex flex-col" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
      {/* Top Bar */}
      <div className="sticky top-0 z-40 bg-white border-gray-100 border-b shadow-sm">
        <div className="flex items-center justify-between px-4 py-4">
          <div className="w-10"></div>
          <h1 className="text-xl text-gray-900" style={{ fontWeight: 700 }}>
            Profile
          </h1>
          <button className="p-2 hover:bg-gray-50 rounded-lg transition-colors">
            <Settings className="w-6 h-6 text-gray-700" />
          </button>
        </div>
      </div>

      {/* Profile Header */}
      <div className="px-6 pt-6 pb-6">
        <div className="flex flex-col items-center">
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea] flex items-center justify-center mb-4 shadow-lg">
            <User className="w-12 h-12 text-white" />
          </div>
          <h2 className="text-gray-900 text-2xl mb-1" style={{ fontWeight: 700 }}>
            Sy
          </h2>
          <p className="text-gray-500 text-sm mb-6">
            sy@email.com
          </p>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 w-full">
            {stats.map((stat) => (
              <div key={stat.label} className="bg-gradient-to-br from-gray-50 to-white border-gray-100 rounded-2xl p-4 text-center border shadow-sm">
                <div className="flex items-center justify-center w-10 h-10 rounded-full mx-auto mb-2" style={{ backgroundColor: `${stat.color}20` }}>
                  <stat.icon className="w-5 h-5" style={{ color: stat.color }} />
                </div>
                <p className="text-gray-900 text-xl mb-1" style={{ fontWeight: 700 }}>
                  {stat.value}
                </p>
                <p className="text-gray-500 text-xs">{stat.label}</p>
                {stat.clickable && (
                  <button
                    className="text-gray-500 text-xs mt-1"
                    onClick={() => handleStatClick(stat.type!)}
                  >
                    View All
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Settings */}
      <div className="px-6 pb-24 flex flex-col gap-4">
        {settingsGroups.map((group) => (
          <div key={group.title} className="bg-white border-gray-100 rounded-2xl shadow-sm border overflow-hidden">
            <h3 className="text-gray-900 px-4 pt-4 pb-2 text-sm" style={{ fontWeight: 600 }}>
              {group.title}
            </h3>
            <div className="divide-y divide-gray-100">
              {group.items.map((item) => (
                <button
                  key={item.label}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center">
                      <item.icon className="w-5 h-5 text-gray-700" />
                    </div>
                    <span className="text-gray-900 text-sm" style={{ fontWeight: 500 }}>{item.label}</span>
                  </div>
                  {item.hasToggle && (
                    <div
                      className={`w-11 h-6 rounded-full transition-colors ${
                        item.value ? 'bg-[#f8c0c8]' : 'bg-gray-300'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                          item.value ? 'translate-x-6' : 'translate-x-0.5'
                        } mt-0.5`}
                      />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}

        {/* Logout Button */}
        <button 
          onClick={() => onNavigate('welcome')}
          className="w-full flex items-center justify-center gap-3 bg-white border-gray-100 rounded-2xl shadow-sm border p-4 text-red-500 hover:bg-red-50 transition-colors"
        >
          <LogOut className="w-5 h-5" />
          <span style={{ fontWeight: 600 }}>Log Out</span>
        </button>
      </div>

      {/* Bottom Navigation */}
      <BottomNavigation currentPage="profile" onNavigate={onNavigate} />

      {/* Modal for Outfits */}
      {showModal === 'outfits' && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-4" onClick={() => setShowModal(null)}>
          <div className="bg-white rounded-3xl w-full max-w-md max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#a8d8ea] to-[#f8c0c8] flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-gray-900 text-lg" style={{ fontWeight: 700 }}>
                  Outfit Collection
                </h3>
              </div>
              <button 
                className="p-2 hover:bg-gray-100 rounded-full transition-colors" 
                onClick={() => setShowModal(null)}
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {savedOutfits.length > 0 ? (
                <div className="space-y-3">
                  {savedOutfits.map(outfit => (
                    <div 
                      key={outfit.id} 
                      className="flex items-center gap-4 bg-gradient-to-br from-[#a8d8ea]/10 to-[#f8c0c8]/10 rounded-2xl p-4 border-2 border-[#a8d8ea]/20 transition-all hover:shadow-md"
                    >
                      <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#a8d8ea] to-[#f8c0c8] flex items-center justify-center flex-shrink-0">
                        <Sparkles className="w-7 h-7 text-white" />
                      </div>
                      <div className="flex-1">
                        <h4 className="text-gray-900" style={{ fontWeight: 600 }}>
                          {outfit.name}
                        </h4>
                        <p className="text-xs text-gray-500">Outfit Collection</p>
                      </div>
                      <button 
                        className="p-2.5 bg-white hover:bg-red-50 rounded-full transition-all shadow-sm hover:shadow-md" 
                        onClick={() => handleRemoveSavedOutfit(outfit.id)}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Sparkles className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">No saved outfits yet</p>
                  <p className="text-sm text-gray-400 mt-1">Create one in Mix & Match Studio!</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal for Favorites */}
      {showModal === 'favorites' && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-4" onClick={() => setShowModal(null)}>
          <div className="bg-white rounded-3xl w-full max-w-md max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea] flex items-center justify-center">
                  <Heart className="w-5 h-5 text-white fill-white" />
                </div>
                <h3 className="text-gray-900 text-lg" style={{ fontWeight: 700 }}>
                  My Favorites
                </h3>
              </div>
              <button 
                className="p-2 hover:bg-gray-100 rounded-full transition-colors" 
                onClick={() => setShowModal(null)}
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {favoriteOutfits.length > 0 ? (
                <div className="space-y-3">
                  {favoriteOutfits.map(outfit => (
                    <div 
                      key={outfit.id} 
                      className="flex items-center gap-4 bg-gradient-to-br from-[#f8c0c8]/10 to-[#a8d8ea]/10 rounded-2xl p-4 border-2 border-[#f8c0c8]/20 transition-all hover:shadow-md"
                    >
                      <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#f8c0c8] to-[#a8d8ea] flex items-center justify-center flex-shrink-0">
                        <Heart className="w-7 h-7 text-white fill-white" />
                      </div>
                      <div className="flex-1">
                        <h4 className="text-gray-900" style={{ fontWeight: 600 }}>
                          {outfit.name}
                        </h4>
                        <p className="text-xs text-gray-500">From Recommendations</p>
                      </div>
                      <button 
                        className="p-2.5 bg-white hover:bg-red-50 rounded-full transition-all shadow-sm hover:shadow-md" 
                        onClick={() => handleRemoveFavoriteOutfit(outfit.id)}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Heart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">No favorite outfits yet</p>
                  <p className="text-sm text-gray-400 mt-1">Like some from Recommendations!</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
import { Home, Shirt, Sparkles, Calendar, User } from 'lucide-react';

interface BottomNavigationProps {
  currentPage: string;
  onNavigate: (page: string) => void;
}

export function BottomNavigation({ currentPage, onNavigate }: BottomNavigationProps) {
  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'wardrobe', label: 'Mix & Match', icon: Shirt },
    { id: 'outfits', label: 'Outfits', icon: Sparkles },
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 shadow-lg z-40" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
      <div className="flex items-center justify-around px-2 py-3">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => onNavigate(id)}
            className={`flex flex-col items-center gap-1 px-3 py-2 transition-colors ${
              currentPage === id
                ? 'text-[#f8c0c8]'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Icon
              className="w-6 h-6 flex-shrink-0"
              strokeWidth={currentPage === id ? 2.5 : 2}
            />
            <span className="text-xs" style={{ fontWeight: currentPage === id ? 600 : 500 }}>
              {label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
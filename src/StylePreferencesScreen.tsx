import { Check, Sparkles } from 'lucide-react';
import { useState } from 'react';

interface StylePreferencesScreenProps {
  onComplete: () => void;
}

interface StyleOption {
  id: string;
  name: string;
  emoji: string;
  description: string;
}

const styleOptions: StyleOption[] = [
  { id: 'casual', name: 'Casual', emoji: '👕', description: 'Relaxed & comfortable everyday wear' },
  { id: 'formal', name: 'Formal', emoji: '👔', description: 'Professional & polished looks' },
  { id: 'bohemian', name: 'Bohemian', emoji: '🌸', description: 'Free-spirited & artsy vibes' },
  { id: 'minimalist', name: 'Minimalist', emoji: '⚪', description: 'Clean lines & simple elegance' },
  { id: 'vintage', name: 'Vintage', emoji: '🕰️', description: 'Retro & timeless pieces' },
  { id: 'streetwear', name: 'Streetwear', emoji: '🎨', description: 'Urban & trendy styles' },
  { id: 'romantic', name: 'Romantic', emoji: '💐', description: 'Soft, feminine & dreamy' },
  { id: 'sporty', name: 'Sporty', emoji: '⚡', description: 'Athletic & active lifestyle' },
  { id: 'edgy', name: 'Edgy', emoji: '🖤', description: 'Bold & daring fashion' },
  { id: 'preppy', name: 'Preppy', emoji: '🎀', description: 'Classic & collegiate style' },
  { id: 'glamorous', name: 'Glamorous', emoji: '✨', description: 'Luxe & eye-catching outfits' },
  { id: 'eclectic', name: 'Eclectic', emoji: '🌈', description: 'Mix & match everything' },
];

const colorOptions = [
  { id: 'neutrals', name: 'Neutrals', colors: ['#f5f5dc', '#d2b48c', '#8b7355', '#2f2f2f'] },
  { id: 'pastels', name: 'Pastels', colors: ['#ffd1dc', '#b4e7ce', '#c7ceea', '#ffe4b5'] },
  { id: 'jewel-tones', name: 'Jewel Tones', colors: ['#50c878', '#702963', '#0f52ba', '#e0115f'] },
  { id: 'earth-tones', name: 'Earth Tones', colors: ['#8b4513', '#cd853f', '#556b2f', '#a0522d'] },
  { id: 'monochrome', name: 'Monochrome', colors: ['#000000', '#ffffff', '#808080', '#d3d3d3'] },
  { id: 'bright', name: 'Bright & Bold', colors: ['#ff1493', '#ffa500', '#00ff00', '#00bfff'] },
];

export function StylePreferencesScreen({ onComplete }: StylePreferencesScreenProps) {
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [step, setStep] = useState<1 | 2>(1);

  const toggleStyle = (styleId: string) => {
    setSelectedStyles(prev =>
      prev.includes(styleId)
        ? prev.filter(id => id !== styleId)
        : [...prev, styleId]
    );
  };

  const toggleColor = (colorId: string) => {
    setSelectedColors(prev =>
      prev.includes(colorId)
        ? prev.filter(id => id !== colorId)
        : [...prev, colorId]
    );
  };

  const handleContinue = () => {
    if (step === 1 && selectedStyles.length > 0) {
      setStep(2);
    } else if (step === 2 && selectedColors.length > 0) {
      onComplete();
    }
  };

  const handleSkip = () => {
    onComplete();
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background: 'linear-gradient(135deg, #fff5f8 0%, #ffffff 100%)',
        fontFamily: 'Plus Jakarta Sans, sans-serif',
      }}
    >
      {/* Header */}
      <div className="px-6 pt-8 pb-6">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-6 h-6" style={{ color: '#f8c0c8' }} />
            <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#5c474a' }}>
              Style Preferences
            </h1>
          </div>
          <button
            onClick={handleSkip}
            style={{
              color: '#5c474a',
              fontSize: '14px',
              fontWeight: 600,
              opacity: 0.6,
            }}
          >
            Skip
          </button>
        </div>
        <p style={{ color: '#5c474a', opacity: 0.7, fontSize: '14px' }}>
          {step === 1
            ? 'Help us personalize your wardrobe by selecting your favorite styles ✨'
            : 'Choose color palettes you love to wear 🎨'}
        </p>
      </div>

      {/* Progress Indicator */}
      <div className="px-6 mb-6">
        <div className="flex gap-2">
          <div
            className="flex-1 h-1 rounded-full transition-all duration-300"
            style={{ background: '#f8c0c8' }}
          />
          <div
            className="flex-1 h-1 rounded-full transition-all duration-300"
            style={{ background: step === 2 ? '#f8c0c8' : 'rgba(248, 192, 200, 0.2)' }}
          />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 px-6 pb-32 overflow-y-auto">
        {step === 1 ? (
          // Style Selection
          <div className="grid grid-cols-2 gap-3">
            {styleOptions.map(style => (
              <button
                key={style.id}
                onClick={() => toggleStyle(style.id)}
                className="relative p-4 rounded-2xl transition-all duration-200 active:scale-95"
                style={{
                  background: selectedStyles.includes(style.id)
                    ? 'linear-gradient(135deg, #f8c0c8 0%, #a8d8ea 100%)'
                    : 'white',
                  border: selectedStyles.includes(style.id)
                    ? '2px solid transparent'
                    : '2px solid rgba(92, 71, 74, 0.1)',
                  boxShadow: selectedStyles.includes(style.id)
                    ? '0 4px 12px rgba(248, 192, 200, 0.3)'
                    : '0 2px 8px rgba(0, 0, 0, 0.05)',
                }}
              >
                {selectedStyles.includes(style.id) && (
                  <div
                    className="absolute top-2 right-2 rounded-full flex items-center justify-center"
                    style={{
                      width: '24px',
                      height: '24px',
                      background: 'white',
                    }}
                  >
                    <Check className="w-4 h-4" style={{ color: '#f8c0c8' }} />
                  </div>
                )}
                <div className="flex flex-col items-center gap-2 text-center">
                  <span style={{ fontSize: '40px' }}>{style.emoji}</span>
                  <div>
                    <p
                      style={{
                        fontSize: '16px',
                        fontWeight: 700,
                        color: selectedStyles.includes(style.id) ? 'white' : '#5c474a',
                      }}
                    >
                      {style.name}
                    </p>
                    <p
                      style={{
                        fontSize: '11px',
                        color: selectedStyles.includes(style.id)
                          ? 'rgba(255, 255, 255, 0.9)'
                          : 'rgba(92, 71, 74, 0.6)',
                        marginTop: '4px',
                      }}
                    >
                      {style.description}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          // Color Selection
          <div className="space-y-3">
            {colorOptions.map(colorGroup => (
              <button
                key={colorGroup.id}
                onClick={() => toggleColor(colorGroup.id)}
                className="w-full p-5 rounded-2xl transition-all duration-200 active:scale-[0.98]"
                style={{
                  background: selectedColors.includes(colorGroup.id)
                    ? 'linear-gradient(135deg, #f8c0c8 0%, #a8d8ea 100%)'
                    : 'white',
                  border: selectedColors.includes(colorGroup.id)
                    ? '2px solid transparent'
                    : '2px solid rgba(92, 71, 74, 0.1)',
                  boxShadow: selectedColors.includes(colorGroup.id)
                    ? '0 4px 12px rgba(248, 192, 200, 0.3)'
                    : '0 2px 8px rgba(0, 0, 0, 0.05)',
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex gap-1">
                      {colorGroup.colors.map((color, index) => (
                        <div
                          key={index}
                          className="rounded-full"
                          style={{
                            width: '32px',
                            height: '32px',
                            background: color,
                            border: '2px solid white',
                            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
                          }}
                        />
                      ))}
                    </div>
                    <p
                      style={{
                        fontSize: '16px',
                        fontWeight: 600,
                        color: selectedColors.includes(colorGroup.id) ? 'white' : '#5c474a',
                      }}
                    >
                      {colorGroup.name}
                    </p>
                  </div>
                  {selectedColors.includes(colorGroup.id) && (
                    <div
                      className="rounded-full flex items-center justify-center"
                      style={{
                        width: '28px',
                        height: '28px',
                        background: 'white',
                      }}
                    >
                      <Check className="w-5 h-5" style={{ color: '#f8c0c8' }} />
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Bar with Continue Button */}
      <div
        className="fixed bottom-0 left-0 right-0 p-6"
        style={{
          background: 'linear-gradient(to top, rgba(255, 255, 255, 1) 0%, rgba(255, 255, 255, 0.9) 100%)',
          backdropFilter: 'blur(10px)',
        }}
      >
        <div className="flex flex-col gap-3">
          {/* Selection Counter */}
          {((step === 1 && selectedStyles.length > 0) || (step === 2 && selectedColors.length > 0)) && (
            <div className="text-center">
              <p style={{ fontSize: '14px', color: '#5c474a', opacity: 0.7 }}>
                {step === 1
                  ? `${selectedStyles.length} ${selectedStyles.length === 1 ? 'style' : 'styles'} selected`
                  : `${selectedColors.length} ${selectedColors.length === 1 ? 'palette' : 'palettes'} selected`}
              </p>
            </div>
          )}

          {/* Continue Button */}
          <button
            onClick={handleContinue}
            disabled={
              (step === 1 && selectedStyles.length === 0) ||
              (step === 2 && selectedColors.length === 0)
            }
            className="w-full rounded-full transition-all duration-200 hover:scale-105 active:scale-95 flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
            style={{
              height: '56px',
              background: 'linear-gradient(135deg, #f8c0c8 0%, #a8d8ea 100%)',
              color: 'white',
              fontWeight: 700,
              fontSize: '16px',
              boxShadow: '0 4px 12px rgba(248, 192, 200, 0.4)',
              letterSpacing: '0.5px',
            }}
          >
            {step === 1 ? 'Continue' : 'Complete Setup'}
          </button>

          {/* Back Button (only on step 2) */}
          {step === 2 && (
            <button
              onClick={() => setStep(1)}
              style={{
                color: '#5c474a',
                fontSize: '14px',
                fontWeight: 600,
                opacity: 0.6,
                padding: '8px',
              }}
            >
              Go Back
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

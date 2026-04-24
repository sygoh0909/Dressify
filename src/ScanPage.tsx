import { ArrowLeft, Camera, Upload, Image as ImageIcon } from 'lucide-react';
import { BottomNavigation } from './BottomNavigation';
import { useState } from 'react';

interface ScanPageProps {
  onNavigate: (page: string) => void;
}

export function ScanPage({ onNavigate }: ScanPageProps) {

  return (
    <div>
      <div className="relative flex min-h-screen w-full flex-col bg-gradient-to-br from-[#fff5f8] to-white" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
        {/* Header */}
        <div className="sticky top-0 z-40 bg-white shadow-sm border-b border-gray-100">
          <div className="flex items-center justify-between p-4">
            <button 
              onClick={() => onNavigate('home')}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-6 h-6 text-gray-700" />
            </button>
            <h1 className="text-gray-900 text-xl" style={{ fontWeight: 700 }}>
              Scan Item
            </h1>
            <div className="w-10"></div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col items-center justify-center p-6 pb-24">
          <div className="w-full max-w-md space-y-6">
            {/* Camera Preview Area */}
            <div className="aspect-square w-full bg-gradient-to-br from-pink-50 to-blue-50 rounded-2xl shadow-lg flex items-center justify-center overflow-hidden border-4 border-dashed border-[#f8c0c8]/30">
              <div className="text-center">
                <Camera className="w-20 h-20 text-[#f8c0c8] mx-auto mb-4" />
                <p className="text-gray-900 mb-2" style={{ fontWeight: 600 }}>
                  Capture Your Item
                </p>
                <p className="text-gray-600 text-sm px-6">
                  Take a photo of your clothing item to add it to your wardrobe
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3">
              <button className="w-full flex items-center justify-center gap-3 bg-[#f8c0c8] hover:bg-[#f8c0c8]/90 text-white rounded-full py-4 shadow-lg transition-all">
                <Camera className="w-6 h-6" />
                <span style={{ fontWeight: 600 }}>Take Photo</span>
              </button>
              
              <button className="w-full flex items-center justify-center gap-3 bg-[#a8d8ea] hover:bg-[#a8d8ea]/90 text-white rounded-full py-4 shadow-lg transition-all">
                <Upload className="w-6 h-6" />
                <span style={{ fontWeight: 600 }}>Upload from Gallery</span>
              </button>
            </div>

            {/* Info */}
            <div className="bg-gray-50 rounded-xl p-4 shadow-md">
              <h3 className="text-gray-900 mb-2 text-sm" style={{ fontWeight: 600 }}>
                💡 Tips for Best Results
              </h3>
              <ul className="space-y-1.5 text-xs text-gray-600">
                <li className="flex items-start gap-2">
                  <span className="text-[#f8c0c8]">•</span>
                  <span>Use good lighting</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#f8c0c8]">•</span>
                  <span>Center the item in frame</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#f8c0c8]">•</span>
                  <span>Use a plain background</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Navigation */}
        <BottomNavigation currentPage="scan" onNavigate={onNavigate} />
      </div>
    </div>
  );
}

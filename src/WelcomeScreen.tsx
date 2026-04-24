import { Shirt, Moon, Sun, X, Mail, Lock } from 'lucide-react';
import { useState } from 'react';
import { ImageWithFallback } from './figma/ImageWithFallback';

interface WelcomeScreenProps {
  onGetStarted: () => void;
}

export function WelcomeScreen({ onGetStarted }: WelcomeScreenProps) {
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showSignupModal, setShowSignupModal] = useState(false);
  const [showGoogleAccounts, setShowGoogleAccounts] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  // Mock Google accounts
  const googleAccounts = [
    { name: 'Sy', email: 'sy@email.com', avatar: '👤' },
    { name: 'Personal Account', email: 'personal@gmail.com', avatar: '🎨' },
    { name: 'Work Account', email: 'work@company.com', avatar: '💼' },
  ];

  const handleGoogleSignIn = (account: any) => {
    setShowGoogleAccounts(false);
    setShowLoginModal(false);
    setShowSignupModal(false);
    onGetStarted();
  };

  return (
    <div>
      <div className="relative min-h-screen flex items-center justify-center px-6 py-12 overflow-hidden transition-colors duration-300"
        style={{
          background: 'linear-gradient(135deg, #fff5f8 0%, #ffffff 100%)'
        }}
      >
        {/* Background Image Overlay */}
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1509319117193-57bab727e09d?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHx3YXJkcm9iZSUyMGNsb3NldCUyMGNsb3RoZXMlMjBwYXN0ZWx8ZW58MXx8fHwxNzYxMDM3MjQ0fDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral')`,
            opacity: 0.2,
            filter: 'blur(8px)',
          }}
        />

        {/* Main Content */}
        <div className="relative z-10 w-full max-w-md flex flex-col items-center gap-8">
          {/* Logo Area */}
          <div 
            className="relative rounded-3xl overflow-hidden"
            style={{
              aspectRatio: '1 / 1.2',
              width: '180px',
              background: 'linear-gradient(135deg, #f8c0c8 0%, #a8d8ea 100%)',
              boxShadow: '0 8px 24px rgba(248, 192, 200, 0.3)',
            }}
          >
            <div className="w-full h-full flex items-center justify-center">
              <Shirt className="w-24 h-24" style={{ color: 'white' }} />
            </div>
          </div>

          {/* App Name */}
          <div className="text-center space-y-3">
            <h1 
              className="text-center"
              style={{
                fontFamily: 'Pacifico, cursive',
                fontSize: '48px',
                color: '#5c474a',
                lineHeight: '1.2',
              }}
            >
              Dressify
            </h1>
            <p 
              style={{
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                fontWeight: 500,
                fontSize: '18px',
                color: '#5c474a',
              }}
            >
              Your magical closet awaits! ✨
            </p>
          </div>

          {/* Buttons */}
          <div className="w-full space-y-4">
            <button
              onClick={() => setShowLoginModal(true)}
              className="w-full rounded-full transition-all duration-200 hover:scale-105 active:scale-95 flex items-center justify-center"
              style={{
                height: '56px',
                background: '#f8c0c8',
                color: 'white',
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                fontWeight: 700,
                fontSize: '16px',
                boxShadow: '0 4px 12px rgba(248, 192, 200, 0.4)',
                letterSpacing: '0.5px',
              }}
            >
              Log In
            </button>

            <button
              onClick={() => setShowSignupModal(true)}
              className="w-full rounded-full transition-all duration-200 hover:scale-105 active:scale-95 flex items-center justify-center"
              style={{
                height: '56px',
                background: '#a8d8ea',
                color: 'white',
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                fontWeight: 700,
                fontSize: '16px',
                boxShadow: '0 4px 12px rgba(168, 216, 234, 0.4)',
                letterSpacing: '0.5px',
              }}
            >
              Sign Up
            </button>
          </div>

          {/* Divider */}
          <div className="w-full flex items-center gap-4">
            <div 
              className="flex-1 h-px"
              style={{
                background: 'rgba(92, 71, 74, 0.2)',
              }}
            />
            <span 
              style={{
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                fontWeight: 500,
                fontSize: '14px',
                color: '#5c474a',
              }}
            >
              Or join with
            </span>
            <div 
              className="flex-1 h-px"
              style={{
                background: 'rgba(92, 71, 74, 0.2)',
              }}
            />
          </div>

          {/* Social Login Icons */}
          <div className="flex gap-6 justify-center">
            {/* Google */}
            <button
              onClick={() => setShowGoogleAccounts(true)}
              className="rounded-full transition-all duration-200 hover:scale-110 active:scale-95"
              style={{
                width: '56px',
                height: '56px',
                background: 'rgba(255, 255, 255, 0.8)',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Login Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] px-6 py-5 flex items-center justify-between">
              <h2 className="text-2xl text-white" style={{ fontWeight: 700, fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                Welcome Back!
              </h2>
              <button
                onClick={() => setShowLoginModal(false)}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="w-6 h-6 text-white" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6">
              {/* Social Login Buttons */}
              <div className="space-y-3">
                <button
                  onClick={() => setShowGoogleAccounts(true)}
                  className="w-full flex items-center justify-center gap-3 px-4 py-3 border-2 border-gray-200 rounded-xl hover:border-gray-300 hover:bg-gray-50 transition-all"
                  style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontWeight: 600 }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                  </svg>
                  <span className="text-gray-700">Continue with Google</span>
                </button>
              </div>

              {/* Divider */}
              <div className="flex items-center gap-4">
                <div className="flex-1 h-px bg-gray-200" />
                <span className="text-sm text-gray-500" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontWeight: 500 }}>
                  or with email
                </span>
                <div className="flex-1 h-px bg-gray-200" />
              </div>

              {/* Email/Password Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onGetStarted();
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm text-gray-700 mb-2" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontWeight: 600 }}>
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your@email.com"
                      className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:border-[#f8c0c8] focus:outline-none transition-colors"
                      style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-2" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontWeight: 600 }}>
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:border-[#f8c0c8] focus:outline-none transition-colors"
                      style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-full transition-all duration-200 hover:scale-105 active:scale-95 flex items-center justify-center mt-6"
                  style={{
                    height: '56px',
                    background: '#f8c0c8',
                    color: 'white',
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontWeight: 700,
                    fontSize: '16px',
                    boxShadow: '0 4px 12px rgba(248, 192, 200, 0.4)',
                    letterSpacing: '0.5px',
                  }}
                >
                  Log In
                </button>
              </form>

              {/* Footer */}
              <p className="text-center text-sm text-gray-600" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                Don't have an account?{' '}
                <button
                  onClick={() => {
                    setShowLoginModal(false);
                    setShowSignupModal(true);
                  }}
                  className="text-[#f8c0c8] hover:underline"
                  style={{ fontWeight: 600 }}
                >
                  Sign Up
                </button>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Signup Modal */}
      {showSignupModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#a8d8ea] to-[#f8c0c8] px-6 py-5 flex items-center justify-between">
              <h2 className="text-2xl text-white" style={{ fontWeight: 700, fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                Join Dressify!
              </h2>
              <button
                onClick={() => setShowSignupModal(false)}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="w-6 h-6 text-white" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6">
              {/* Social Login Buttons */}
              <div className="space-y-3">
                <button
                  onClick={() => setShowGoogleAccounts(true)}
                  className="w-full flex items-center justify-center gap-3 px-4 py-3 border-2 border-gray-200 rounded-xl hover:border-gray-300 hover:bg-gray-50 transition-all"
                  style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontWeight: 600 }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                  </svg>
                  <span className="text-gray-700">Continue with Google</span>
                </button>
              </div>

              {/* Divider */}
              <div className="flex items-center gap-4">
                <div className="flex-1 h-px bg-gray-200" />
                <span className="text-sm text-gray-500" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontWeight: 500 }}>
                  or with email
                </span>
                <div className="flex-1 h-px bg-gray-200" />
              </div>

              {/* Email/Password Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onGetStarted();
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm text-gray-700 mb-2" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontWeight: 600 }}>
                    Name
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-[#a8d8ea] focus:outline-none transition-colors"
                      style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-2" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontWeight: 600 }}>
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your@email.com"
                      className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:border-[#a8d8ea] focus:outline-none transition-colors"
                      style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-2" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontWeight: 600 }}>
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:border-[#a8d8ea] focus:outline-none transition-colors"
                      style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-full transition-all duration-200 hover:scale-105 active:scale-95 flex items-center justify-center mt-6"
                  style={{
                    height: '56px',
                    background: '#a8d8ea',
                    color: 'white',
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontWeight: 700,
                    fontSize: '16px',
                    boxShadow: '0 4px 12px rgba(168, 216, 234, 0.4)',
                    letterSpacing: '0.5px',
                  }}
                >
                  Sign Up
                </button>
              </form>

              {/* Footer */}
              <p className="text-center text-sm text-gray-600" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                Already have an account?{' '}
                <button
                  onClick={() => {
                    setShowSignupModal(false);
                    setShowLoginModal(true);
                  }}
                  className="text-[#a8d8ea] hover:underline"
                  style={{ fontWeight: 600 }}
                >
                  Log In
                </button>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Google Accounts Modal */}
      {showGoogleAccounts && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#f8c0c8] to-[#a8d8ea] px-6 py-5 flex items-center justify-between">
              <h2 className="text-2xl text-white" style={{ fontWeight: 700, fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                Choose Google Account
              </h2>
              <button
                onClick={() => setShowGoogleAccounts(false)}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="w-6 h-6 text-white" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6">
              {/* Google Accounts List */}
              <div className="space-y-3">
                {googleAccounts.map((account, index) => (
                  <button
                    key={index}
                    onClick={() => handleGoogleSignIn(account)}
                    className="w-full flex items-center justify-center gap-3 px-4 py-3 border-2 border-gray-200 rounded-xl hover:border-gray-300 hover:bg-gray-50 transition-all"
                    style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontWeight: 600 }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                    </svg>
                    <span className="text-gray-700">{account.name} ({account.email})</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
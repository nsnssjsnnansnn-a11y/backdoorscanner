import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, FileCode, Search, ArrowRight, ShieldCheck } from 'lucide-react';

export function WelcomeModal() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const hasSeenWelcome = localStorage.getItem('hasSeenWelcome_v2');
    if (!hasSeenWelcome) {
      setIsOpen(true);
    }
  }, []);

  const handleContinue = () => {
    localStorage.setItem('hasSeenWelcome_v2', 'true');
    setIsOpen(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="w-full max-w-lg bg-[#0F0518] border border-purple-500/20 rounded-3xl shadow-2xl overflow-hidden relative"
          >
            {/* Background Glow */}
            <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-purple-500/10 to-transparent pointer-events-none" />

            <div className="p-8 space-y-8 relative z-10">
              <div className="flex flex-col items-center text-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-purple-500/10 flex items-center justify-center border border-purple-500/20 shadow-[0_0_30px_rgba(168,85,247,0.15)]">
                  <ShieldCheck className="w-8 h-8 text-purple-400" />
                </div>
                <div>
                  <h2 className="text-3xl font-bold text-white tracking-tight">Welcome to Scanner</h2>
                  <p className="text-purple-200/60 mt-2">Secure your Roblox game in seconds.</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="bg-white/5 p-5 rounded-2xl border border-white/5 hover:bg-white/[0.07] transition-colors flex gap-4 items-start group">
                  <div className="p-2.5 bg-indigo-500/10 rounded-xl text-indigo-400 group-hover:scale-110 transition-transform duration-300 border border-indigo-500/20">
                    <FileCode className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-lg">Best Format</h3>
                    <p className="text-sm text-white/60 leading-relaxed mt-1">
                      For 100% accuracy, save as <span className="text-indigo-300 font-mono">.rbxlx</span> (XML) in Studio. Binary files (<span className="text-indigo-300 font-mono">.rbxl</span>) are scanned via brute-force.
                    </p>
                  </div>
                </div>

                <div className="bg-white/5 p-5 rounded-2xl border border-white/5 hover:bg-white/[0.07] transition-colors flex gap-4 items-start group">
                  <div className="p-2.5 bg-fuchsia-500/10 rounded-xl text-fuchsia-400 group-hover:scale-110 transition-transform duration-300 border border-fuchsia-500/20">
                    <Search className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-lg">Deep Scan</h3>
                    <p className="text-sm text-white/60 leading-relaxed mt-1">
                      Always use <strong>Deep Scan</strong> for full games to catch hidden obfuscated code and malicious requires.
                    </p>
                  </div>
                </div>
              </div>

              <button
                onClick={handleContinue}
                className="w-full py-4 px-6 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold rounded-xl transition-all shadow-lg shadow-purple-900/20 hover:shadow-purple-900/40 hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 group"
              >
                Start Scanning
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

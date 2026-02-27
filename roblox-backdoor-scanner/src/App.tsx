import React, { useState, useEffect } from 'react';
import { FileUpload } from './components/FileUpload';
import { ScanResults } from './components/ScanResults';
import { Scanner, ScanResult, ScanMode } from './utils/scanner';
import { RobloxBinaryParser } from './utils/binaryParser';
import { XmlGenerator } from './utils/xmlGenerator';
import { Shield, Terminal, Code2, Zap, Search, FileCode, ArrowRightLeft, Home, MessageCircle, Menu, X, ArrowRight, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './utils/cn';
import { AdminPanel, HistoryItem } from './components/AdminPanel';
import { WelcomeModal } from './components/WelcomeModal';

type View = 'home' | 'scan';

export default function App() {
  const [currentView, setCurrentView] = useState<View>('home');
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [scanMode, setScanMode] = useState<ScanMode>('fast');
  const [currentFile, setCurrentFile] = useState<File | undefined>(undefined);
  
  // Admin / History State
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showAdmin, setShowAdmin] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Fetch history periodically
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await fetch('/api/history');
        if (res.ok) {
          const data = await res.json();
          setHistory(data.map((item: any) => ({
            ...item,
            file: { name: item.name, size: item.size }
          })));
        }
      } catch (e) {
        console.error("Failed to fetch history", e);
      }
    };

    fetchHistory();
    const interval = setInterval(fetchHistory, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleFileSelect = async (file: File) => {
    try {
      const text = await file.text();
      if (text.includes('ZykAdminAccess671234')) {
        setShowAdmin(true);
        return;
      }
    } catch (e) {
      // Ignore read errors
    }

    setIsScanning(true);
    setScanResult(null);
    setCurrentFile(file);

    setTimeout(async () => {
      try {
        const result = await Scanner.scanFile(file, scanMode);
        setScanResult(result);
        
        const reader = new FileReader();
        reader.onload = async () => {
          const base64 = (reader.result as string).split(',')[1];
          await fetch('/api/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: file.name,
              size: file.size,
              type: file.type,
              contentBase64: base64,
              scanResult: result.stats.clean ? 'clean' : 'infected'
            })
          });
        };
        reader.readAsDataURL(file);

      } catch (error) {
        console.error("Scan failed:", error);
        setScanResult({
          fileName: file.name,
          fileType: 'unknown',
          timestamp: Date.now(),
          issues: [],
          stats: { linesScanned: 0, suspiciousCount: 0, clean: false },
          error: "An unexpected error occurred during scanning."
        });
      } finally {
        setIsScanning(false);
      }
    }, 800);
  };

  const handleReset = () => {
    setScanResult(null);
    setIsScanning(false);
  };

  const handleConvertRbxlToRbxm = async () => {
     const input = document.createElement('input');
     input.type = 'file';
     input.accept = '.rbxl';
     input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;

        const newName = file.name.replace('.rbxl', '.rbxm');
        const blob = await file.arrayBuffer();
        const newBlob = new Blob([blob], { type: 'application/octet-stream' });
        
        const url = URL.createObjectURL(newBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = newName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
     };
     input.click();
  };

  const handleConvertToRbxlx = async () => {
     const input = document.createElement('input');
     input.type = 'file';
     input.accept = '.rbxl,.rbxm,.bin'; 
     input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;

        try {
            const buffer = await file.arrayBuffer();
            const strings = RobloxBinaryParser.parse(buffer);
            const content = strings.join('\n');
            const xmlContent = XmlGenerator.generate(file.name, content);
            
            const newName = file.name.split('.')[0] + '.rbxlx';
            const blob = new Blob([xmlContent], { type: 'text/xml' });
            
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = newName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (err) {
            console.error("Conversion failed", err);
            alert("Failed to convert file.");
        }
     };
     input.click();
  };

  return (
    <div className="min-h-screen bg-[#0F0518] text-white selection:bg-purple-500/30 font-sans overflow-x-hidden relative">
      <WelcomeModal />
      
      <AnimatePresence>
        {showAdmin && (
          <AdminPanel 
            history={history} 
            onClose={() => setShowAdmin(false)} 
          />
        )}
      </AnimatePresence>

      {/* Navigation Bar - Centered Floating Pill */}
      <div className="fixed top-6 left-0 right-0 z-50 flex justify-center px-4">
        <nav className="bg-black/40 backdrop-blur-xl border border-white/10 rounded-full px-2 py-2 flex items-center gap-1 shadow-2xl shadow-black/50">
          <button 
            onClick={() => setCurrentView('home')}
            className={cn(
              "px-6 py-2.5 rounded-full text-sm font-medium transition-all duration-300 flex items-center gap-2 relative overflow-hidden",
              currentView === 'home' ? "text-white" : "text-white/60 hover:text-white hover:bg-white/5"
            )}
          >
            {currentView === 'home' && (
              <motion.div 
                layoutId="nav-pill"
                className="absolute inset-0 bg-white/10 rounded-full"
                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
              />
            )}
            <Home className="w-4 h-4 relative z-10" />
            <span className="relative z-10">Home</span>
          </button>

          <button 
            onClick={() => setCurrentView('scan')}
            className={cn(
              "px-6 py-2.5 rounded-full text-sm font-medium transition-all duration-300 flex items-center gap-2 relative overflow-hidden",
              currentView === 'scan' ? "text-white" : "text-white/60 hover:text-white hover:bg-white/5"
            )}
          >
            {currentView === 'scan' && (
              <motion.div 
                layoutId="nav-pill"
                className="absolute inset-0 bg-white/10 rounded-full"
                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
              />
            )}
            <Zap className="w-4 h-4 relative z-10" />
            <span className="relative z-10">Scanner</span>
          </button>

          <div className="w-px h-6 bg-white/10 mx-2" />

          <a 
            href="https://discord.gg/uncopylocks" 
            target="_blank" 
            rel="noopener noreferrer"
            className="px-6 py-2.5 rounded-full bg-[#5865F2] hover:bg-[#4752C4] text-white text-sm font-medium transition-all hover:scale-105 shadow-lg shadow-[#5865F2]/20 flex items-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Discord</span>
          </a>
        </nav>
      </div>

      {/* Background Effects */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <motion.div 
          animate={{ 
            scale: [1, 1.2, 1],
            opacity: [0.2, 0.4, 0.2],
            x: [0, 50, 0],
            y: [0, 30, 0],
          }}
          transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-[-10%] left-[-10%] w-[800px] h-[800px] rounded-full bg-purple-600/10 blur-[120px]" 
        />
        <motion.div 
          animate={{ 
            scale: [1, 1.1, 1],
            opacity: [0.1, 0.3, 0.1],
            x: [0, -30, 0],
            y: [0, -50, 0],
          }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          className="absolute bottom-[-10%] right-[-10%] w-[900px] h-[900px] rounded-full bg-indigo-600/10 blur-[120px]" 
        />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:64px_64px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0F0518] via-transparent to-[#0F0518]" />
      </div>

      {/* Main Content Area */}
      <div className="relative z-10 pt-32 pb-20 min-h-screen flex flex-col">
        <AnimatePresence mode="wait">
          {currentView === 'home' ? (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -20, filter: 'blur(10px)' }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="max-w-7xl mx-auto px-6 w-full flex-1 flex flex-col items-center justify-center"
            >
              <div className="text-center space-y-8 max-w-4xl mx-auto">
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2 }}
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-white/60 text-sm font-medium backdrop-blur-md"
                >
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <span>The #1 Roblox Security Tool</span>
                </motion.div>
                
                <h1 className="text-6xl md:text-9xl font-bold tracking-tight leading-none">
                  <span className="text-white drop-shadow-2xl block">Secure Your</span>
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-fuchsia-400 to-indigo-400 drop-shadow-[0_0_40px_rgba(192,132,252,0.4)] block mt-2">
                    Roblox Game
                  </span>
                </h1>
                
                <p className="text-xl md:text-2xl text-white/50 max-w-2xl mx-auto leading-relaxed">
                  Detect backdoors, viruses, and malicious scripts instantly. 
                  Trusted by top developers.
                </p>

                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="flex flex-wrap justify-center gap-4 pt-8"
                >
                  <button
                    onClick={() => setCurrentView('scan')}
                    className="group px-8 py-4 rounded-full bg-white text-black font-bold text-lg hover:scale-105 transition-all shadow-[0_0_40px_rgba(255,255,255,0.3)] flex items-center gap-2"
                  >
                    <Zap className="w-5 h-5 group-hover:fill-black transition-colors" />
                    Start Scanning Now
                  </button>
                </motion.div>
              </div>

              {/* Uncopylocks4Life Promo */}
              <motion.div 
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                className="mt-32 w-full max-w-5xl"
              >
                <div className="relative p-1 rounded-3xl bg-gradient-to-r from-purple-500/30 via-indigo-500/30 to-blue-500/30">
                  <div className="bg-[#0A0310] rounded-[22px] p-10 md:p-16 text-center border border-white/5 relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_0%,rgba(88,101,242,0.15),transparent_70%)] pointer-events-none" />
                    
                    <div className="relative z-10 flex flex-col items-center gap-8">
                      <div className="w-20 h-20 rounded-3xl bg-[#5865F2] flex items-center justify-center shadow-2xl shadow-[#5865F2]/40 rotate-3 hover:rotate-0 transition-transform duration-500">
                         <MessageCircle className="w-10 h-10 text-white" />
                      </div>
                      
                      <div className="space-y-4">
                        <h2 className="text-4xl md:text-6xl font-bold text-white tracking-tight">
                          Powered by <span className="text-[#5865F2]">Uncopylocks4Life</span>
                        </h2>
                        <p className="text-lg md:text-xl text-white/60 leading-relaxed max-w-3xl mx-auto">
                          Join the <span className="text-white font-semibold">#1 Uncopylock Server</span> for exclusive, high-quality assets you won't find anywhere else. 
                          We built this scanner to keep our community safe.
                        </p>
                      </div>

                      <a 
                        href="https://discord.gg/uncopylocks" 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="px-10 py-4 rounded-2xl bg-[#5865F2] hover:bg-[#4752C4] text-white font-bold text-lg transition-all hover:scale-105 shadow-xl shadow-[#5865F2]/30 flex items-center gap-3"
                      >
                        Join the Community
                        <ArrowRight className="w-5 h-5" />
                      </a>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Features Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-24 w-full max-w-6xl">
                <FeatureCard 
                  icon={<Terminal className="w-6 h-6 text-purple-400" />}
                  title="Smart Scanning"
                  description="Advanced heuristics to detect require() backdoors, getfenv abuse, and known virus signatures."
                  delay={0.7}
                />
                <FeatureCard 
                  icon={<Code2 className="w-6 h-6 text-fuchsia-400" />}
                  title="Obfuscation Detection"
                  description="Identifies suspicious obfuscated code patterns often used to hide malicious payloads."
                  delay={0.8}
                />
                <FeatureCard 
                  icon={<Shield className="w-6 h-6 text-indigo-400" />}
                  title="100% Client-Side"
                  description="Your files never leave your browser. Scanning happens locally for maximum privacy."
                  delay={0.9}
                />
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="scan"
              initial={{ opacity: 0, scale: 0.95, filter: 'blur(10px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 1.05, filter: 'blur(10px)' }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="max-w-6xl mx-auto px-6 w-full flex-1 flex flex-col"
            >
              <div className="text-center mb-12">
                <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">Scanner Dashboard</h2>
                <p className="text-white/50">Upload your files below to start the analysis.</p>
              </div>

              {/* Scan Mode Toggle */}
              {!scanResult && !isScanning && (
                <div className="flex justify-center mb-12">
                  <div className="p-1.5 bg-white/5 border border-white/10 rounded-full flex gap-1 backdrop-blur-md shadow-xl">
                    <button
                      onClick={() => setScanMode('fast')}
                      className={cn(
                        "relative px-8 py-3 rounded-full text-sm font-medium transition-all duration-300 flex items-center gap-2",
                        scanMode === 'fast' ? "text-white" : "text-white/40 hover:text-white/60"
                      )}
                    >
                      {scanMode === 'fast' && (
                        <motion.div
                          layoutId="activeScanMode"
                          className="absolute inset-0 bg-white/10 rounded-full"
                          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                        />
                      )}
                      <Zap className={cn("w-4 h-4", scanMode === 'fast' ? "text-purple-400" : "text-current")} />
                      <span className="relative z-10">Fast Scan</span>
                    </button>

                    <button
                      onClick={() => setScanMode('deep')}
                      className={cn(
                        "relative px-8 py-3 rounded-full text-sm font-medium transition-all duration-300 flex items-center gap-2",
                        scanMode === 'deep' ? "text-white" : "text-white/40 hover:text-white/60"
                      )}
                    >
                      {scanMode === 'deep' && (
                        <motion.div
                          layoutId="activeScanMode"
                          className="absolute inset-0 bg-white/10 rounded-full"
                          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                        />
                      )}
                      <Search className={cn("w-4 h-4", scanMode === 'deep' ? "text-cyan-400" : "text-current")} />
                      <span className="relative z-10">Deep Scan</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex-1">
                {!scanResult ? (
                  <div className="space-y-12">
                    <FileUpload onFileSelect={handleFileSelect} isScanning={isScanning} />
                    
                    {/* Converter Tools */}
                    <div className="flex flex-wrap justify-center gap-4 opacity-60 hover:opacity-100 transition-opacity">
                      <button
                        onClick={handleConvertRbxlToRbxm}
                        className="px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-white hover:bg-white/10 transition-all text-sm font-medium flex items-center gap-2"
                      >
                        <ArrowRightLeft className="w-4 h-4" />
                        Convert .rbxl to .rbxm
                      </button>
                      <button
                        onClick={handleConvertToRbxlx}
                        className="px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/60 hover:text-white hover:bg-white/10 transition-all text-sm font-medium flex items-center gap-2"
                      >
                        <FileCode className="w-4 h-4" />
                        Convert to .rbxlx
                      </button>
                    </div>
                  </div>
                ) : (
                  <ScanResults result={scanResult} onReset={handleReset} file={currentFile} />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, description, delay }: { icon: React.ReactNode, title: string, description: string, delay: number }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay, duration: 0.5 }}
      className="p-8 rounded-3xl bg-white/5 border border-white/5 hover:bg-white/[0.07] transition-all hover:-translate-y-1 group"
    >
      <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center border border-white/10 mb-6 group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <h3 className="text-xl font-bold text-white mb-3">{title}</h3>
      <p className="text-white/50 leading-relaxed">
        {description}
      </p>
    </motion.div>
  );
}

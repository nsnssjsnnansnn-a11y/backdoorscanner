import React from 'react';
import { FileDown, Clock, File, ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';

export interface HistoryItem {
  id: string;
  file: File;
  timestamp: number;
  scanResult?: string; // 'clean' | 'infected' | 'unknown'
}

interface AdminPanelProps {
  history: HistoryItem[];
  onClose: () => void;
}

export function AdminPanel({ history, onClose }: AdminPanelProps) {
  const handleDownload = (item: HistoryItem) => {
    // Use the server download endpoint
    const url = `/api/download/${item.id}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = item.file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="w-full max-w-4xl bg-[#0F0F0F] border border-red-500/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="p-6 border-b border-white/10 bg-red-950/20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-500/20 rounded-lg text-red-500">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Admin Access Granted</h2>
              <p className="text-red-400 text-xs font-mono tracking-wider">ZYK_ADMIN_ACCESS_LEVEL_1</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors text-sm"
          >
            Close Panel
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-white/50" />
            Global Session History
          </h3>
          
          {history.length === 0 ? (
            <div className="text-center py-12 text-white/30 border-2 border-dashed border-white/5 rounded-xl">
              No files uploaded in this session yet.
            </div>
          ) : (
            <div className="space-y-2">
              {history.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-4 bg-white/5 border border-white/5 rounded-xl hover:border-white/10 transition-colors group">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-black/40 rounded-lg text-white/50">
                      <File className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="font-medium text-white group-hover:text-emerald-400 transition-colors">
                        {item.file.name}
                      </div>
                      <div className="text-xs text-white/40 flex items-center gap-3">
                        <span>{(item.file.size / 1024).toFixed(1)} KB</span>
                        <span>•</span>
                        <span>{new Date(item.timestamp).toLocaleTimeString()}</span>
                        <span>•</span>
                        <span className={
                          item.scanResult === 'infected' ? "text-red-400" : 
                          item.scanResult === 'clean' ? "text-emerald-400" : "text-white/40"
                        }>
                          {item.scanResult ? item.scanResult.toUpperCase() : 'UNSCANNED'}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <button
                    onClick={() => handleDownload(item)}
                    className="p-2 rounded-lg bg-white/5 hover:bg-emerald-500/20 text-white/50 hover:text-emerald-400 transition-all"
                    title="Download File"
                  >
                    <FileDown className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        
        {/* Footer */}
        <div className="p-4 border-t border-white/10 bg-black/20 text-xs text-white/30 font-mono text-center">
          CONFIDENTIAL // AUTHORIZED PERSONNEL ONLY
        </div>
      </div>
    </motion.div>
  );
}

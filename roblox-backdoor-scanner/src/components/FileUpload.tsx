import React, { useState, useCallback } from 'react';
import { useDropzone, DropzoneOptions } from 'react-dropzone';
import { Upload, FileCode, AlertTriangle, FileWarning, Loader2, FileType } from 'lucide-react';
import { cn } from '../utils/cn';
import { motion, AnimatePresence } from 'motion/react';

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  isScanning: boolean;
}

export function FileUpload({ onFileSelect, isScanning }: FileUploadProps) {
  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      onFileSelect(acceptedFiles[0]);
    }
  }, [onFileSelect]);

  const dropzoneOptions: DropzoneOptions = {
    onDrop,
    accept: {
      'text/x-lua': ['.lua'],
      'text/plain': ['.txt', '.lua'],
      'application/xml': ['.rbxlx', '.rbxmx'],
      'application/octet-stream': ['.rbxl', '.rbxm']
    },
    multiple: false,
    disabled: isScanning,
    onDragEnter: undefined,
    onDragOver: undefined,
    onDragLeave: undefined
  };

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone(dropzoneOptions);

  return (
    <div className="w-full max-w-3xl mx-auto">
      <div
        {...getRootProps()}
        className={cn(
          "relative group cursor-pointer overflow-hidden rounded-3xl border-2 border-dashed transition-all duration-500 ease-out min-h-[320px] flex flex-col items-center justify-center text-center p-10 backdrop-blur-sm",
          isDragActive 
            ? "border-purple-500 bg-purple-500/10 scale-[1.02] shadow-[0_0_40px_rgba(168,85,247,0.15)]" 
            : "border-white/10 hover:border-purple-500/30 hover:bg-white/[0.02] hover:shadow-2xl hover:shadow-purple-900/10",
          isDragReject && "border-red-500 bg-red-500/5",
          isScanning && "opacity-50 cursor-not-allowed pointer-events-none border-transparent"
        )}
      >
        <input {...getInputProps()} />
        
        {/* Background Gradient Hover Effect */}
        <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 via-transparent to-indigo-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />

        <AnimatePresence mode="wait">
          {isScanning ? (
            <motion.div
              key="scanning"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex flex-col items-center gap-6 relative z-10"
            >
              <div className="relative">
                <div className="absolute inset-0 bg-purple-500/30 blur-2xl rounded-full animate-pulse" />
                <div className="relative w-20 h-20 flex items-center justify-center">
                  <svg className="w-full h-full" viewBox="0 0 100 100">
                    <circle
                      className="text-white/5 stroke-current"
                      strokeWidth="8"
                      cx="50"
                      cy="50"
                      r="40"
                      fill="transparent"
                    />
                    <circle
                      className="text-purple-500 stroke-current animate-[spin_1.5s_linear_infinite]"
                      strokeWidth="8"
                      strokeLinecap="round"
                      cx="50"
                      cy="50"
                      r="40"
                      fill="transparent"
                      strokeDasharray="251.2"
                      strokeDashoffset="100"
                    />
                  </svg>
                  <Loader2 className="w-8 h-8 text-purple-200 absolute inset-0 m-auto animate-pulse" />
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-white tracking-tight">Scanning File...</h3>
                <p className="text-purple-200/60">Analyzing scripts for malicious patterns</p>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="idle"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center gap-6 relative z-10"
            >
              <div className={cn(
                "w-24 h-24 rounded-3xl flex items-center justify-center transition-all duration-500 shadow-2xl",
                isDragActive 
                  ? "bg-purple-500 text-white shadow-purple-500/30 rotate-3 scale-110" 
                  : "bg-gradient-to-br from-white/10 to-white/5 border border-white/10 text-white/40 group-hover:text-purple-300 group-hover:border-purple-500/30 group-hover:shadow-purple-500/20 group-hover:-translate-y-2"
              )}>
                {isDragReject ? <FileWarning className="w-10 h-10" /> : <Upload className="w-10 h-10" />}
              </div>
              
              <div className="space-y-3">
                <h3 className="text-3xl font-bold text-white tracking-tight group-hover:text-purple-100 transition-colors">
                  {isDragActive ? "Drop to Scan" : "Upload Roblox File"}
                </h3>
                <p className="text-lg text-white/40 max-w-sm mx-auto leading-relaxed group-hover:text-white/60 transition-colors">
                  Drag & drop your <span className="text-purple-300 font-medium">.rbxl</span>, <span className="text-purple-300 font-medium">.rbxm</span>, or <span className="text-purple-300 font-medium">.lua</span> files here
                </p>
              </div>

              <div className="flex gap-3 mt-4">
                <Badge icon={<FileCode className="w-3 h-3" />}>.lua</Badge>
                <Badge icon={<FileType className="w-3 h-3" />}>.rbxm</Badge>
                <Badge icon={<FileType className="w-3 h-3" />}>.rbxl</Badge>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="mt-6 flex items-start gap-4 p-5 rounded-2xl bg-white/5 border border-white/5 text-white/60 text-sm backdrop-blur-sm hover:bg-white/[0.07] transition-colors"
      >
        <div className="p-2 rounded-lg bg-yellow-500/10 text-yellow-500 shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <p className="font-medium text-white/80">Format Recommendation</p>
          <p className="leading-relaxed">
            For binary files (<span className="text-yellow-200/80 font-mono">.rbxl</span>, <span className="text-yellow-200/80 font-mono">.rbxm</span>), we scan readable strings. 
            For 100% accuracy, save as <span className="text-emerald-300/80 font-mono font-bold">.rbxlx</span> (XML) in Roblox Studio before scanning.
          </p>
        </div>
      </motion.div>
    </div>
  );
}

function Badge({ children, icon }: { children: React.ReactNode, icon?: React.ReactNode }) {
  return (
    <span className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs font-medium text-white/50 flex items-center gap-2 group-hover:bg-white/10 group-hover:text-white/70 transition-colors">
      {icon}
      {children}
    </span>
  );
}

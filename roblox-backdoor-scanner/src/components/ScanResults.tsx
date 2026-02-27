import React, { useState } from 'react';
import { ScanResult, ScanIssue } from '../utils/scanner';
import { AlertCircle, CheckCircle, ShieldAlert, ShieldCheck, FileText, AlertTriangle, Info, Download, FileCode, ChevronRight, Bug } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../utils/cn';
import { XmlGenerator } from '../utils/xmlGenerator';

interface ScanResultsProps {
  result: ScanResult;
  onReset: () => void;
  file?: File;
}

export function ScanResults({ result, onReset, file }: ScanResultsProps) {
  const hasHighSeverity = result.issues.some(i => i.severity === 'high');
  const hasMediumSeverity = result.issues.some(i => i.severity === 'medium');
  const isClean = result.stats.clean;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-5xl mx-auto space-y-8"
    >
      {/* Header Card */}
      <div className={cn(
        "relative overflow-hidden p-8 rounded-3xl border backdrop-blur-xl shadow-2xl transition-all duration-500",
        isClean 
          ? "bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent border-emerald-500/20 shadow-emerald-900/20" 
          : hasHighSeverity 
            ? "bg-gradient-to-br from-red-500/10 via-red-500/5 to-transparent border-red-500/20 shadow-red-900/20" 
            : "bg-gradient-to-br from-yellow-500/10 via-yellow-500/5 to-transparent border-yellow-500/20 shadow-yellow-900/20"
      )}>
        {/* Background Decorative Elements */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-white/5 to-transparent rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-6">
            <div className={cn(
              "w-20 h-20 rounded-2xl flex items-center justify-center shadow-lg shrink-0 backdrop-blur-md border border-white/10",
              isClean ? "bg-emerald-500 text-white shadow-emerald-500/30" : hasHighSeverity ? "bg-red-500 text-white shadow-red-500/30" : "bg-yellow-500 text-white shadow-yellow-500/30"
            )}>
              {isClean ? <ShieldCheck className="w-10 h-10" /> : <ShieldAlert className="w-10 h-10" />}
            </div>
            <div className="space-y-2">
              <h2 className="text-4xl font-bold text-white tracking-tight">
                {isClean ? "Scan Passed" : hasHighSeverity ? "Threats Detected" : "Warnings Found"}
              </h2>
              <p className="text-white/60 text-lg max-w-xl leading-relaxed">
                {isClean 
                  ? "Great news! We didn't find any known backdoors or malicious patterns in this file." 
                  : `We found ${result.stats.suspiciousCount} potential issues in ${result.fileName} that require your attention.`}
              </p>
            </div>
          </div>
          
          <div className="flex flex-col gap-3 shrink-0">
            <button 
              onClick={onReset}
              className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white font-medium transition-all hover:scale-105 active:scale-95 shadow-lg flex items-center justify-center gap-2"
            >
              Scan Another File
            </button>
          </div>
        </div>

        {result.error && (
          <div className="mt-8 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-200 text-sm flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            {result.error}
          </div>
        )}

        {/* Debug Info */}
        <div className="mt-8 pt-6 border-t border-white/5 grid grid-cols-2 md:grid-cols-4 gap-6">
           <div className="space-y-1">
              <div className="text-xs font-medium text-white/40 uppercase tracking-wider">File Name</div>
              <div className="text-sm font-mono text-white/80 truncate" title={result.fileName}>{result.fileName}</div>
           </div>
           <div className="space-y-1">
              <div className="text-xs font-medium text-white/40 uppercase tracking-wider">Scan Method</div>
              <div className="text-sm font-mono text-white/80">{result.stats.extractionMethod || 'Standard'}</div>
           </div>
           <div className="space-y-1">
              <div className="text-xs font-medium text-white/40 uppercase tracking-wider">Lines Scanned</div>
              <div className="text-sm font-mono text-white/80">{result.stats.linesScanned.toLocaleString()}</div>
           </div>
           <div className="space-y-1">
              <div className="text-xs font-medium text-white/40 uppercase tracking-wider">Characters</div>
              <div className="text-sm font-mono text-white/80">{result.stats.extractedCharCount?.toLocaleString() || 0}</div>
           </div>
        </div>
      </div>

      {/* Issues List */}
      {!isClean && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <div className="w-1.5 h-8 bg-gradient-to-b from-purple-500 to-indigo-500 rounded-full" />
            <h3 className="text-2xl font-bold text-white">Detection Report</h3>
            <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-sm text-white/50">
              {result.issues.length} Issues
            </span>
          </div>
          
          <div className="grid gap-4">
            {result.issues.map((issue, index) => (
              <IssueCard key={`${issue.ruleId}-${index}`} issue={issue} index={index} />
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

const IssueCard: React.FC<{ issue: ScanIssue, index: number }> = ({ issue, index }) => {
  const severityColor = {
    high: "border-red-500/30 bg-gradient-to-r from-red-500/10 to-red-500/5 hover:from-red-500/15 hover:to-red-500/10",
    medium: "border-yellow-500/30 bg-gradient-to-r from-yellow-500/10 to-yellow-500/5 hover:from-yellow-500/15 hover:to-yellow-500/10",
    low: "border-blue-500/30 bg-gradient-to-r from-blue-500/10 to-blue-500/5 hover:from-blue-500/15 hover:to-blue-500/10"
  };

  const severityIcon = {
    high: <AlertCircle className="w-5 h-5 text-red-400" />,
    medium: <AlertTriangle className="w-5 h-5 text-yellow-400" />,
    low: <Info className="w-5 h-5 text-blue-400" />
  };

  const severityLabel = {
    high: <span className="text-red-400 font-bold text-xs uppercase tracking-wider">High Severity</span>,
    medium: <span className="text-yellow-400 font-bold text-xs uppercase tracking-wider">Warning</span>,
    low: <span className="text-blue-400 font-bold text-xs uppercase tracking-wider">Info</span>
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={cn(
        "group p-6 rounded-2xl border backdrop-blur-sm transition-all duration-300",
        severityColor[issue.severity]
      )}
    >
      <div className="flex items-start gap-5">
        <div className="mt-1 shrink-0 p-3 rounded-xl bg-black/20 border border-white/5 shadow-inner">
          {severityIcon[issue.severity]}
        </div>
        
        <div className="space-y-3 w-full overflow-hidden">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                {severityLabel[issue.severity]}
                <span className="w-1 h-1 rounded-full bg-white/20" />
                <span className="text-xs text-white/40 font-mono">{issue.ruleId}</span>
              </div>
              <h4 className="font-bold text-xl text-white tracking-tight group-hover:text-white/90 transition-colors">
                {issue.ruleId.replace(/_/g, ' ')}
              </h4>
            </div>
            
            <div className="flex flex-col items-end gap-2">
              {issue.scriptName && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/20 border border-white/5 text-xs font-mono text-purple-200">
                  <FileCode className="w-3 h-3" />
                  {issue.scriptName}
                </div>
              )}
              {issue.line && (
                <div className="px-3 py-1.5 rounded-lg bg-black/20 border border-white/5 text-xs font-mono text-white/50">
                  Line {issue.line}
                </div>
              )}
            </div>
          </div>
          
          <p className="text-white/70 leading-relaxed text-sm">
            {issue.description}
          </p>

          <div className="relative mt-2">
            <div className="absolute top-0 left-0 bottom-0 w-1 bg-white/10 rounded-full" />
            <div className="pl-4 py-1">
              <div className="bg-black/40 rounded-xl p-4 font-mono text-xs text-white/80 overflow-x-auto whitespace-pre border border-white/5 shadow-inner group-hover:border-white/10 transition-colors">
                {issue.content}
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

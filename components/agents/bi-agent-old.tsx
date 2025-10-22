'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { Card, CardBody, Button, Input, Spinner, Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, useDisclosure, Tooltip, ScrollShadow } from '@heroui/react';
import { Upload, FileText, Send, Plus, FolderOpen, MessageSquare, Paperclip, Globe, Sparkles, BarChart3, PieChart, TrendingUp, X, MoreHorizontal, Trash2, Edit2, ChevronLeft, ChevronRight, PanelLeftClose, PanelLeft, FolderUp, AlertCircle } from 'lucide-react';
import { AILoadingState } from '@/components/ui/ai-loading-state';
import { motion, AnimatePresence } from 'framer-motion';
import { useDropzone } from 'react-dropzone';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, LineChart, Line, PieChart as RechartsPieChart, Pie, Cell } from 'recharts';
import { useAuthStore } from '@/lib/store';
import { generateId } from '@/lib/utils';
import { agentThemes } from '@/lib/theme';
import { useAgent, type AgentSession, type ChatMessage, type UserFile } from '@/hooks/use-agent';
import { supabase } from '@/lib/supabase';
// Simple markdown rendering helper
const renderMarkdown = (text: string) => {
  // Convert markdown bold to HTML
  let html = text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code class="bg-gray-700 px-1 rounded">$1</code>')
    .replace(/^### (.+)$/gm, '<h3 class="text-lg font-bold mt-4 mb-2">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-xl font-bold mt-4 mb-2">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-2xl font-bold mt-4 mb-2">$1</h1>')
    .replace(/^- (.+)$/gm, '<li class="ml-4">• $1</li>')
    .replace(/^\d+\. (.+)$/gm, '<li class="ml-4">$1</li>')
    .replace(/\n/g, '<br/>');
  return html;
};

// Types - using types from useAgent hook
// Additional local types for chart rendering
interface ChartData {
  type: 'bar' | 'line' | 'pie';
  title: string;
  data: any[];
  dataKey?: string;
}

// Connected app icons
const CONNECTED_APPS = [
  { id: 'gmail', name: 'Gmail', icon: '/icons/gmail.svg', color: '#EA4335' },
  { id: 'drive', name: 'Google Drive', icon: '/icons/drive.svg', color: '#4285F4' },
  { id: 'sheets', name: 'Google Sheets', icon: '/icons/sheets.svg', color: '#34A853' },
  { id: 'calendar', name: 'Google Calendar', icon: '/icons/calendar.svg', color: '#4285F4' },
];

// Chart colors
const CHART_COLORS = ['#E93841', '#25C6F7', '#9CF35B', '#A855F7', '#F59E0B'];

export function BIAgent() {
  const { user, currentWorkspace } = useAuthStore();
  const theme = agentThemes.bi;
  
  // Use the agent hook for Supabase integration
  const {
    sessions,
    activeSession,
    messages,
    files,
    isLoading: isProcessing,
    error: agentError,
    createSession,
    selectSession,
    archiveSession,
    sendMessage,
    uploadFile,
    readFileContent,
    refreshSessions,
    clearError,
  } = useAgent({
    agentType: 'BI',
    userId: user?.id || '',
    workspaceId: currentWorkspace?.id,
  });
  
  // Local UI state
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [inputValue, setInputValue] = useState('');
  const [showDocuments, setShowDocuments] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [fileContentsCache, setFileContentsCache] = useState<Map<string, string>>(new Map());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Connected apps state
  const [connectedApps, setConnectedApps] = useState<string[]>([]);
  
  // Modal state
  const { isOpen, onOpen, onOpenChange } = useDisclosure();
  const [newProjectName, setNewProjectName] = useState('');
  
  // Load connected apps on mount
  useEffect(() => {
    loadConnectedApps();
  }, [user]);
  
  const loadConnectedApps = () => {
    const saved = localStorage.getItem('connected_integrations');
    if (saved) {
      setConnectedApps(JSON.parse(saved));
    }
  };
  
  // Create new session (project)
  const handleCreateSession = async () => {
    if (!newProjectName.trim()) return;
    
    const session = await createSession(newProjectName);
    if (session) {
      setNewProjectName('');
      onOpenChange();
    }
  };
  
  // File upload via dropzone
  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (!activeSession) {
      // Store files locally if no session active
      setPendingFiles(prev => [...prev, ...acceptedFiles]);
      return;
    }
    
    // Upload files to Supabase
    for (const file of acceptedFiles) {
      const uploadedFile = await uploadFile(file);
      
      if (uploadedFile) {
        // Read text-based files for Q&A
        if (file.type.includes('text') || file.name.endsWith('.csv') || file.name.endsWith('.json') || file.name.endsWith('.txt')) {
          const content = await file.text();
          setFileContentsCache(prev => new Map(prev).set(uploadedFile.id, content));
        }
      }
    }
  }, [activeSession, uploadFile]);
  
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/json': ['.json'],
      'application/pdf': ['.pdf'],
      'application/vnd.ms-excel': ['.xls'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'text/plain': ['.txt'],
    },
    noClick: true,
  });
  
  // Send message using the API
  const handleSend = async () => {
    if (!inputValue.trim() || isProcessing) return;
    
    // If no active session, create one first
    if (!activeSession) {
      const title = inputValue.slice(0, 30) + (inputValue.length > 30 ? '...' : '');
      const session = await createSession(title);
      
      if (!session) {
        console.error('Failed to create session');
        return;
      }
      
      // Upload any pending files
      for (const file of pendingFiles) {
        await uploadFile(file);
      }
      setPendingFiles([]);
    }
    
    // Prepare file contents for the API
    const fileContents: Array<{ name: string; content: string; mimeType: string }> = [];
    
    for (const file of files) {
      const content = fileContentsCache.get(file.id);
      if (content) {
        fileContents.push({
          name: file.file_name,
          content,
          mimeType: file.file_type,
        });
      }
    }
    
    const userInput = inputValue;
    setInputValue('');
    
    // Send the message via API
    const response = await sendMessage(userInput, fileContents.length > 0 ? fileContents : undefined);
    
    if (!response && agentError) {
      console.error('Message failed:', agentError);
    }
  };
  
  // Parse charts from AI response (for future chart rendering from AI)
  const parseChartsFromResponse = (response: any): ChartData[] => {
    if (response.chart_data && Array.isArray(response.chart_data)) {
      return response.chart_data.map((chart: any) => ({
        type: chart.type || 'bar',
        title: chart.title || 'Analysis',
        data: chart.data || [],
        dataKey: chart.dataKey || 'value',
      }));
    }
    return [];
  };
  
  // Parse insights from AI response
  const parseInsightsFromResponse = (response: any): string[] => {
    if (response.insights && Array.isArray(response.insights)) {
      return response.insights;
    }
    if (response.key_points && Array.isArray(response.key_points)) {
      return response.key_points;
    }
    return [];
  };
  
  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);
  
  // Render chart component
  const renderChart = (chart: ChartData) => {
    switch (chart.type) {
      case 'bar':
        return (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chart.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="name" stroke="#666" fontSize={12} />
              <YAxis stroke="#666" fontSize={12} />
              <RechartsTooltip 
                contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }}
                labelStyle={{ color: '#fff' }}
              />
              <Bar dataKey={chart.dataKey || 'value'} fill="#E93841" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        );
      case 'line':
        return (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chart.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="name" stroke="#666" fontSize={12} />
              <YAxis stroke="#666" fontSize={12} />
              <RechartsTooltip 
                contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }}
                labelStyle={{ color: '#fff' }}
              />
              <Line type="monotone" dataKey={chart.dataKey || 'value'} stroke="#25C6F7" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        );
      case 'pie':
        return (
          <ResponsiveContainer width="100%" height={200}>
            <RechartsPieChart>
              <Pie
                data={chart.data}
                dataKey={chart.dataKey || 'value'}
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label
              >
                {chart.data.map((_, index) => (
                  <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Pie>
              <RechartsTooltip 
                contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }}
                labelStyle={{ color: '#fff' }}
              />
            </RechartsPieChart>
          </ResponsiveContainer>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex h-[calc(100vh-80px)] bg-[#060703] overflow-hidden" {...getRootProps()}>
      <input {...getInputProps()} />
      
      {/* Drag overlay */}
      <AnimatePresence>
        {isDragActive && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-[#E93841]/10 backdrop-blur-sm flex items-center justify-center"
          >
            <div className="text-center">
              <Upload className="w-16 h-16 mx-auto mb-4 text-[#E93841]" />
              <p className="text-xl text-white font-medium">Drop files to upload</p>
              <p className="text-gray-400">CSV, Excel, PDF, JSON supported</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Project Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            className="relative border-r border-gray-800 bg-[#0a0b08] flex flex-col overflow-hidden"
          >
            {/* Sidebar Header */}
            <div className="p-4 border-b border-gray-800 flex items-center gap-2">
              <Button
                fullWidth
                className="bg-[#E93841] text-white font-medium flex-1"
                startContent={<Plus className="w-4 h-4" />}
                onPress={onOpen}
              >
                New Project
              </Button>
              <Tooltip content="Collapse sidebar">
                <Button
                  isIconOnly
                  size="sm"
                  variant="flat"
                  className="bg-gray-800 text-gray-400 hover:text-white"
                  onPress={() => setIsSidebarOpen(false)}
                >
                  <PanelLeftClose className="w-4 h-4" />
                </Button>
              </Tooltip>
            </div>
            
            {/* Projects List */}
            <ScrollShadow className="flex-1 overflow-y-auto">
              <div className="p-2 space-y-1">
                {sessions.length === 0 ? (
                  <div className="text-center py-8">
                    <FolderOpen className="w-12 h-12 mx-auto mb-3 text-gray-600" />
                    <p className="text-gray-500 text-sm">No projects yet</p>
                    <p className="text-gray-600 text-xs">Create a project to get started</p>
                  </div>
                ) : (
                  sessions.map((session) => (
                    <motion.button
                      key={session.id}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => selectSession(session)}
                      className={`w-full p-3 rounded-lg text-left transition-colors group ${
                        activeSession?.id === session.id
                          ? 'bg-[#E93841]/20 border border-[#E93841]/50'
                          : 'hover:bg-gray-800/50'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <p className={`font-medium truncate ${
                            activeSession?.id === session.id ? 'text-[#E93841]' : 'text-white'
                          }`}>
                            {session.title || 'Untitled'}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            {session.message_count} messages · {session.file_count} docs
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            archiveSession(session.id);
                          }}
                          className="p-1 opacity-0 group-hover:opacity-100 hover:text-red-400 transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.button>
                  ))
                )}
              </div>
            </ScrollShadow>
            
            {/* Upload Documents Section - At Bottom */}
            <div className="p-3 border-t border-gray-800 bg-gray-900/50">
              <label className="block">
                <div className="flex items-center gap-3 p-3 rounded-lg border border-dashed border-gray-700 hover:border-[#E93841]/50 cursor-pointer transition-colors group">
                  <div className="w-10 h-10 rounded-lg bg-[#E93841]/10 flex items-center justify-center group-hover:bg-[#E93841]/20 transition-colors">
                    <FolderUp className="w-5 h-5 text-[#E93841]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white">Upload Documents</p>
                    <p className="text-xs text-gray-500 truncate">CSV, Excel, PDF, JSON</p>
                  </div>
                </div>
                <input
                  type="file"
                  className="hidden"
                  accept=".csv,.json,.pdf,.xls,.xlsx,.txt"
                  onChange={(e) => {
                    if (e.target.files) {
                      onDrop(Array.from(e.target.files));
                    }
                  }}
                  multiple
                />
              </label>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Collapsed Sidebar Toggle Button */}
      {!isSidebarOpen && (
        <div className="flex flex-col items-center py-4 px-2 border-r border-gray-800 bg-[#0a0b08]">
          <Tooltip content="Open sidebar" placement="right">
            <Button
              isIconOnly
              size="sm"
              variant="flat"
              className="bg-gray-800 text-gray-400 hover:text-white"
              onPress={() => setIsSidebarOpen(true)}
            >
              <PanelLeft className="w-4 h-4" />
            </Button>
          </Tooltip>
        </div>
      )}
      
      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header with Connected Apps */}
        <div className="flex-shrink-0 p-4 border-b border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-semibold text-white">
              {activeSession?.title || 'BI Agent'}
            </h1>
            
            {/* Error Display */}
            {agentError && (
              <div className="flex items-center gap-2 px-3 py-1 bg-red-500/10 rounded-lg border border-red-500/20">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <span className="text-sm text-red-400">{agentError}</span>
                <button onClick={clearError} className="text-red-400 hover:text-red-300">
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
            
            {/* Connected Apps Circles */}
            <div className="flex items-center gap-2">
              {CONNECTED_APPS.filter(app => connectedApps.includes(app.id.toLowerCase())).map((app) => (
                <Tooltip key={app.id} content={app.name}>
                  <div 
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold cursor-pointer hover:scale-110 transition-transform"
                    style={{ backgroundColor: app.color }}
                  >
                    {app.name.charAt(0)}
                  </div>
                </Tooltip>
              ))}
              {connectedApps.length === 0 && (
                <span className="text-xs text-gray-500">No apps connected</span>
              )}
            </div>
          </div>
          
          {/* Uploaded Documents Button */}
          {files.length > 0 && (
            <Button
              size="sm"
              variant="flat"
              className="bg-gray-800 text-white"
              startContent={<FileText className="w-4 h-4" />}
              onPress={() => setShowDocuments(!showDocuments)}
            >
              {files.length} Documents
            </Button>
          )}
        </div>
        
        {/* Documents Panel */}
        <AnimatePresence>
          {showDocuments && activeSession && files.length > 0 && (
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: 'auto' }}
              exit={{ height: 0 }}
              className="flex-shrink-0 border-b border-gray-800 overflow-hidden"
            >
              <div className="p-4 bg-gray-900/50">
                <div className="flex flex-wrap gap-2">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center gap-2 px-3 py-2 bg-gray-800 rounded-lg"
                    >
                      <FileText className="w-4 h-4 text-[#E93841]" />
                      <span className="text-sm text-white">{file.file_name}</span>
                      <span className="text-xs text-gray-500">
                        ({(file.file_size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Chat Messages - This is the only scrollable area */}
        <ScrollShadow className="flex-1 overflow-y-auto p-6">
          {!activeSession ? (
            // Welcome State
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#E93841] to-[#c42d35] flex items-center justify-center mb-6">
                <BarChart3 className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Business Intelligence Agent</h2>
              <p className="text-gray-400 max-w-md mb-8">
                Upload documents, analyze data, and get AI-powered insights powered by Gemini 2.0 Flash.
              </p>
              
              {/* Pending Files Display */}
              {pendingFiles.length > 0 && (
                <div className="mb-6 p-4 bg-gray-800/50 rounded-xl border border-gray-700">
                  <p className="text-sm text-gray-400 mb-2">Files ready to upload:</p>
                  <div className="flex flex-wrap gap-2">
                    {pendingFiles.map((file, i) => (
                      <div key={i} className="flex items-center gap-2 px-2 py-1 bg-gray-700 rounded-lg text-xs">
                        <FileText className="w-3 h-3 text-[#E93841]" />
                        <span className="text-white">{file.name}</span>
                        <button onClick={() => setPendingFiles(prev => prev.filter((_, idx) => idx !== i))}>
                          <X className="w-3 h-3 text-gray-400 hover:text-red-400" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Quick Actions */}
              <div className="flex flex-wrap gap-3 justify-center mb-8">
                <Button
                  className="bg-[#E93841] text-white"
                  startContent={<Plus className="w-4 h-4" />}
                  onPress={onOpen}
                >
                  New Project
                </Button>
                <label>
                  <Button
                    as="span"
                    variant="bordered"
                    className="border-gray-700 text-white cursor-pointer"
                    startContent={<Upload className="w-4 h-4" />}
                  >
                    Upload Document
                  </Button>
                  <input
                    type="file"
                    className="hidden"
                    accept=".csv,.json,.pdf,.xls,.xlsx,.txt"
                    onChange={(e) => {
                      if (e.target.files) {
                        onDrop(Array.from(e.target.files));
                      }
                    }}
                    multiple
                  />
                </label>
              </div>
              
              {/* Sample Prompts */}
              <div className="grid grid-cols-2 gap-3 max-w-xl">
                {[
                  { icon: TrendingUp, text: 'Analyze revenue trends' },
                  { icon: PieChart, text: 'Compare market segments' },
                  { icon: BarChart3, text: 'Show sales by region' },
                  { icon: Sparkles, text: 'Generate monthly report' },
                ].map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => setInputValue(prompt.text)}
                    className="flex items-center gap-3 p-4 rounded-xl bg-gray-800/50 hover:bg-gray-800 border border-gray-700 hover:border-[#E93841]/50 transition-all text-left"
                  >
                    <prompt.icon className="w-5 h-5 text-[#E93841]" />
                    <span className="text-sm text-gray-300">{prompt.text}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            // Chat Messages
            <div className="space-y-6">
              {messages.map((message) => (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[80%] ${message.role === 'user' ? 'order-2' : ''}`}>
                    <div
                      className={`rounded-2xl px-4 py-3 ${
                        message.role === 'user'
                          ? 'bg-[#E93841] text-white'
                          : 'bg-gray-800 text-gray-200'
                      }`}
                    >
                      {message.role === 'assistant' ? (
                        <div 
                          className="prose prose-invert prose-sm max-w-none"
                          dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }}
                        />
                      ) : (
                        <p className="whitespace-pre-wrap">{message.content}</p>
                      )}
                    </div>
                    
                    {/* Metadata */}
                    {message.metadata?.tokens_used && (
                      <p className="text-xs text-gray-600 mt-1">
                        {message.metadata.tokens_used} tokens · {message.metadata.latency_ms}ms
                      </p>
                    )}
                    
                    <p className="text-xs text-gray-500 mt-1">
                      {new Date(message.created_at).toLocaleTimeString()}
                    </p>
                  </div>
                </motion.div>
              ))}
              
              {/* Processing indicator */}
              {isProcessing && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="my-4"
                >
                  <AILoadingState />
                </motion.div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollShadow>
        
        {/* Input Area - Fixed at bottom */}
        <div className="flex-shrink-0 p-4 border-t border-gray-800">
          <div className="max-w-4xl mx-auto">
            <div className="relative flex flex-col rounded-xl bg-gray-800/50 border border-gray-700 focus-within:border-[#E93841]/50 transition-colors">
              {/* Pending files preview when no active session */}
              {pendingFiles.length > 0 && !activeSession && (
                <div className="p-3 border-b border-gray-700 flex flex-wrap gap-2">
                  {pendingFiles.map((file, i) => (
                    <div key={i} className="flex items-center gap-2 px-2 py-1 bg-gray-700 rounded-lg text-xs">
                      <FileText className="w-3 h-3 text-[#E93841]" />
                      <span className="text-white">{file.name}</span>
                      <button onClick={() => setPendingFiles(prev => prev.filter((_, idx) => idx !== i))}>
                        <X className="w-3 h-3 text-gray-400 hover:text-red-400" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              
              <textarea
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask about your data..."
                className="w-full px-4 py-3 bg-transparent text-white placeholder:text-gray-500 resize-none focus:outline-none min-h-[52px] max-h-[200px]"
                rows={1}
              />
              
              <div className="flex items-center justify-between px-3 pb-3">
                <div className="flex items-center gap-2">
                  <label className="p-2 rounded-lg bg-gray-700 hover:bg-gray-600 cursor-pointer transition-colors">
                    <input
                      type="file"
                      className="hidden"
                      accept=".csv,.json,.pdf,.xls,.xlsx,.txt"
                      onChange={(e) => {
                        if (e.target.files) {
                          onDrop(Array.from(e.target.files));
                        }
                      }}
                      multiple
                    />
                    <Paperclip className="w-4 h-4 text-gray-400" />
                  </label>
                  
                  <button className="p-2 rounded-lg bg-gray-700 hover:bg-gray-600 transition-colors">
                    <Globe className="w-4 h-4 text-gray-400" />
                  </button>
                </div>
                
                <Button
                  isIconOnly
                  size="sm"
                  className={inputValue.trim() ? 'bg-[#E93841] text-white' : 'bg-gray-700 text-gray-400'}
                  onPress={handleSend}
                  isDisabled={!inputValue.trim() || isProcessing}
                  isLoading={isProcessing}
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* New Project Modal */}
      <Modal isOpen={isOpen} onOpenChange={onOpenChange}>
        <ModalContent className="bg-[#0d0e0a] border border-gray-800">
          {(onClose) => (
            <>
              <ModalHeader className="text-white">Create New Project</ModalHeader>
              <ModalBody>
                <Input
                  label="Project Name"
                  placeholder="e.g., Q1 Revenue Analysis"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleCreateSession();
                    }
                  }}
                  variant="bordered"
                  classNames={{
                    input: 'text-white',
                    inputWrapper: 'border-gray-700 hover:border-gray-600 data-[focus=true]:border-[#E93841]',
                  }}
                />
                <p className="text-xs text-gray-500 mt-2">
                  Projects are saved to your account and persist across sessions.
                </p>
              </ModalBody>
              <ModalFooter>
                <Button variant="light" onPress={onClose}>
                  Cancel
                </Button>
                <Button 
                  className="bg-[#E93841] text-white"
                  onPress={handleCreateSession}
                  isDisabled={!newProjectName.trim() || isProcessing}
                  isLoading={isProcessing}
                >
                  Create Project
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}

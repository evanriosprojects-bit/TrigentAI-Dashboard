import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// ============ Types ============

export interface BuilderProject {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  files: Record<string, string>; // path -> content
  framework: 'react' | 'nextjs' | 'html' | 'vue';
  dependencies: Record<string, string>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  originalContent?: string; // Original prompt before auto-enhance
  timestamp: string;
  model?: string;
  files?: Array<{ path: string; content: string; action: 'create' | 'update' | 'delete' }>;
  isStreaming?: boolean;
}

export interface ChatSession {
  id: string;
  projectId: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
  model?: string;
}

export type PreviewMode = 'preview' | 'code' | 'split';
export type ChatMode = 'build' | 'ask' | 'agent';
export type BuilderView = 'chat' | 'sessions' | 'files' | 'settings';

export interface ModelConfig {
  provider: string;
  name: string;
  displayName: string;
  apiName: string;
  enabled: boolean;
  contextWindow: number;
  maxOutputTokens: number;
  dollarSigns: number;
  tag?: string;
}

export interface ProviderConfig {
  id: string;
  displayName: string;
  hasFreeTier: boolean;
  secondary: boolean;
  enabled: boolean;
  models: ModelConfig[];
}

export interface TokenCount {
  inputTokens: number;
  messageHistoryTokens: number;
  codebaseTokens: number;
  systemPromptTokens: number;
  contextWindow: number;
  totalTokens: number;
  percentage: number;
}

// ============ Store ============

export interface BuilderState {
  // Projects
  projects: BuilderProject[];
  selectedProjectId: string | null;
  
  // Chat
  sessions: ChatSession[];
  selectedSessionId: string | null;
  chatMode: ChatMode;
  isStreaming: boolean;
  inputValue: string;
  
  // UI State
  previewMode: PreviewMode;
  sidebarView: BuilderView;
  isSidebarCollapsed: boolean;
  isPreviewOpen: boolean;
  selectedFile: string | null;
  consoleEntries: Array<{ type: 'log' | 'error' | 'warn'; message: string; timestamp: string }>;
  
  // Model
  selectedModel: ModelConfig | null;
  availableModels: ModelConfig[];
  providers: ProviderConfig[];
  tokenCount: TokenCount;
  showTokenBar: boolean;

  // Auto-enhance
  autoEnhance: boolean;

  // Actions - Projects
  createProject: (name: string, framework?: BuilderProject['framework']) => BuilderProject;
  deleteProject: (id: string) => void;
  updateProjectFiles: (projectId: string, files: Record<string, string>) => void;
  
  // Actions - Sessions
  createSession: (projectId: string, title?: string) => ChatSession;
  newChat: (projectId: string) => ChatSession | null;
  deleteSession: (id: string) => void;
  selectSession: (id: string) => void;
  
  // Actions - Messages
  addMessage: (sessionId: string, message: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  updateLastMessage: (sessionId: string, content: string) => void;
  setStreamingMessage: (sessionId: string, content: string, model?: string) => void;
  finalizeStreamingMessage: (sessionId: string, files?: ChatMessage['files']) => void;
  
  // Actions - UI
  setPreviewMode: (mode: PreviewMode) => void;
  setSidebarView: (view: BuilderView) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setPreviewOpen: (open: boolean) => void;
  setSelectedFile: (file: string | null) => void;
  setInputValue: (value: string) => void;
  setChatMode: (mode: ChatMode) => void;
  setIsStreaming: (streaming: boolean) => void;
  addConsoleEntry: (entry: Omit<BuilderState['consoleEntries'][0], 'timestamp'>) => void;
  clearConsole: () => void;
  
  // Actions - Model
  setSelectedModel: (model: ModelConfig) => void;
  setAvailableModels: (models: ModelConfig[]) => void;
  setProviders: (providers: ProviderConfig[]) => void;
  setTokenCount: (count: TokenCount) => void;
  setShowTokenBar: (show: boolean) => void;
  setAutoEnhance: (enabled: boolean) => void;
}

const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

export const useBuilderStore = create<BuilderState>()(
  persist(
    (set, get) => ({
      // Initial state
      projects: [],
      selectedProjectId: null,
      sessions: [],
      selectedSessionId: null,
      chatMode: 'build',
      isStreaming: false,
      inputValue: '',
      previewMode: 'preview',
      sidebarView: 'chat',
      isSidebarCollapsed: false,
      isPreviewOpen: true,
      selectedFile: null,
      consoleEntries: [],
      selectedModel: null,
      availableModels: [],
      providers: [],
      tokenCount: { inputTokens: 0, messageHistoryTokens: 0, codebaseTokens: 0, systemPromptTokens: 0, contextWindow: 128000, totalTokens: 0, percentage: 0 },
      showTokenBar: false,
      autoEnhance: true,

      // Project actions
      createProject: (name, framework = 'react') => {
        const project: BuilderProject = {
          id: generateId(),
          name,
          description: '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          framework,
          files: {
            'src/App.tsx': `export default function App() {\n  return (\n    <div className="min-h-screen flex items-center justify-center bg-gray-950 text-white">\n      <h1 className="text-4xl font-bold">Welcome to ${name}</h1>\n    </div>\n  );\n}`,
            'src/index.css': `@tailwind base;\n@tailwind components;\n@tailwind utilities;\n`,
            'package.json': JSON.stringify({ name: name.toLowerCase().replace(/\s+/g, '-'), version: '0.1.0', dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0' } }, null, 2),
          },
          dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0' },
        };
        set((state) => ({
          projects: [...state.projects, project],
          selectedProjectId: project.id,
        }));

        // Auto-create first session
        const session = get().createSession(project.id, 'New Chat');
        return project;
      },

      deleteProject: (id) => {
        set((state) => ({
          projects: state.projects.filter((p) => p.id !== id),
          sessions: state.sessions.filter((s) => s.projectId !== id),
          selectedProjectId: state.selectedProjectId === id ? null : state.selectedProjectId,
        }));
      },

      updateProjectFiles: (projectId, files) => {
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === projectId
              ? { ...p, files: { ...p.files, ...files }, updatedAt: new Date().toISOString() }
              : p
          ),
        }));
      },

      // Session actions
      createSession: (projectId, title = 'New Chat') => {
        const session: ChatSession = {
          id: generateId(),
          projectId,
          title,
          messages: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        set((state) => ({
          sessions: [...state.sessions, session],
          selectedSessionId: session.id,
          inputValue: '',
        }));
        return session;
      },

      // Smart new chat: checks if already on empty session, resets preview
      newChat: (projectId) => {
        const state = get();
        // Check if we're already on an empty new chat session for this project
        const currentSession = state.sessions.find((s) => s.id === state.selectedSessionId);
        if (
          currentSession &&
          currentSession.projectId === projectId &&
          currentSession.messages.length === 0
        ) {
          // Already on an empty chat — just reset input, don't create duplicate
          set({ inputValue: '' });
          return null;
        }
        // Otherwise create a fresh session
        const session = get().createSession(projectId, 'New Chat');
        return session;
      },

      deleteSession: (id) => {
        set((state) => {
          const filtered = state.sessions.filter((s) => s.id !== id);
          return {
            sessions: filtered,
            selectedSessionId: state.selectedSessionId === id
              ? filtered[filtered.length - 1]?.id || null
              : state.selectedSessionId,
          };
        });
      },

      selectSession: (id) => {
        const session = get().sessions.find((s) => s.id === id);
        if (session) {
          set({
            selectedSessionId: id,
            selectedProjectId: session.projectId,
            inputValue: '',
            previewMode: 'preview',
          });
        }
      },

      // Message actions
      addMessage: (sessionId, message) => {
        const id = generateId();
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  messages: [...s.messages, { ...message, id, timestamp: new Date().toISOString() }],
                  updatedAt: new Date().toISOString(),
                  // Update title from first user message
                  title: s.messages.length === 0 && message.role === 'user'
                    ? message.content.slice(0, 50) + (message.content.length > 50 ? '...' : '')
                    : s.title,
                }
              : s
          ),
        }));
      },

      updateLastMessage: (sessionId, content) => {
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  messages: s.messages.map((m, i) =>
                    i === s.messages.length - 1 ? { ...m, content } : m
                  ),
                }
              : s
          ),
        }));
      },

      setStreamingMessage: (sessionId, content, model) => {
        set((state) => {
          const session = state.sessions.find((s) => s.id === sessionId);
          if (!session) return state;

          const lastMsg = session.messages[session.messages.length - 1];
          if (lastMsg?.isStreaming) {
            // Update existing streaming message
            return {
              sessions: state.sessions.map((s) =>
                s.id === sessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m, i) =>
                        i === s.messages.length - 1 ? { ...m, content, model } : m
                      ),
                    }
                  : s
              ),
            };
          } else {
            // Create new streaming message
            return {
              isStreaming: true,
              sessions: state.sessions.map((s) =>
                s.id === sessionId
                  ? {
                      ...s,
                      messages: [
                        ...s.messages,
                        {
                          id: generateId(),
                          role: 'assistant' as const,
                          content,
                          timestamp: new Date().toISOString(),
                          isStreaming: true,
                          model,
                        },
                      ],
                    }
                  : s
              ),
            };
          }
        });
      },

      finalizeStreamingMessage: (sessionId, files) => {
        set((state) => ({
          isStreaming: false,
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.isStreaming ? { ...m, isStreaming: false, files } : m
                  ),
                  updatedAt: new Date().toISOString(),
                }
              : s
          ),
        }));
      },

      // UI actions
      setPreviewMode: (mode) => set({ previewMode: mode }),
      setSidebarView: (view) => set({ sidebarView: view }),
      setSidebarCollapsed: (collapsed) => set({ isSidebarCollapsed: collapsed }),
      setPreviewOpen: (open) => set({ isPreviewOpen: open }),
      setSelectedFile: (file) => set({ selectedFile: file }),
      setInputValue: (value) => set({ inputValue: value }),
      setChatMode: (mode) => set({ chatMode: mode }),
      setIsStreaming: (streaming) => set({ isStreaming: streaming }),
      addConsoleEntry: (entry) => {
        set((state) => ({
          consoleEntries: [...state.consoleEntries.slice(-99), { ...entry, timestamp: new Date().toISOString() }],
        }));
      },
      clearConsole: () => set({ consoleEntries: [] }),

      // Model actions
      setSelectedModel: (model) => set({ selectedModel: model }),
      setAvailableModels: (models) => {
        set({ availableModels: models });
        // Auto-select first enabled model if none selected
        const current = get().selectedModel;
        if (!current || !models.find((m) => m.name === current.name && m.enabled)) {
          const firstEnabled = models.find((m) => m.enabled);
          if (firstEnabled) set({ selectedModel: firstEnabled });
        }
      },
      setProviders: (providers) => set({ providers }),
      setTokenCount: (count) => set({ tokenCount: count }),
      setShowTokenBar: (show) => set({ showTokenBar: show }),
      setAutoEnhance: (enabled) => set({ autoEnhance: enabled }),
    }),
    {
      name: 'trigent-builder',
      partialize: (state) => ({
        projects: state.projects,
        selectedProjectId: state.selectedProjectId,
        sessions: state.sessions,
        selectedSessionId: state.selectedSessionId,
        selectedModel: state.selectedModel,
        previewMode: state.previewMode,
        chatMode: state.chatMode,
        autoEnhance: state.autoEnhance,
      }),
      merge: (persistedState: any, currentState: BuilderState) => ({
        ...currentState,
        ...persistedState,
        // Ensure autoEnhance defaults to true if missing from persisted data
        autoEnhance: persistedState?.autoEnhance ?? true,
      }),
    }
  )
);

/**
 * Google OAuth Service for TrigentAI
 * Handles OAuth flows for Google services (Gmail, Drive, Calendar, etc.)
 */

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
const GOOGLE_SCOPES = {
  gmail: [
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/gmail.labels',
  ],
  drive: [
    'https://www.googleapis.com/auth/drive.readonly',
    'https://www.googleapis.com/auth/drive.file',
  ],
  sheets: [
    'https://www.googleapis.com/auth/spreadsheets.readonly',
  ],
  calendar: [
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/calendar.events',
  ],
  photos: [
    'https://www.googleapis.com/auth/photoslibrary.readonly',
  ],
};

export type GoogleService = 'gmail' | 'drive' | 'sheets' | 'calendar' | 'photos';

interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
  scope: string;
}

interface GoogleUserInfo {
  id: string;
  email: string;
  name: string;
  picture?: string;
}

class GoogleOAuthService {
  private accessToken: string | null = null;
  private connectedServices: Set<GoogleService> = new Set();

  constructor() {
    // Load connected services from localStorage
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('google_connected_services');
      if (saved) {
        this.connectedServices = new Set(JSON.parse(saved));
      }
      this.accessToken = localStorage.getItem('google_access_token');
    }
  }

  /**
   * Initiate OAuth flow for a Google service
   */
  async connect(service: GoogleService): Promise<void> {
    const scopes = GOOGLE_SCOPES[service];
    if (!scopes) {
      throw new Error(`Unknown service: ${service}`);
    }

    // Build OAuth URL
    const redirectUri = `${window.location.origin}/auth/callback`;
    const state = JSON.stringify({ service, returnUrl: window.location.pathname });
    
    const params = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: ['openid', 'email', 'profile', ...scopes].join(' '),
      access_type: 'offline',
      prompt: 'consent',
      state: btoa(state),
    });

    // Redirect to Google OAuth
    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  /**
   * Handle OAuth callback
   */
  async handleCallback(code: string, state: string): Promise<{ service: GoogleService; success: boolean }> {
    try {
      const decodedState = JSON.parse(atob(state));
      const service = decodedState.service as GoogleService;

      // Exchange code for tokens (this would typically be done server-side)
      // For demo purposes, we'll simulate a successful connection
      this.connectedServices.add(service);
      this.saveConnectedServices();

      return { service, success: true };
    } catch (error) {
      console.error('OAuth callback error:', error);
      throw error;
    }
  }

  /**
   * Disconnect a Google service
   */
  disconnect(service: GoogleService): void {
    this.connectedServices.delete(service);
    this.saveConnectedServices();
  }

  /**
   * Check if a service is connected
   */
  isConnected(service: GoogleService): boolean {
    return this.connectedServices.has(service);
  }

  /**
   * Get all connected services
   */
  getConnectedServices(): GoogleService[] {
    return Array.from(this.connectedServices);
  }

  /**
   * Simulate fetching data from Google Drive
   */
  async fetchDriveFiles(): Promise<any[]> {
    if (!this.isConnected('drive')) {
      throw new Error('Google Drive not connected');
    }

    // Simulated Drive files
    return [
      { id: '1', name: 'Sales Report Q4 2025.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', modifiedTime: '2026-01-28' },
      { id: '2', name: 'Marketing Analysis.csv', mimeType: 'text/csv', modifiedTime: '2026-01-25' },
      { id: '3', name: 'Customer Data.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', modifiedTime: '2026-01-20' },
      { id: '4', name: 'Revenue Forecast.pdf', mimeType: 'application/pdf', modifiedTime: '2026-01-15' },
      { id: '5', name: 'Product Inventory.csv', mimeType: 'text/csv', modifiedTime: '2026-01-10' },
    ];
  }

  /**
   * Simulate fetching data from Google Sheets
   */
  async fetchSheets(): Promise<any[]> {
    if (!this.isConnected('sheets') && !this.isConnected('drive')) {
      throw new Error('Google Sheets not connected');
    }

    // Simulated Sheets
    return [
      { id: '1', name: 'Sales Dashboard 2026', rows: 1250, lastUpdated: '2026-01-30' },
      { id: '2', name: 'Customer Analytics', rows: 5420, lastUpdated: '2026-01-28' },
      { id: '3', name: 'Product Metrics', rows: 890, lastUpdated: '2026-01-25' },
      { id: '4', name: 'Marketing KPIs', rows: 320, lastUpdated: '2026-01-22' },
    ];
  }

  /**
   * Simulate fetching sheet data
   */
  async fetchSheetData(sheetId: string): Promise<any[]> {
    // Simulated sheet data
    return [
      { month: 'Jan', revenue: 45000, sales: 320, customers: 180 },
      { month: 'Feb', revenue: 52000, sales: 380, customers: 210 },
      { month: 'Mar', revenue: 48000, sales: 350, customers: 195 },
      { month: 'Apr', revenue: 61000, sales: 420, customers: 240 },
      { month: 'May', revenue: 58000, sales: 410, customers: 230 },
      { month: 'Jun', revenue: 67000, sales: 480, customers: 270 },
    ];
  }

  /**
   * Simulate fetching Gmail messages
   */
  async fetchEmails(): Promise<any[]> {
    if (!this.isConnected('gmail')) {
      throw new Error('Gmail not connected');
    }

    // Simulated emails
    return [
      { id: '1', subject: 'Q4 Sales Report Ready', from: 'sales@company.com', date: '2026-01-30' },
      { id: '2', subject: 'Marketing Campaign Results', from: 'marketing@company.com', date: '2026-01-29' },
      { id: '3', subject: 'Customer Feedback Summary', from: 'support@company.com', date: '2026-01-28' },
    ];
  }

  /**
   * Simulate fetching Calendar events
   */
  async fetchCalendarEvents(): Promise<any[]> {
    if (!this.isConnected('calendar')) {
      throw new Error('Google Calendar not connected');
    }

    // Simulated calendar events
    return [
      { id: '1', title: 'Q1 Strategy Meeting', date: '2026-02-05', time: '10:00 AM' },
      { id: '2', title: 'Sales Review', date: '2026-02-07', time: '2:00 PM' },
      { id: '3', title: 'Product Launch Planning', date: '2026-02-10', time: '11:00 AM' },
    ];
  }

  private saveConnectedServices(): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem('google_connected_services', JSON.stringify(Array.from(this.connectedServices)));
    }
  }
}

export const googleOAuthService = new GoogleOAuthService();

// app/api/sessions/route.ts
// Server-side API for agent sessions - bypasses RLS issues with service role

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Create admin client with service role (bypasses RLS)
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_SECRET_SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
);

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const agentType = searchParams.get('agentType') || 'BI';
    const sessionId = searchParams.get('sessionId');

    if (!userId) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 });
    }

    // If sessionId provided, get that specific session with messages
    if (sessionId) {
      const [sessionResult, messagesResult] = await Promise.all([
        supabaseAdmin
          .from('agent_sessions')
          .select('*')
          .eq('id', sessionId)
          .eq('user_id', userId)
          .single(),
        supabaseAdmin
          .from('chat_messages')
          .select('*')
          .eq('session_id', sessionId)
          .order('created_at', { ascending: true })
      ]);

      if (sessionResult.error) {
        console.error('Error fetching session:', sessionResult.error);
        return NextResponse.json({ error: 'Session not found' }, { status: 404 });
      }

      return NextResponse.json({
        session: sessionResult.data,
        messages: messagesResult.data || []
      });
    }

    // Get all sessions for user
    const { data: sessions, error } = await supabaseAdmin
      .from('agent_sessions')
      .select('*')
      .eq('user_id', userId)
      .eq('agent_type', agentType)
      .neq('status', 'deleted')
      .order('last_activity_at', { ascending: false });

    if (error) {
      console.error('Error fetching sessions:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ sessions: sessions || [] });
  } catch (error) {
    console.error('Sessions API error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, userId, agentType, sessionId, title, role, content, metadata } = body;

    if (!userId) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 });
    }

    if (action === 'createSession') {
      const { data: session, error } = await supabaseAdmin
        .from('agent_sessions')
        .insert({
          user_id: userId,
          agent_type: agentType || 'BI',
          title: title || `New ${agentType || 'BI'} Chat`,
          status: 'active',
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating session:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ session });
    }

    if (action === 'addMessage') {
      if (!sessionId || !role || !content) {
        return NextResponse.json({ error: 'sessionId, role, content required' }, { status: 400 });
      }

      // Insert message
      const { data: message, error: msgError } = await supabaseAdmin
        .from('chat_messages')
        .insert({
          session_id: sessionId,
          user_id: userId,
          role,
          content,
          metadata: metadata || {},
        })
        .select()
        .single();

      if (msgError) {
        console.error('Error adding message:', msgError);
        return NextResponse.json({ error: msgError.message }, { status: 500 });
      }

      // Update session last_activity_at and message_count
      await supabaseAdmin
        .from('agent_sessions')
        .update({ 
          last_activity_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', sessionId);

      // Increment message count using raw SQL via RPC or manually
      const { data: session } = await supabaseAdmin
        .from('agent_sessions')
        .select('message_count')
        .eq('id', sessionId)
        .single();
      
      if (session) {
        await supabaseAdmin
          .from('agent_sessions')
          .update({ message_count: (session.message_count || 0) + 1 })
          .eq('id', sessionId);
      }

      return NextResponse.json({ message });
    }

    if (action === 'updateTitle') {
      if (!sessionId || !title) {
        return NextResponse.json({ error: 'sessionId, title required' }, { status: 400 });
      }

      const { error } = await supabaseAdmin
        .from('agent_sessions')
        .update({ title, updated_at: new Date().toISOString() })
        .eq('id', sessionId)
        .eq('user_id', userId);

      if (error) {
        console.error('Error updating title:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true });
    }

    if (action === 'deleteSession') {
      if (!sessionId) {
        return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
      }

      const { error } = await supabaseAdmin
        .from('agent_sessions')
        .update({ status: 'deleted', updated_at: new Date().toISOString() })
        .eq('id', sessionId)
        .eq('user_id', userId);

      if (error) {
        console.error('Error deleting session:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('Sessions API error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

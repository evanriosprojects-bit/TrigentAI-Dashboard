// app/api/files/route.ts
// Server-side API for file uploads to Supabase Storage

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import * as XLSX from 'xlsx';

// Create admin client with service role (bypasses RLS)
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_SECRET_SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
);

const BUCKET_NAME = 'agent-files';

// Limits
const MAX_EXTRACTED_TEXT = 200_000; // 200KB stored in DB (was 50KB)
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB

// Gemini API for file summarization
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// Ensure bucket exists with 100MB limit
async function ensureBucketExists() {
  const { data: buckets } = await supabaseAdmin.storage.listBuckets();
  if (!buckets?.find(b => b.name === BUCKET_NAME)) {
    await supabaseAdmin.storage.createBucket(BUCKET_NAME, {
      public: false,
      fileSizeLimit: MAX_FILE_SIZE,
    });
  }
}

/**
 * Generate an AI summary of file content using Gemini.
 * Runs as fire-and-forget after upload to avoid blocking.
 */
async function generateAndStoreFileSummary(
  fileId: string,
  content: string,
  fileName: string,
  fileType: string
) {
  if (!GEMINI_API_KEY || !content || content.length < 100) return;

  try {
    // Use first 50KB for summary generation
    const sampleContent = content.substring(0, 50_000);
    const prompt = `Analyze this ${fileType} file named "${fileName}" and provide a concise summary in 3-5 bullet points covering:
- What type of data it contains
- Key columns/fields or topics
- Data range, size, or scope
- Any notable patterns or important information

File content (sample):
${sampleContent}

Respond with only the bullet points, no preamble.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 512, temperature: 0.3 },
        }),
        signal: AbortSignal.timeout(30_000),
      }
    );

    if (!response.ok) return;

    const data = await response.json();
    const summary = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!summary) return;

    await supabaseAdmin
      .from('user_files')
      .update({ file_summary: summary.trim() })
      .eq('id', fileId);

    console.log(`[Files API] Generated summary for file ${fileId}`);
  } catch (err) {
    console.error('[Files API] Failed to generate file summary:', err);
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const sessionId = searchParams.get('sessionId');
    const fileId = searchParams.get('fileId');

    // Fetch content of a specific file (server-side use)
    if (fileId) {
      const { data: file, error } = await supabaseAdmin
        .from('user_files')
        .select('id, file_name, file_type, file_size, storage_path, extracted_text, file_summary')
        .eq('id', fileId)
        .single();

      if (error || !file) {
        return NextResponse.json({ error: 'File not found' }, { status: 404 });
      }

      return NextResponse.json({ file });
    }

    if (!userId || !sessionId) {
      return NextResponse.json({ error: 'userId and sessionId required' }, { status: 400 });
    }

    // Get file records from database
    const { data: files, error } = await supabaseAdmin
      .from('user_files')
      .select('id, user_id, session_id, file_name, file_type, file_size, storage_path, processing_status, extracted_text, file_summary, metadata, created_at, updated_at')
      .eq('user_id', userId)
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching files:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Generate signed URLs
    const filesWithUrls = await Promise.all((files || []).map(async (file) => {
      const { data: signedUrl } = await supabaseAdmin.storage
        .from(BUCKET_NAME)
        .createSignedUrl(file.storage_path, 3600);

      return {
        ...file,
        downloadUrl: signedUrl?.signedUrl || null,
      };
    }));

    return NextResponse.json({ files: filesWithUrls });
  } catch (error) {
    console.error('Files API GET error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureBucketExists();

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const userId = formData.get('userId') as string;
    const sessionId = formData.get('sessionId') as string;

    if (!file || !userId || !sessionId) {
      return NextResponse.json({ error: 'file, userId, sessionId required' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB` },
        { status: 413 }
      );
    }

    console.log(`[Files API] Uploading file: ${file.name}, type: ${file.type}, size: ${file.size}`);

    // Read file content
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Extract text content based on file type
    let textContent = '';
    const fileName = file.name.toLowerCase();
    const mimeType = file.type.toLowerCase();

    // Text-based files decoded directly
    const isTextFile =
      mimeType.includes('text/') ||
      mimeType === 'application/json' ||
      mimeType === 'text/csv' ||
      mimeType === 'text/tab-separated-values' ||
      fileName.endsWith('.csv') ||
      fileName.endsWith('.tsv') ||
      fileName.endsWith('.json') ||
      fileName.endsWith('.txt') ||
      fileName.endsWith('.md') ||
      fileName.endsWith('.xml') ||
      fileName.endsWith('.log');

    if (isTextFile) {
      try {
        textContent = new TextDecoder('utf-8').decode(buffer);
        console.log(`[Files API] Extracted ${textContent.length} chars of text content`);
      } catch (decodeError) {
        console.error('[Files API] Error decoding text:', decodeError);
      }
    } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
      try {
        const workbook = XLSX.read(buffer, { type: 'buffer' });
        const sheetTexts: string[] = [];
        for (const sheetName of workbook.SheetNames) {
          const sheet = workbook.Sheets[sheetName];
          const csv = XLSX.utils.sheet_to_csv(sheet, { FS: ',', RS: '\n' });
          if (csv.trim()) {
            sheetTexts.push(`=== Sheet: ${sheetName} ===\n${csv}`);
          }
        }
        textContent = sheetTexts.join('\n\n');
        console.log(`[Files API] Parsed Excel: ${workbook.SheetNames.length} sheets, ${textContent.length} chars`);
      } catch (xlsxError) {
        console.error('[Files API] Error parsing Excel:', xlsxError);
        textContent = `[Excel file: ${file.name}. Parse failed. File size: ${file.size} bytes]`;
      }
    } else if (fileName.endsWith('.pdf')) {
      textContent = `[PDF file: ${file.name}. File size: ${file.size} bytes. Content requires PDF parsing.]`;
    } else if (fileName.endsWith('.doc') || fileName.endsWith('.docx')) {
      textContent = `[Word document: ${file.name}. File size: ${file.size} bytes.]`;
    } else if (fileName.endsWith('.ppt') || fileName.endsWith('.pptx')) {
      textContent = `[PowerPoint file: ${file.name}. File size: ${file.size} bytes.]`;
    }

    // Create storage path
    const timestamp = Date.now();
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const storagePath = `${userId}/${sessionId}/${timestamp}_${safeName}`;

    // Upload to Supabase Storage
    const { error: uploadError } = await supabaseAdmin.storage
      .from(BUCKET_NAME)
      .upload(storagePath, buffer, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });

    if (uploadError) {
      console.error('Error uploading file:', uploadError);
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    console.log(`[Files API] File uploaded to storage: ${storagePath}`);

    // Store up to 200KB in extracted_text (increased from 50KB)
    const storedText = textContent.substring(0, MAX_EXTRACTED_TEXT);

    // Create database record
    const { data: fileRecord, error: dbError } = await supabaseAdmin
      .from('user_files')
      .insert({
        user_id: userId,
        session_id: sessionId,
        file_name: file.name,
        file_type: file.type,
        file_size: file.size,
        storage_path: storagePath,
        processing_status: 'completed',
        extracted_text: storedText,
      })
      .select()
      .single();

    if (dbError) {
      console.error('Error creating file record:', dbError);
      await supabaseAdmin.storage.from(BUCKET_NAME).remove([storagePath]);
      return NextResponse.json({ error: dbError.message }, { status: 500 });
    }

    console.log(`[Files API] File record created: ${fileRecord.id}`);

    // Generate AI summary in background (non-blocking)
    generateAndStoreFileSummary(fileRecord.id, textContent, file.name, file.type).catch(() => {});

    // Return file metadata only — no large content in response.
    // The API route (/api/agent/bi) fetches content server-side using fileIds.
    return NextResponse.json({
      file: fileRecord,
      success: true,
      textLength: textContent.length,
    });
  } catch (error) {
    console.error('Files API POST error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const fileId = searchParams.get('fileId');
    const userId = searchParams.get('userId');

    if (!fileId || !userId) {
      return NextResponse.json({ error: 'fileId and userId required' }, { status: 400 });
    }

    // Get file record
    const { data: file, error: fetchError } = await supabaseAdmin
      .from('user_files')
      .select('storage_path')
      .eq('id', fileId)
      .eq('user_id', userId)
      .single();

    if (fetchError || !file) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    // Delete from storage
    await supabaseAdmin.storage.from(BUCKET_NAME).remove([file.storage_path]);

    // Delete database record
    const { error: deleteError } = await supabaseAdmin
      .from('user_files')
      .delete()
      .eq('id', fileId)
      .eq('user_id', userId);

    if (deleteError) {
      console.error('Error deleting file record:', deleteError);
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Files API DELETE error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

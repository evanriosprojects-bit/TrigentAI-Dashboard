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

// Ensure bucket exists
async function ensureBucketExists() {
  const { data: buckets } = await supabaseAdmin.storage.listBuckets();
  if (!buckets?.find(b => b.name === BUCKET_NAME)) {
    await supabaseAdmin.storage.createBucket(BUCKET_NAME, {
      public: false,
      fileSizeLimit: 10 * 1024 * 1024, // 10MB
    });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const sessionId = searchParams.get('sessionId');

    if (!userId || !sessionId) {
      return NextResponse.json({ error: 'userId and sessionId required' }, { status: 400 });
    }

    // Get file records from database
    const { data: files, error } = await supabaseAdmin
      .from('user_files')
      .select('*')
      .eq('user_id', userId)
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching files:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // For each file, get a signed URL if needed
    const filesWithUrls = await Promise.all((files || []).map(async (file) => {
      // Generate signed URL for download (valid for 1 hour)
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

    console.log(`[Files API] Uploading file: ${file.name}, type: ${file.type}, size: ${file.size}`);

    // Read file content
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    // Extract text content based on file type
    let textContent = '';
    const fileName = file.name.toLowerCase();
    const mimeType = file.type.toLowerCase();
    
    // Text-based files that can be decoded directly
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
      textContent = `[PDF file: ${file.name}. Content requires parsing. File size: ${file.size} bytes]`;
      console.log(`[Files API] PDF file detected, storing placeholder`);
    } else if (fileName.endsWith('.doc') || fileName.endsWith('.docx')) {
      textContent = `[Word document: ${file.name}. Content requires parsing. File size: ${file.size} bytes]`;
      console.log(`[Files API] Word document detected, storing placeholder`);
    } else if (fileName.endsWith('.ppt') || fileName.endsWith('.pptx')) {
      textContent = `[PowerPoint file: ${file.name}. Content requires parsing. File size: ${file.size} bytes]`;
      console.log(`[Files API] PowerPoint file detected, storing placeholder`);
    }

    // Create storage path
    const timestamp = Date.now();
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const storagePath = `${userId}/${sessionId}/${timestamp}_${safeName}`;

    // Upload to Supabase Storage
    const { error: uploadError } = await supabaseAdmin.storage
      .from(BUCKET_NAME)
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error('Error uploading file:', uploadError);
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    console.log(`[Files API] File uploaded to storage: ${storagePath}`);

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
        extracted_text: textContent.substring(0, 50000), // Limit stored text
      })
      .select()
      .single();

    if (dbError) {
      console.error('Error creating file record:', dbError);
      // Try to clean up uploaded file
      await supabaseAdmin.storage.from(BUCKET_NAME).remove([storagePath]);
      return NextResponse.json({ error: dbError.message }, { status: 500 });
    }

    console.log(`[Files API] File record created: ${fileRecord.id}, content length: ${textContent.length}`);

    // Cap content sent back to client to avoid massive payloads in chat requests.
    // The server-side route (api/agent/bi) will further truncate with smart summarization.
    const maxClientContent = 500_000; // ~125K tokens
    const clientContent = textContent.length > maxClientContent
      ? textContent.substring(0, maxClientContent) + `\n\n[... Content truncated at ${maxClientContent} characters. Full file (${textContent.length} chars) is stored in Supabase for server-side analysis.]`
      : textContent;

    return NextResponse.json({
      file: fileRecord,
      content: clientContent,
      success: true,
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

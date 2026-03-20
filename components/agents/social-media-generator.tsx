'use client';

import { useState, useEffect } from 'react';
import { Card, CardBody, Button, Textarea, Chip, Switch } from '@heroui/react';
import { Sparkles, Wand2, Image as ImageIcon, Copy, Download, Share2, Check, History, Trash2 } from 'lucide-react';
import { googleAIService } from '@/lib/google-ai-service';
import { localDB } from '@/lib/local-storage';
import { useAuthStore } from '@/lib/store';

export function SocialMediaGenerator() {
  const [userPrompt, setUserPrompt] = useState('');
  const [enhancedPrompt, setEnhancedPrompt] = useState('');
  const [autoEnhance, setAutoEnhance] = useState(true);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedContent, setGeneratedContent] = useState<any>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [recentPosts, setRecentPosts] = useState<any[]>([]);
  const { user } = useAuthStore();

  useEffect(() => {
    loadRecentPosts();
  }, [user]);

  const loadRecentPosts = async () => {
    if (user) {
      const posts = await localDB.getSocialPosts(user.id);
      setRecentPosts(posts.slice(0, 5)); // Show last 5 posts
    }
  };

  const enhancePrompt = async () => {
    if (!userPrompt.trim()) return;
    
    setIsEnhancing(true);
    try {
      const enhanced = await googleAIService.generateText(
        `You are a social media expert. Enhance this user prompt to create engaging social media content with visual impact:

User's idea: "${userPrompt}"

Create an enhanced prompt that will generate:
1. A compelling post caption with emojis
2. A clear, visually stunning image description
3. Relevant hashtags

Keep it concise but impactful. Return ONLY the enhanced prompt, no explanations.`
      );
      setEnhancedPrompt(enhanced.trim());
    } catch (error) {
      console.error('Prompt enhancement error:', error);
      setEnhancedPrompt(userPrompt);
    } finally {
      setIsEnhancing(false);
    }
  };

  const generateContent = async () => {
    const promptToUse = enhancedPrompt || userPrompt;
    if (!promptToUse.trim()) return;

    setIsGenerating(true);
    setGeneratedContent(null);

    try {
      const result = await googleAIService.generateSocialMediaContent(
        'instagram',
        promptToUse,
        'professional',
        3
      );

      // Convert base64 images to data URLs
      const imageDataUrls = result.images.map(img => 
        `data:${img.mimeType};base64,${img.data}`
      );

      setGeneratedContent({
        caption: result.caption,
        hashtags: result.hashtags,
        images: imageDataUrls,
        topic: promptToUse
      });
      setSelectedImageIndex(0);

      // Save to database
      await localDB.createSocialPost({
        user_id: user?.id,
        topic: promptToUse,
        text: result.caption,
        image_url: imageDataUrls[0],
        description: `AI-generated social media post`,
        hashtags: result.hashtags
      });

      // Reload recent posts
      await loadRecentPosts();

    } catch (error) {
      console.error('Content generation error:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = () => {
    if (!generatedContent) return;
    
    const fullText = `${generatedContent.caption}\n\n${generatedContent.hashtags.map((tag: string) => tag.startsWith('#') ? tag : `#${tag}`).join(' ')}`;
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadImage = () => {
    if (!generatedContent?.images[selectedImageIndex]) return;
    
    const link = document.createElement('a');
    link.href = generatedContent.images[selectedImageIndex];
    link.download = `social-post-${Date.now()}.png`;
    link.click();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">
            AI Social Media Generator
          </h2>
          <p className="text-sm sm:text-base text-gray-400">
            Create stunning posts with AI-powered captions and images
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Switch 
            isSelected={autoEnhance}
            onValueChange={setAutoEnhance}
            size="sm"
            classNames={{
              wrapper: "group-data-[selected=true]:bg-[#25C6F7]"
            }}
          />
          <span className="text-sm text-gray-400 hidden sm:inline">Auto-enhance</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Input Section */}
        <Card className="bg-[#0a0b08] border border-[#25C6F7]/20">
          <CardBody className="p-4 sm:p-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-base sm:text-lg font-semibold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-[#25C6F7]" />
                  Your Idea
                </h3>
                {autoEnhance && (
                  <Chip size="sm" className="bg-[#25C6F7]/10 text-[#25C6F7] text-xs">
                    AI Enhanced
                  </Chip>
                )}
              </div>

              <Textarea
                placeholder="Describe your post idea... e.g., 'Celebrating our team's success with innovative AI solutions'"
                value={userPrompt}
                onChange={(e) => setUserPrompt(e.target.value)}
                minRows={4}
                maxRows={8}
                classNames={{
                  input: "text-white placeholder:text-gray-500 text-sm sm:text-base",
                  inputWrapper: "bg-black/40 border-[#25C6F7]/30 hover:border-[#25C6F7]/50 data-[hover=true]:bg-black/50"
                }}
              />

              {!autoEnhance && (
                <Button
                  size="sm"
                  variant="flat"
                  className="w-full bg-[#25C6F7]/10 text-[#25C6F7] hover:bg-[#25C6F7]/20"
                  onClick={enhancePrompt}
                  isLoading={isEnhancing}
                  startContent={<Wand2 className="w-4 h-4" />}
                >
                  {isEnhancing ? 'Enhancing...' : 'Enhance with AI'}
                </Button>
              )}

              {enhancedPrompt && (
                <div className="p-3 sm:p-4 bg-[#25C6F7]/5 border border-[#25C6F7]/20 rounded-lg">
                  <p className="text-xs text-[#25C6F7] mb-2 font-medium">AI Enhanced Version:</p>
                  <p className="text-xs sm:text-sm text-gray-300">{enhancedPrompt}</p>
                </div>
              )}

              <Button
                size="lg"
                className="w-full bg-gradient-to-r from-[#25C6F7] to-[#1ab4e0] text-white font-semibold text-sm sm:text-base h-12 sm:h-14"
                onClick={async () => {
                  if (autoEnhance && !enhancedPrompt) {
                    await enhancePrompt();
                    setTimeout(generateContent, 500);
                  } else {
                    generateContent();
                  }
                }}
                isLoading={isGenerating || isEnhancing}
                disabled={!userPrompt.trim()}
                startContent={!isGenerating && !isEnhancing && <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />}
              >
                {isEnhancing ? 'Enhancing Prompt...' : isGenerating ? 'Generating Content...' : 'Generate Post'}
              </Button>
            </div>
          </CardBody>
        </Card>

        {/* Preview Section */}
        <Card className="bg-[#0a0b08] border border-[#25C6F7]/20">
          <CardBody className="p-4 sm:p-6">
            {generatedContent ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-base sm:text-lg font-semibold text-white flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5 text-[#25C6F7]" />
                    Generated Content
                  </h3>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="flat"
                      isIconOnly
                      className="bg-[#25C6F7]/10 text-[#25C6F7] hover:bg-[#25C6F7]/20"
                      onClick={copyToClipboard}
                    >
                      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </Button>
                    <Button
                      size="sm"
                      variant="flat"
                      isIconOnly
                      className="bg-[#25C6F7]/10 text-[#25C6F7] hover:bg-[#25C6F7]/20"
                      onClick={downloadImage}
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {/* Image Selection */}
                <div className="space-y-3">
                  <div className="aspect-square w-full bg-black/40 rounded-lg overflow-hidden border-2 border-[#25C6F7]/30">
                    <img
                      src={generatedContent.images[selectedImageIndex]}
                      alt="Generated social media post"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Image Thumbnails */}
                  {generatedContent.images.length > 1 && (
                    <div className="grid grid-cols-3 gap-2">
                      {generatedContent.images.map((img: string, index: number) => (
                        <button
                          key={index}
                          onClick={() => setSelectedImageIndex(index)}
                          className={`aspect-square rounded-lg overflow-hidden transition-all ${
                            selectedImageIndex === index
                              ? 'ring-2 ring-[#25C6F7] ring-offset-2 ring-offset-[#060703]'
                              : 'opacity-60 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={img}
                            alt={`Option ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Caption */}
                <div className="p-3 sm:p-4 bg-black/40 rounded-lg border border-[#25C6F7]/20">
                  <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                    {generatedContent.caption}
                  </p>
                </div>

                {/* Hashtags */}
                <div className="flex flex-wrap gap-2">
                  {generatedContent.hashtags.map((tag: string, index: number) => (
                    <Chip
                      key={index}
                      size="sm"
                      className="bg-[#25C6F7]/10 text-[#25C6F7] text-xs"
                    >
                      {tag.startsWith('#') ? tag : `#${tag}`}
                    </Chip>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-center p-6">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#25C6F7]/10 flex items-center justify-center mb-4">
                  <Sparkles className="w-8 h-8 sm:w-10 sm:h-10 text-[#25C6F7]" />
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-white mb-2">
                  Ready to Create
                </h3>
                <p className="text-xs sm:text-sm text-gray-400 max-w-xs">
                  Enter your idea and generate stunning social media content with AI
                </p>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Generation Status */}
      {(isGenerating || isEnhancing) && (
        <Card className="bg-[#25C6F7]/5 border border-[#25C6F7]/20">
          <CardBody className="p-4">
            <div className="flex items-center gap-3">
              <div className="animate-spin rounded-full h-5 w-5 border-2 border-[#25C6F7] border-t-transparent"></div>
              <div>
                <p className="text-sm font-medium text-white">
                  {isEnhancing ? 'Enhancing your prompt...' : 'Generating your content...'}
                </p>
                <p className="text-xs text-gray-400">
                  {isEnhancing ? 'Making it more engaging' : 'Creating caption and 3 image variations'}
                </p>
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Recent Generations */}
      {recentPosts.length > 0 && (
        <Card className="bg-[#0a0b08] border border-[#25C6F7]/20">
          <CardBody className="p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base sm:text-lg font-semibold text-white flex items-center gap-2">
                <History className="w-4 h-4 sm:w-5 sm:h-5 text-[#25C6F7]" />
                Recent Generations
              </h3>
              <Chip size="sm" className="bg-[#25C6F7]/10 text-[#25C6F7]">
                {recentPosts.length}
              </Chip>
            </div>

            <div className="space-y-3">
              {recentPosts.map((post) => (
                <div
                  key={post.id}
                  className="p-3 bg-black/40 rounded-lg border border-[#25C6F7]/10 hover:border-[#25C6F7]/30 transition-colors"
                >
                  <div className="flex gap-3">
                    {post.image_url && (
                      <img
                        src={post.image_url}
                        alt={post.topic}
                        className="w-16 h-16 sm:w-20 sm:h-20 object-cover rounded-lg flex-shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm text-gray-300 line-clamp-2 mb-2">
                        {post.text}
                      </p>
                      <div className="flex flex-wrap gap-1 mb-2">
                        {post.hashtags?.slice(0, 3).map((tag: string, index: number) => (
                          <Chip key={index} size="sm" className="bg-[#25C6F7]/10 text-[#25C6F7] text-xs">
                            {tag}
                          </Chip>
                        ))}
                      </div>
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-gray-500">
                          {new Date(post.created_at).toLocaleDateString()}
                        </p>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="flat"
                            isIconOnly
                            className="bg-[#25C6F7]/10 text-[#25C6F7] hover:bg-[#25C6F7]/20 min-w-unit-8 h-unit-8"
                            onClick={() => {
                              navigator.clipboard.writeText(post.text);
                              setCopied(true);
                              setTimeout(() => setCopied(false), 2000);
                            }}
                          >
                            <Copy className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="flat"
                            isIconOnly
                            className="bg-red-500/10 text-red-400 hover:bg-red-500/20 min-w-unit-8 h-unit-8"
                            onClick={async () => {
                              // Delete post logic
                              setRecentPosts(prev => prev.filter(p => p.id !== post.id));
                            }}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}

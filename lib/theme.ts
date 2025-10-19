// Agent Theme Colors
export const agentThemes = {
  bi: {
    primary: 'from-[#E93841] to-[#d42834]',
    secondary: 'from-[#E93841]/20 to-[#d42834]/20',
    accent: 'bg-[#E93841]',
    text: 'text-[#E93841]',
    icon: 'text-[#E93841]',
    border: 'border-[#E93841]/20',
    background: 'bg-[#E93841]/5',
    dark: {
      primary: 'from-[#E93841] to-[#ff4550]',
      secondary: 'from-[#E93841]/30 to-[#ff4550]/30',
      accent: 'bg-[#E93841]',
      text: 'text-[#ff5560]',
      icon: 'text-[#ff5560]',
      border: 'border-[#E93841]/30',
      background: 'bg-[#E93841]/10'
    }
  },
  ai: {
    primary: 'from-[#25C6F7] to-[#1ab4e0]',
    secondary: 'from-[#25C6F7]/20 to-[#1ab4e0]/20',
    accent: 'bg-[#25C6F7]',
    text: 'text-[#25C6F7]',
    icon: 'text-[#25C6F7]',
    border: 'border-[#25C6F7]/20',
    background: 'bg-[#25C6F7]/5',
    dark: {
      primary: 'from-[#25C6F7] to-[#3dd4ff]',
      secondary: 'from-[#25C6F7]/30 to-[#3dd4ff]/30',
      accent: 'bg-[#25C6F7]',
      text: 'text-[#3dd4ff]',
      icon: 'text-[#3dd4ff]',
      border: 'border-[#25C6F7]/30',
      background: 'bg-[#25C6F7]/10'
    }
  },
  gx: {
    primary: 'from-[#92DE6D] to-[#7dc959]',
    secondary: 'from-[#92DE6D]/20 to-[#7dc959]/20',
    accent: 'bg-[#92DE6D]',
    text: 'text-[#92DE6D]',
    icon: 'text-[#92DE6D]',
    border: 'border-[#92DE6D]/20',
    background: 'bg-[#92DE6D]/5',
    dark: {
      primary: 'from-[#92DE6D] to-[#a5e87d]',
      secondary: 'from-[#92DE6D]/30 to-[#a5e87d]/30',
      accent: 'bg-[#92DE6D]',
      text: 'text-[#a5e87d]',
      icon: 'text-[#a5e87d]',
      border: 'border-[#92DE6D]/30',
      background: 'bg-[#92DE6D]/10'
    }
  }
};

export type AgentType = keyof typeof agentThemes;

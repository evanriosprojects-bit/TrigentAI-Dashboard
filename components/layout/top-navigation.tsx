'use client';

import { useState } from 'react';
import { 
  Button, 
  Avatar, 
  Dropdown, 
  DropdownTrigger, 
  DropdownMenu, 
  DropdownItem,
  DropdownSection,
  Badge,
  Switch,
  Divider,
  Chip,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Input
} from '@heroui/react';
import { 
  Bell, 
  Sun, 
  Moon, 
  LogOut, 
  User, 
  Settings,
  Crown,
  Clock,
  Menu,
  Palette,
  HelpCircle,
  Gift,
  Download,
  Sparkles,
  ExternalLink,
  ArrowRightLeft,
  ChevronRight,
  Plus,
  Check,
  Building2
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuthStore, useAppStore } from '@/lib/store';
import { useOnboardingStore } from '@/lib/onboarding-store';
import { useSupabaseAuth } from '@/lib/hooks/use-supabase-auth';

export function TopNavigation() {
  const [notifications] = useState([
    { id: '1', message: 'New report generated', time: '2 min ago' },
    { id: '2', message: 'Automation completed', time: '5 min ago' },
  ]);
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const { theme, setTheme } = useTheme();
  const { user, logout, workspaces, currentWorkspace, setCurrentWorkspace, addWorkspace } = useAuthStore();
  const { sidebarCollapsed, setSidebarCollapsed, setActiveAgent } = useAppStore();
  const { resetOnboarding } = useOnboardingStore();
  const { signOut } = useSupabaseAuth();
  const { isTrialExpired, getTrialDaysLeft } = useAuthStore();

  const trialDaysLeft = getTrialDaysLeft();
  const isExpired = isTrialExpired();
  const isTrialUser = user?.subscription?.type === 'trial';

  const handleLogout = async () => {
    try {
      // Clear onboarding state
      resetOnboarding();
      // Clear auth store
      logout();
      // Sign out from Supabase (this also redirects)
      await signOut();
    } catch (error) {
      console.error('Logout error:', error);
      // Force redirect even if signOut fails
      window.location.href = '/';
    }
  };

  const handleNavigate = (page: string) => {
    setActiveAgent(page);
  };

  return (
    <header className="bg-white dark:bg-[#060703] border-b border-gray-200 dark:border-gray-700/50 px-3 sm:px-4 md:px-6 py-3 md:py-4 h-[60px] md:h-[68px] flex items-center">
      <div className="flex items-center justify-between w-full">
        {/* Left side - mobile menu + workspace selector */}
        <div className="flex items-center space-x-2 sm:space-x-4">
          {/* Mobile menu toggle */}
          <Button
            isIconOnly
            variant="light"
            size="sm"
            className="md:hidden"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          >
            <Menu className="w-5 h-5" />
          </Button>
          
          <div className="hidden lg:block">
            <h1 className="text-lg md:text-xl font-medium text-gray-700 dark:text-gray-300">
              Welcome back, {user?.name || 'User'}
            </h1>
          </div>
        </div>

        {/* Right side - actions */}
        <div className="flex items-center space-x-1 sm:space-x-2 md:space-x-4">
          {/* Trial Status Badge - Hidden on very small screens */}
          {isTrialUser && (
            <div className="hidden sm:flex items-center space-x-2">
              {!isExpired ? (
                <Badge 
                  content={trialDaysLeft}
                  color="warning"
                  size="sm"
                  showOutline={false}
                >
                  <Button
                    variant="flat"
                    color="warning"
                    size="sm"
                    startContent={<Clock className="w-4 h-4" />}
                    className="hidden md:flex"
                  >
                    Trial
                  </Button>
                  <Button
                    isIconOnly
                    variant="flat"
                    color="warning"
                    size="sm"
                    className="md:hidden"
                  >
                    <Clock className="w-4 h-4" />
                  </Button>
                </Badge>
              ) : (
                <>
                  <Button
                    variant="flat"
                    color="danger"
                    size="sm"
                    startContent={<Crown className="w-4 h-4" />}
                    className="hidden md:flex"
                  >
                    Upgrade to Pro
                  </Button>
                  <Button
                    isIconOnly
                    variant="flat"
                    color="danger"
                    size="sm"
                    className="md:hidden"
                  >
                    <Crown className="w-4 h-4" />
                  </Button>
                </>
              )}
            </div>
          )}

          {user?.subscription?.type === 'pro' && (
            <>
              <Button
                variant="flat"
                color="success"
                size="sm"
                startContent={<Crown className="w-4 h-4" />}
                className="hidden md:flex"
              >
                Pro
              </Button>
              <Button
                isIconOnly
                variant="flat"
                color="success"
                size="sm"
                className="md:hidden"
              >
                <Crown className="w-4 h-4" />
              </Button>
            </>
          )}

          {/* Theme Toggle - Simplified for mobile */}
          <div className="hidden sm:flex items-center space-x-2">
            <Sun className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
            <Switch
              isSelected={theme === 'dark'}
              onValueChange={(checked) => setTheme(checked ? 'dark' : 'light')}
              color="primary"
              size="sm"
            />
            <Moon className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
          </div>
          
          {/* Mobile theme toggle */}
          <Button
            isIconOnly
            variant="light"
            size="sm"
            className="sm:hidden"
            onPress={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>

          {/* Notifications */}
          <Dropdown>
            <DropdownTrigger>
              <Button
                isIconOnly
                variant="light"
                size="sm"
                className="text-neutral-500 hover:text-gray-700 dark:text-neutral-400 dark:hover:text-gray-200"
              >
                <Badge content={notifications.length} color="danger" size="sm">
                  <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
                </Badge>
              </Button>
            </DropdownTrigger>
            <DropdownMenu aria-label="Notifications" className="w-64 sm:w-80">
              {notifications.map((notification) => (
                <DropdownItem
                  key={notification.id}
                  className="p-2 sm:p-3"
                  textValue={notification.message}
                >
                  <div>
                    <p className="text-xs sm:text-sm font-medium">{notification.message}</p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">{notification.time}</p>
                  </div>
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>

          {/* User Menu - Redesigned like reference */}
          <Dropdown placement="bottom-end">
            <DropdownTrigger>
              <Avatar
                as="button"
                className="transition-transform ring-2 ring-transparent hover:ring-[#E93841]/50"
                name={user?.name}
                size="sm"
                src={user?.avatar}
                classNames={{
                  base: "bg-gradient-to-br from-[#E93841] to-[#7dc959]",
                  name: "text-gray-900 font-medium"
                }}
              />
            </DropdownTrigger>
            <DropdownMenu 
              aria-label="User Actions" 
              className="w-72 p-0"
              classNames={{
                base: "p-0"
              }}
            >
              {/* User Info Header */}
              <DropdownSection showDivider className="p-0 m-0">
                <DropdownItem 
                  key="user-info" 
                  className="h-auto py-4 px-4 cursor-default hover:bg-transparent"
                  textValue="User Info"
                  isReadOnly
                >
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={user?.name}
                      size="md"
                      src={user?.avatar}
                      classNames={{
                        base: "bg-gradient-to-br from-[#E93841] to-[#7dc959]",
                        name: "text-gray-900 font-semibold"
                      }}
                    />
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900 dark:text-white">
                        {user?.name || 'User'}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {user?.email || 'user@trigentai.com'}
                      </p>
                    </div>
                    <Chip size="sm" variant="flat" className="bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 text-[10px]">
                      Online
                    </Chip>
                  </div>
                </DropdownItem>
              </DropdownSection>

              {/* Main Actions */}
              <DropdownSection showDivider>
                <DropdownItem
                  key="profile"
                  startContent={<User className="w-4 h-4 text-gray-600 dark:text-neutral-400" />}
                  endContent={<span className="text-xs text-neutral-500 dark:text-neutral-400">1</span>}
                  onClick={() => handleNavigate('settings')}
                  className="text-gray-800 dark:text-gray-200"
                >
                  Your profile
                </DropdownItem>
                <DropdownItem
                  key="appearance"
                  startContent={<Palette className="w-4 h-4 text-gray-600 dark:text-neutral-400" />}
                  endContent={<span className="text-xs text-neutral-500 dark:text-neutral-400">2</span>}
                  onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                  className="text-gray-800 dark:text-gray-200"
                >
                  Appearance
                </DropdownItem>
                <DropdownItem
                  key="settings"
                  startContent={<Settings className="w-4 h-4 text-gray-600 dark:text-neutral-400" />}
                  endContent={<span className="text-xs text-neutral-500 dark:text-neutral-400">3</span>}
                  onClick={() => handleNavigate('settings')}
                  className="text-gray-800 dark:text-gray-200"
                >
                  Settings
                </DropdownItem>
                <DropdownItem
                  key="notifications"
                  startContent={<Bell className="w-4 h-4 text-gray-600 dark:text-neutral-400" />}
                  endContent={<span className="text-xs text-neutral-500 dark:text-neutral-400">4</span>}
                  className="text-gray-800 dark:text-gray-200"
                >
                  Notifications
                </DropdownItem>
              </DropdownSection>

              {/* Premium Section */}
              <DropdownSection showDivider>
                <DropdownItem
                  key="upgrade"
                  startContent={<Crown className="w-4 h-4 text-purple-500" />}
                  endContent={
                    <Chip size="sm" className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-[10px]">
                      20% off
                    </Chip>
                  }
                  className="text-purple-700 dark:text-purple-400"
                >
                  Upgrade to Premium
                </DropdownItem>
                <DropdownItem
                  key="referrals"
                  startContent={<Gift className="w-4 h-4 text-gray-600 dark:text-neutral-400" />}
                  className="text-gray-800 dark:text-gray-200"
                >
                  Referrals
                </DropdownItem>
              </DropdownSection>

              {/* Help Section */}
              <DropdownSection showDivider>
                <DropdownItem
                  key="whats-new"
                  startContent={<Sparkles className="w-4 h-4 text-gray-600 dark:text-neutral-400" />}
                  endContent={<ExternalLink className="w-3 h-3 text-neutral-500 dark:text-neutral-400" />}
                  className="text-gray-800 dark:text-gray-200"
                >
                  What&apos;s new?
                </DropdownItem>
                <DropdownItem
                  key="help"
                  startContent={<HelpCircle className="w-4 h-4 text-gray-600 dark:text-neutral-400" />}
                  endContent={<ExternalLink className="w-3 h-3 text-neutral-500 dark:text-neutral-400" />}
                  className="text-gray-800 dark:text-gray-200"
                >
                  Get help?
                </DropdownItem>
              </DropdownSection>

              {/* Workspace Switch */}
              <DropdownSection showDivider>
                <DropdownItem
                  key="workspace-header"
                  className="cursor-default hover:bg-transparent opacity-100"
                  textValue="Workspaces"
                  isReadOnly
                >
                  <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">
                    Workspaces
                  </p>
                </DropdownItem>
              </DropdownSection>
              <DropdownSection showDivider>
                {workspaces.map((workspace) => (
                  <DropdownItem
                    key={`workspace-${workspace.id}`}
                    startContent={
                      <div className="w-6 h-6 rounded bg-gradient-to-br from-[#E93841] to-[#7dc959] flex items-center justify-center">
                        <Building2 className="w-3.5 h-3.5 text-gray-900" />
                      </div>
                    }
                    endContent={
                      currentWorkspace?.id === workspace.id ? (
                        <Check className="w-4 h-4 text-[#E93841]" />
                      ) : null
                    }
                    onClick={() => setCurrentWorkspace(workspace)}
                    className={`text-gray-800 dark:text-gray-200 ${
                      currentWorkspace?.id === workspace.id ? 'bg-[#E93841]/10' : ''
                    }`}
                  >
                    {workspace.name}
                  </DropdownItem>
                ))}
              </DropdownSection>
              <DropdownSection showDivider>
                <DropdownItem
                  key="add-workspace"
                  startContent={<Plus className="w-4 h-4 text-[#E93841]" />}
                  onClick={() => setIsWorkspaceModalOpen(true)}
                  className="text-[#E93841]"
                >
                  Create new workspace
                </DropdownItem>
              </DropdownSection>

              {/* Logout */}
              <DropdownSection className="m-0">
                <DropdownItem
                  key="logout"
                  startContent={<LogOut className="w-4 h-4 text-red-500" />}
                  className="text-red-600 dark:text-red-400"
                  onClick={handleLogout}
                >
                  Log out
                </DropdownItem>
              </DropdownSection>
            </DropdownMenu>
          </Dropdown>
        </div>
      </div>

      {/* Create Workspace Modal */}
      <Modal 
        isOpen={isWorkspaceModalOpen} 
        onClose={() => setIsWorkspaceModalOpen(false)}
        classNames={{
          base: 'bg-white dark:bg-[#0a0b08] border border-gray-200 dark:border-white/[0.06]',
          header: 'border-b border-gray-200 dark:border-white/[0.06]',
        }}
      >
        <ModalContent>
          <ModalHeader className="text-gray-900 dark:text-white">
            Create New Workspace
          </ModalHeader>
          <ModalBody>
            <Input
              label="Workspace Name"
              placeholder="Enter workspace name"
              value={newWorkspaceName}
              onChange={(e) => setNewWorkspaceName(e.target.value)}
              classNames={{
                label: 'text-gray-700 dark:text-gray-300',
                input: 'text-gray-900 dark:text-white',
                inputWrapper: 'bg-gray-50 dark:bg-white/[0.04] border border-gray-200 dark:border-gray-700',
              }}
            />
          </ModalBody>
          <ModalFooter>
            <Button 
              variant="light" 
              onPress={() => setIsWorkspaceModalOpen(false)}
              className="text-gray-600 dark:text-neutral-400"
            >
              Cancel
            </Button>
            <Button 
              className="bg-gradient-to-r from-[#E93841] to-[#7dc959] text-gray-900 font-medium"
              onPress={() => {
                if (newWorkspaceName.trim() && addWorkspace) {
                  addWorkspace({
                    id: `ws-${Date.now()}`,
                    name: newWorkspaceName.trim(),
                    createdAt: new Date(),
                  });
                  setNewWorkspaceName('');
                  setIsWorkspaceModalOpen(false);
                }
              }}
              isDisabled={!newWorkspaceName.trim()}
            >
              Create Workspace
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </header>
  );
}
